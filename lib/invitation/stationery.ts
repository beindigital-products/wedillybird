/**
 * Papeterie de l'invitation : papier, encre, typographie et initiales du
 * cachet de cire, réglés par le couple ou l'agence.
 *
 * Données pures (serveur comme client). Miroir côté Convex :
 * `convex/lib/invitationDesign.ts` (`STATIONERY_*`) — un test garde les deux
 * listes identiques. Les libellés vivent dans i18n (`InvitationDesign.stationery.*`).
 */

export const STATIONERY_PAPERS = ['ivoire', 'blanc', 'blush', 'sauge'] as const;
export const STATIONERY_INKS = ['sepia', 'noir', 'marine', 'bordeaux'] as const;
export const STATIONERY_TYPES = ['bodoni', 'cormorant', 'playfair'] as const;
/** Longueur maximale des initiales gravées dans le cachet. */
export const STATIONERY_INITIALS_MAX = 3;

export type StationeryPaper = (typeof STATIONERY_PAPERS)[number];
export type StationeryInk = (typeof STATIONERY_INKS)[number];
export type StationeryType = (typeof STATIONERY_TYPES)[number];

export interface Stationery {
  paper: StationeryPaper;
  ink: StationeryInk;
  type: StationeryType;
  /** Vide = initiales des prénoms du couple. */
  initials: string;
}

/** Tel que stocké sur l'event (chaque champ optionnel, valeurs non garanties). */
export interface StoredStationery {
  paper?: string;
  ink?: string;
  type?: string;
  initials?: string;
}

export const DEFAULT_STATIONERY: Stationery = {
  paper: 'ivoire',
  ink: 'sepia',
  type: 'bodoni',
  initials: '',
};

/** Teinte du papier (fond de la carte et des cartes de la suite). */
export const PAPER_COLOR: Record<StationeryPaper, string> = {
  ivoire: 'oklch(97.6% 0.013 82)',
  blanc: 'oklch(99.2% 0.003 90)',
  blush: 'oklch(95.8% 0.022 25)',
  sauge: 'oklch(96% 0.018 140)',
};

/** Couleur de l'encre (titres et texte imprimé). */
export const INK_COLOR: Record<StationeryInk, string> = {
  sepia: 'oklch(30% 0.03 35)',
  noir: 'oklch(21% 0.008 280)',
  marine: 'oklch(31% 0.07 258)',
  bordeaux: 'oklch(33% 0.1 15)',
};

function pick<T extends string>(list: readonly T[], value: unknown, fallback: T): T {
  return typeof value === 'string' && (list as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

/** Garde lettres (toutes écritures) et esperluette, en majuscules, bornées. */
export function cleanInitials(value: unknown): string {
  if (typeof value !== 'string') return '';
  return Array.from(value.normalize('NFC').replace(/[^\p{L}&]/gu, ''))
    .slice(0, STATIONERY_INITIALS_MAX)
    .join('')
    .toUpperCase();
}

/** Valeur stockée (ou absente) vers une papeterie complète et sûre. */
export function resolveStationery(stored: StoredStationery | null | undefined): Stationery {
  return {
    paper: pick(STATIONERY_PAPERS, stored?.paper, DEFAULT_STATIONERY.paper),
    ink: pick(STATIONERY_INKS, stored?.ink, DEFAULT_STATIONERY.ink),
    type: pick(STATIONERY_TYPES, stored?.type, DEFAULT_STATIONERY.type),
    initials: cleanInitials(stored?.initials),
  };
}

/** Initiales du cachet : celles du couple si le réglage est vide. */
export function sealInitials(stationery: Stationery, partnerA: string, partnerB: string): string {
  if (stationery.initials) return stationery.initials;
  const a = Array.from(partnerA.trim())[0] ?? '';
  const b = Array.from(partnerB.trim())[0] ?? '';
  return `${a}${b}`.toUpperCase();
}
