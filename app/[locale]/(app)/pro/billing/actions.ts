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
  openCustomerPortal,
} from '@/lib/payments/drivers/stripe';
import {
  isSubscriptionTier,
  isSubscriptionBilling,
  priceIdForTier,
  type SubscriptionTier,
  type SubscriptionBilling,
} from '@/lib/payments/subscriptions';
import { detectCountryFromHeaders, routePayment } from '@/lib/payments/country';
import type { Currency } from '@/lib/payments/plans';

/**
 * Devise de facturation d'un abonnement pro, dérivée du PAYS de facturation
 * (géoIP), pas de la langue d'UI — cf. `.context/pricing-v2.md` § « Règle
 * devise ». Corrige le mismatch historique où le pro US voyait « $99/mo » mais
 * était débité 99 € (la devise n'était jamais transmise → fallback EUR).
 *
 * Filet de sécurité : on ne facture dans la devise géo que si un Stripe Price
 * est bien configuré pour elle (`STRIPE_PRICE_<TIER>[_ANNUAL]_<CURRENCY>`) ;
 * sinon on retombe sur EUR. Ça évite un crash `MISSING_…` si le code est
 * déployé avant que la sync Stripe (`scripts/sync-stripe-prices.ts`) n'ait créé
 * les Prices USD et posé les env vars.
 */
async function resolveProBillingCurrency(
  tier: SubscriptionTier,
  billing: SubscriptionBilling,
): Promise<Currency> {
  const country = detectCountryFromHeaders(await headers());
  const preferred = routePayment(country).currency;
  if (preferred === 'EUR') return 'EUR';
  try {
    priceIdForTier(tier, billing, preferred);
    return preferred;
  } catch {
    return 'EUR';
  }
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
  const tier: SubscriptionTier = tierRaw;

  const billingRaw = formData.get('billing');
  const billing: SubscriptionBilling = isSubscriptionBilling(billingRaw) ? billingRaw : 'monthly';

  let url: string;
  try {
    const user = await convex.query(convexApi.getUserById, {});
    if (!user?.email) return billingError('email_required');
    const currency = await resolveProBillingCurrency(tier, billing);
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
 * Achat Pay-as-you-go pro (one-shot 69 €). Crédite l'organisation de +1 event
 * activable sans abonnement. Le webhook Stripe finalise la transaction et
 * appelle `paygPurchases:markPurchase` côté Convex.
 */
export async function payAsYouGoAction(): Promise<void> {
  const { session, convex, billing: org } = await requireBillingManager();

  let url: string;
  try {
    const user = await convex.query(convexApi.getUserById, {});
    if (!user?.email) return billingError('email_required');
    const origin = await appOrigin();
    // Devise = pays de facturation (géoIP), avec fallback EUR si le Price PAYG USD
    // n'est pas configuré (même logique de sécurité que les abonnements).
    const preferred = routePayment(detectCountryFromHeaders(await headers())).currency;
    const currency: Currency =
      preferred === 'USD' && process.env.STRIPE_PRICE_PAYG_EVENT_USD ? 'USD' : 'EUR';
    const checkout = await createPaygCheckout({
      organizationId: org.organizationId,
      requesterId: session.userId,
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
