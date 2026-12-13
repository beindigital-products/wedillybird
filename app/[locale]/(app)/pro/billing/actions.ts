'use server';

import { redirect } from 'next/navigation';
import { headers } from 'next/headers';

/**
 * `redirect()` with `typedRoutes: true` rejects strings it can't statically
 * verify (Stripe Checkout URLs, query-string variants). This thin wrapper
 * narrows the cast to a single line at each call site.
 */
function redirectUnsafe(url: string): never {
  return redirect(url as never);
}
import { getSession } from '@/lib/auth/session';
import { loadBillingContext } from '@/lib/pro/billing-context';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import {
  createSubscriptionCheckout,
  createPaygCheckout,
  createProGuestsCheckout,
  openCustomerPortal,
} from '@/lib/payments/drivers/stripe';
import {
  isExtraGuestBlocks,
  isProCreditPack,
  isSubscriptionOffered,
  isSubscriptionTier,
  isSubscriptionBilling,
  type SubscriptionBilling,
} from '@/lib/payments/subscriptions';
import { detectCountryFromHeaders, routePayment } from '@/lib/payments/country';
import type { Currency } from '@/lib/payments/plans';

/**
 * Devise de facturation pro, dérivée du PAYS de facturation (géoIP), jamais de
 * la langue d'UI (CLAUDE.md, règle devise). Grille v3 : le Studio et les packs
 * de crédits ont un montant catalogue en EUR et en USD, facturable via
 * `price_data` même sans Stripe Price configuré. Toute autre devise retombe
 * sur EUR.
 */
async function resolveProBillingCurrency(): Promise<Currency> {
  const country = detectCountryFromHeaders(await headers());
  return routePayment(country).currency === 'USD' ? 'USD' : 'EUR';
}

async function appOrigin(): Promise<string> {
  const explicit = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '');
  if (explicit) return explicit;
  const h = await headers();
  const proto = h.get('x-forwarded-proto') ?? 'https';
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'wedillybird.com';
  return `${proto}://${host}`;
}

const BILLING_URL = '/pro/billing';

function billingError(code: string): never {
  return redirectUnsafe(`${BILLING_URL}?status=error&code=${code}`);
}

/** Traduit une erreur Stripe/serveur en code d'erreur affichable (INT2-004). */
function checkoutErrorCode(e: unknown): string {
  const m = e instanceof Error ? e.message : '';
  return m === 'STRIPE_DRIVER_NOT_CONFIGURED' ? 'payments_not_configured' : 'checkout_failed';
}

/**
 * Garde commune (SEC2-001) : session, puis contexte de facturation Convex
 * réservé owner/admin. Redirige sinon ; ne renvoie que pour un owner/admin.
 */
async function requireBillingManager() {
  const session = await getSession();
  if (!session) redirectUnsafe('/sign-in?next=%2Fpro%2Fbilling');
  const convex = getAuthedConvexClient();
  const res = await loadBillingContext(convex);
  if (!res.ok) {
    if (res.error === 'NO_ORG') redirectUnsafe('/pro/onboarding');
    billingError(res.error === 'FORBIDDEN' ? 'forbidden' : 'checkout_failed');
  }
  return { session, convex, billing: res.ctx };
}

export async function subscribeAction(formData: FormData): Promise<void> {
  const { session, convex, billing: org } = await requireBillingManager();

  const tierRaw = formData.get('tier');
  if (typeof tierRaw !== 'string' || !isSubscriptionTier(tierRaw)) {
    billingError('invalid_tier');
  }
  const tier = tierRaw;

  const billingRaw = formData.get('billing');
  const billing: SubscriptionBilling = isSubscriptionBilling(billingRaw) ? billingRaw : 'annual';
  // Grille v3 : seul le Studio annuel est encore vendu. Les anciens abonnés
  // gèrent leur formule depuis le Customer Portal.
  if (!isSubscriptionOffered(tier, billing)) billingError('invalid_tier');

  let url: string;
  try {
    const user = await convex.query(convexApi.getUserById, {});
    if (!user?.email) return billingError('email_required');
    const currency = await resolveProBillingCurrency();
    const origin = await appOrigin();
    const checkout = await createSubscriptionCheckout({
      organizationId: org.organizationId,
      requesterId: session.userId,
      tier,
      billing,
      currency,
      customerEmail: user.email,
      stripeCustomerId: org.stripeCustomerId ?? undefined,
      successUrl: `${origin}/pro/billing?status=success`,
      cancelUrl: `${origin}/pro/billing?status=cancel`,
    });
    url = checkout.redirectUrl;
  } catch (e) {
    console.error('[billing] subscribe failed:', e);
    return billingError(checkoutErrorCode(e));
  }
  redirectUnsafe(url);
}

/**
 * Achat d'un pack de crédits mariage (1, 5 ou 12 — grille v3, prix HT). Le
 * webhook Stripe finalise la transaction et appelle
 * `paygPurchases:markPurchase`, qui pose les crédits du pack.
 */
export async function payAsYouGoAction(formData?: FormData): Promise<void> {
  const { session, convex, billing: org } = await requireBillingManager();
  const packRaw = formData?.get('pack');
  const pack = isProCreditPack(packRaw) ? packRaw : 'single';

  let url: string;
  try {
    const user = await convex.query(convexApi.getUserById, {});
    if (!user?.email) return billingError('email_required');
    const origin = await appOrigin();
    const currency = await resolveProBillingCurrency();
    const checkout = await createPaygCheckout({
      organizationId: org.organizationId,
      requesterId: session.userId,
      pack,
      currency,
      customerEmail: user.email,
      stripeCustomerId: org.stripeCustomerId ?? undefined,
      successUrl: `${origin}/pro/billing?status=success&kind=payg`,
      cancelUrl: `${origin}/pro/billing?status=cancel`,
    });
    url = checkout.redirectUrl;
  } catch (e) {
    console.error('[billing] payg failed:', e);
    return billingError(checkoutErrorCode(e));
  }
  redirectUnsafe(url);
}

/**
 * Dépassement invités d'un mariage d'agence : achète des blocs de 50 invités
 * (10 € HT le bloc, 0,20 € l'invité). Le serveur Convex vérifie que le
 * demandeur gère l'organisation qui porte ce mariage avant tout paiement ; le
 * webhook ajoute les places une fois le montant exact encaissé.
 */
export async function buyExtraGuestsAction(formData: FormData): Promise<void> {
  const session = await getSession();
  const eventId = formData.get('eventId');
  if (typeof eventId !== 'string' || !/^[a-z0-9]{10,64}$/i.test(eventId)) {
    billingError('invalid_event');
  }
  const back = `/pro/weddings/${eventId}`;
  if (!session) redirectUnsafe(`/sign-in?next=${encodeURIComponent(back)}`);
  const blocks = Number(formData.get('blocks'));
  if (!isExtraGuestBlocks(blocks)) redirectUnsafe(`${back}?guests=error`);

  let url: string;
  try {
    const convex = getAuthedConvexClient();
    const ctx = await convex.query(convexApi.proGuestCheckoutContext, {
      eventId: eventId as never,
    });
    const user = await convex.query(convexApi.getUserById, {});
    if (!user?.email) return billingError('email_required');
    const origin = await appOrigin();
    const checkout = await createProGuestsCheckout({
      organizationId: ctx.organizationId,
      requesterId: session.userId,
      eventId,
      blocks,
      currency: await resolveProBillingCurrency(),
      customerEmail: user.email,
      stripeCustomerId: ctx.stripeCustomerId ?? undefined,
      successUrl: `${origin}${back}?guests=added`,
      cancelUrl: `${origin}${back}`,
    });
    url = checkout.redirectUrl;
  } catch (e) {
    console.error('[billing] extra guests failed:', e);
    return redirectUnsafe(`${back}?guests=error`);
  }
  redirectUnsafe(url);
}

export async function openBillingPortalAction(): Promise<void> {
  const { billing: org } = await requireBillingManager();
  if (!org.stripeCustomerId) billingError('no_customer');

  let url: string;
  try {
    const origin = await appOrigin();
    ({ url } = await openCustomerPortal(org.stripeCustomerId, `${origin}/pro/billing`));
  } catch (e) {
    console.error('[billing] portal failed:', e);
    return billingError(checkoutErrorCode(e));
  }
  redirectUnsafe(url);
}
