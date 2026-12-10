/**
 * Clés de la navigation couple. Module pur (ni client ni serveur) : la page
 * `/mon-mariage` (serveur) et la barre (client) lisent les mêmes constantes.
 */
export type CoupleNavKey =
  | 'home'
  | 'guests'
  | 'invitation'
  | 'message'
  | 'seating'
  | 'checkin'
  | 'gallery'
  | 'planning'
  | 'vendors'
  | 'budget'
  | 'forfait';

/** Écrans servis par `/mon-mariage?s=<clé>`. */
export const ORGANISE_KEYS = ['planning', 'vendors', 'budget', 'forfait'] as const;
export type OrganiseKey = (typeof ORGANISE_KEYS)[number];

/** Entrée active, déduite de l'URL — une seule source de vérité. */
export function activeCoupleKey(pathname: string, screen: string | null): CoupleNavKey | null {
  if (pathname.startsWith('/mon-mariage')) {
    return (ORGANISE_KEYS as readonly string[]).includes(screen ?? '')
      ? (screen as OrganiseKey)
      : null;
  }
  const m = pathname.match(/^\/events\/[^/]+(?:\/([^/]+))?/);
  if (!m) return null;
  switch (m[1]) {
    case undefined:
      return 'home';
    case 'guests':
      return 'guests';
    case 'edit':
    case 'preview':
      return 'invitation';
    case 'messaging':
      return 'message';
    case 'seating':
      return 'seating';
    case 'check-in':
      return 'checkin';
    case 'gallery':
      return 'gallery';
    case 'invoice':
    case 'upgrade':
    case 'upsell':
      return 'forfait';
    default:
      return 'home';
  }
}
