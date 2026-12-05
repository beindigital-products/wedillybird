/**
 * Validation d'un lien de paiement enregistré côté Convex (SEC-012).
 *
 * `checkoutUrl` est ensuite affiché au couple comme bouton « Payer » : une URL
 * arbitraire serait un lien d'hameçonnage servi par l'application. Seules les
 * pages Stripe Checkout (`https://checkout.stripe.com/…`) sont acceptées.
 */
const ALLOWED_CHECKOUT_HOST = 'checkout.stripe.com';

export function assertStripeCheckoutUrl(raw: string): void {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('INVALID_CHECKOUT_URL');
  }
  if (url.protocol !== 'https:' || url.hostname !== ALLOWED_CHECKOUT_HOST || url.username) {
    throw new Error('INVALID_CHECKOUT_URL');
  }
}
