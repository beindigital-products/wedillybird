import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { getActiveSession } from '@/lib/auth/session';
import { assertSameOrigin } from '@/lib/auth/csrf';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import { checkoutAmountMinor } from '@/lib/payments/upgrade-pricing';
import { GEO_CURRENCY_COOKIE, resolveBillingCurrency } from '@/lib/payments/billing-currency';
import { detectCountryFromHeaders, routePayment } from '@/lib/payments/country';
import { getPaymentDriver } from '@/lib/payments';
import { createOneTimeAmountCoupon } from '@/lib/payments/drivers/stripe';
import { splitOrderDiscounts } from '@/lib/payments/affiliate-discount';
import { GUEST_CAP_ESSENTIAL, GUEST_CAP_SIGNATURE } from '@/convex/lib/guestCap';
import { captureServer, EVENTS } from '@/lib/analytics/posthog-server';

const PLAN_GUEST_CAP: Partial<Record<'essential' | 'signature' | 'premium', number>> = {
  essential: GUEST_CAP_ESSENTIAL,
  signature: GUEST_CAP_SIGNATURE,
};

const bodySchema = z.object({
  eventId: z.string().min(1),
  plan: z.enum(['essential', 'signature', 'premium']),
  currency: z.enum(['EUR', 'USD', 'MAD']).optional(),
});

export async function POST(req: Request): Promise<Response> {
  const csrf = assertSameOrigin(req);
  if (csrf) return csrf;
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  let parsed;
  try {
    parsed = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 });
  }

  const plan = parsed.plan;

  // Propriété et forfait actuel vérifiés AVANT toute session chez le prestataire
  // (FON-017) : un event inexistant ou étranger n'ouvre plus de session Stripe.
  const convexForEvent = getAuthedConvexClient();
  let event;
  try {
    event = await convexForEvent.query(convexApi.getEventById, {
      eventId: parsed.eventId,
    });
  } catch {
    return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 });
  }
  if (!event) return NextResponse.json({ error: 'EVENT_NOT_FOUND' }, { status: 404 });
  if (event.ownerId !== session.userId) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  // FON2-001 : l'Essentiel ne s'achète pas au-dessus de son plafond d'invités
  // (un event au Prestige choisi accepte 400 invités tant que rien n'est payé).
  // Même règle pour Signature (250).
  const guestCount = event.guestCount ?? 0;
  const planCap = PLAN_GUEST_CAP[plan];
  if (planCap !== undefined && guestCount > planCap) {
    return NextResponse.json(
      { error: 'GUEST_LIMIT_EXCEEDED', guestCount, cap: planCap },
      { status: 409 },
    );
  }

  const webhookSecret = process.env.CONVEX_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json({ error: 'WEBHOOK_SECRET_NOT_CONFIGURED' }, { status: 500 });
  }

  // Devise = pays de facturation (cookie géo `wbb_ccy`, sinon en-tête géoIP),
  // jamais la langue (FON-006). Un choix explicite du sélecteur de devise prime.
  const country = detectCountryFromHeaders(req.headers);
  const billingCurrency = resolveBillingCurrency({
    explicit: parsed.currency,
    cookie: (await cookies()).get(GEO_CURRENCY_COOKIE)?.value,
    country,
  });
  const routing = routePayment(country, { currency: billingCurrency });
  // Montant = prix de la grille dans cette devise ; Essentiel → Premium coûte la
  // différence (FON-009). `null` = forfait déjà acquis ou supérieur (FON-002).
  const price = checkoutAmountMinor(plan, event.planTier, routing.currency);
  if (!price) {
    return NextResponse.json({ error: 'PLAN_NOT_AN_UPGRADE' }, { status: 409 });
  }
  const amountMinor = price.amountMinor;
  if (amountMinor <= 0) {
    return NextResponse.json({ error: 'INVALID_PLAN_PRICE' }, { status: 400 });
  }

  const origin = new URL(req.url).origin;
  const successUrl = `${origin}/events/${parsed.eventId}/upgrade/success`;
  const cancelUrl = `${origin}/events/${parsed.eventId}/upgrade/cancelled`;

  // Attribution affiliation : le proxy pose le cookie `wdb_ref` sur `?ref=CODE`.
  // On le résout en id d'affilié — best-effort strict : ne jamais bloquer le
  // checkout si la résolution échoue ou si le code est inconnu/inactif.
  //
  // On récupère aussi `buyerDiscountBps` : c'est la remise promise à l'audience
  // du partenaire. Jusqu'ici elle était stockée sur l'affilié mais jamais
  // appliquée — un code partenaire traçait la commission sans remiser personne.
  let affiliateId: string | undefined;
  let buyerDiscountBps = 0;
  const refCode = (await cookies()).get('wdb_ref')?.value;
  if (refCode) {
    try {
      const aff = await getAuthedConvexClient().query(convexApi.getAffiliateByCode, {
        code: refCode,
      });
      if (aff) {
        affiliateId = aff.id;
        buyerDiscountBps = aff.buyerDiscountBps;
      }
    } catch {
      // best-effort — l'attribution ne bloque jamais l'achat.
    }
  }

  // Remise affiliée + crédit de parrainage fusionnent dans UN SEUL coupon
  // (`discounts` n'accepte qu'une entrée côté Stripe). La remise s'applique en
  // premier, le crédit ne mord que sur le reliquat — sinon on réserverait du
  // crédit que le coupon n'applique pas (crédit brûlé pour rien).
  //
  // On RÉSERVE le crédit AVANT de créer le coupon : le montant réservé ==
  // la part crédit du coupon (jamais de sur-remise ni de crédit gratuit).
  // `reservationId` (token) est porté par la session (metadata) puis le
  // paiement, et consommé à la confirmation. Best-effort strict.
  const reservationId = crypto.randomUUID();
  let discountCouponId: string | undefined;
  let creditReserved = false;
  if (routing.provider === 'stripe') {
    const { discountMinor, creditBudgetMinor } = splitOrderDiscounts({
      orderMinor: amountMinor,
      buyerDiscountBps,
      creditAvailableMinor: 0,
    });
    try {
      const convex = getAuthedConvexClient();
      const reserved =
        creditBudgetMinor > 0
          ? await convex.mutation(convexApi.reserveCreditForCheckout, {
              reservationId,
              currency: routing.currency,
              orderMinor: creditBudgetMinor,
            })
          : { appliedMinor: 0 };
      creditReserved = reserved.appliedMinor > 0;
      const { couponMinor } = splitOrderDiscounts({
        orderMinor: amountMinor,
        buyerDiscountBps,
        creditAvailableMinor: reserved.appliedMinor,
      });
      if (couponMinor > 0) {
        discountCouponId = await createOneTimeAmountCoupon(
          couponMinor,
          routing.currency,
          discountMinor > 0 && creditReserved
            ? 'referral_credit_and_discount'
            : discountMinor > 0
              ? 'affiliate_discount'
              : 'referral_credit',
        );
      }
    } catch (err) {
      // reserve OU création du coupon a échoué → relâche si on avait réservé.
      // On journalise : sans trace, l'acheteur repart au tarif plein et perd
      // sa remise sans que rien ne le signale (c'est ce qu'un libellé de
      // coupon trop long pour Stripe a produit en silence).
      console.error('[checkout] remise non appliquée', err);
      if (creditReserved) {
        try {
          await getAuthedConvexClient().mutation(convexApi.releaseCreditReservation, {
            reservationId,
          });
        } catch {
          // le GC cron rattrape.
        }
      }
      creditReserved = false;
      discountCouponId = undefined;
    }
  }
  const creditReservationId = creditReserved ? reservationId : undefined;

  const driver = getPaymentDriver(routing.provider);
  let session_;
  try {
    session_ = await driver.createCheckout({
      provider: routing.provider,
      plan,
      currency: routing.currency,
      amountMinor,
      eventId: parsed.eventId,
      userId: session.userId,
      successUrl,
      cancelUrl,
      affiliateId,
      discountCouponId,
      creditReservationId,
      upgradeFrom: event.planTier,
    });
  } catch (err) {
    // Session non créée → relâche le crédit réservé (sinon bloqué jusqu'au GC).
    if (creditReserved) {
      try {
        await getAuthedConvexClient().mutation(convexApi.releaseCreditReservation, {
          reservationId,
        });
      } catch {
        // le GC cron rattrape.
      }
    }
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    return NextResponse.json({ error: message }, { status: 502 });
  }

  try {
    const convex = getAuthedConvexClient();
    await convex.mutation(convexApi.recordPaymentIntent, {
      webhookSecret,
      eventId: parsed.eventId,
      plan,
      currency: routing.currency,
      amountMinor,
      provider: driver.name,
      providerSessionId: session_.providerSessionId,
      affiliateId,
      creditReservationId,
    });
  } catch (err) {
    // Le crédit réservé DOIT être relâché ici aussi. Sans ça, la session Stripe
    // existe déjà avec son coupon mais aucun `payments` ne la référence :
    // `markSucceeded` lèvera `PAYMENT_NOT_FOUND`, la réservation restera
    // orpheline, et le GC la rendra dépensable 24 h plus tard — alors que le
    // coupon, lui, a bien été consommé. Le crédit serait dépensé deux fois.
    if (creditReserved) {
      try {
        await getAuthedConvexClient().mutation(convexApi.releaseCreditReservation, {
          reservationId,
        });
      } catch {
        // le GC cron rattrape.
      }
    }
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (message.includes('FORBIDDEN')) {
      return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
    }
    if (message.includes('GUEST_LIMIT_EXCEEDED')) {
      return NextResponse.json({ error: 'GUEST_LIMIT_EXCEEDED' }, { status: 409 });
    }
    if (message.includes('PLAN_NOT_AN_UPGRADE')) {
      return NextResponse.json({ error: 'PLAN_NOT_AN_UPGRADE' }, { status: 409 });
    }
    return NextResponse.json({ error: 'PAYMENT_RECORD_FAILED' }, { status: 500 });
  }

  // Analytics serveur : `checkout_started` est fiable même si le JS client est
  // bloqué. distinctId = userId Convex → se rattache à la personne identifiée
  // côté client. N'échoue jamais (garde interne) → ne casse pas la redirection.
  await captureServer({
    distinctId: session.userId,
    event: EVENTS.checkoutStarted,
    properties: {
      plan,
      currency: routing.currency,
      amount_minor: amountMinor,
      provider: driver.name,
      audience: 'consumer',
    },
  });

  return NextResponse.json({
    redirectUrl: session_.redirectUrl,
    provider: driver.name,
    currency: routing.currency,
    amountMinor,
  });
}
