/**
 * Où mène « Demander une démo ». Par défaut la page contact ; dès que
 * `NEXT_PUBLIC_DEMO_BOOKING_URL` pointe vers une page de réservation d'appel
 * (Bookself, Cal…), tous les boutons de démo y envoient directement.
 *
 * La variable est lue au build (préfixe `NEXT_PUBLIC_`) : il suffit de la
 * renseigner sur Vercel puis de redéployer. Une valeur qui n'est pas une URL
 * `https://` est ignorée, pour qu'une faute de frappe ne casse pas le bouton.
 */
export const DEMO_FALLBACK_HREF = '/contact';

export function resolveDemoHref(raw: string | undefined): string {
  const value = raw?.trim();
  if (!value) return DEMO_FALLBACK_HREF;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : DEMO_FALLBACK_HREF;
  } catch {
    return DEMO_FALLBACK_HREF;
  }
}

export const DEMO_HREF = resolveDemoHref(process.env.NEXT_PUBLIC_DEMO_BOOKING_URL);

export function isExternalHref(href: string): boolean {
  return /^https?:\/\//.test(href);
}
