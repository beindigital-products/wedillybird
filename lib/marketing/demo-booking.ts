/**
 * Où mène « Demander une démo » : la page de réservation d'appel Bookself de
 * Wedillybird. `NEXT_PUBLIC_DEMO_BOOKING_URL` permet de pointer ailleurs (un
 * événement précis, un autre outil) sans toucher au code.
 *
 * La variable est lue au build (préfixe `NEXT_PUBLIC_`) : il suffit de la
 * renseigner sur Vercel puis de redéployer. Une valeur qui n'est pas une URL
 * `https://` est ignorée, pour qu'une faute de frappe ne casse pas le bouton.
 */
export const DEMO_DEFAULT_HREF = 'https://bookself.app/wedillybird/30min';

export function resolveDemoHref(raw: string | undefined): string {
  const value = raw?.trim();
  if (!value) return DEMO_DEFAULT_HREF;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : DEMO_DEFAULT_HREF;
  } catch {
    return DEMO_DEFAULT_HREF;
  }
}

export const DEMO_HREF = resolveDemoHref(process.env.NEXT_PUBLIC_DEMO_BOOKING_URL);

export function isExternalHref(href: string): boolean {
  return /^https?:\/\//.test(href);
}
