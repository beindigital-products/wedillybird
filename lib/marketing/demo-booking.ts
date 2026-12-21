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

/**
 * Hôtes de réservation qui acceptent d'être affichés dans une fenêtre du site
 * (vérifié le 2026-12-21 : bookself.app ne renvoie ni `X-Frame-Options` ni
 * `frame-ancestors`, et sert une vue intégrable sous `/<événement>/embed`, sur
 * le modèle de Cal.com).
 */
const EMBEDDABLE_BOOKING_HOSTS = new Set(['bookself.app', 'cal.com']);

/**
 * Adresse à charger dans la fenêtre de réservation, ou `null` si le lien ne
 * peut pas s'afficher dans le site (il s'ouvre alors dans un nouvel onglet).
 */
export function demoEmbedSrc(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || !EMBEDDABLE_BOOKING_HOSTS.has(url.hostname)) return null;
  const path = url.pathname.replace(/\/+$/, '');
  if (!path) return null;
  if (!path.endsWith('/embed')) url.pathname = `${path}/embed`;
  url.searchParams.set('theme', 'light');
  url.searchParams.set('layout', 'month_view');
  return url.toString();
}

/** Origine à autoriser dans `frame-src` pour la fenêtre de réservation. */
export function demoFrameOrigin(href: string): string | null {
  const src = demoEmbedSrc(href);
  return src ? new URL(src).origin : null;
}
