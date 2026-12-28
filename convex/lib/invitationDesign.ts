/**
 * Personnalisation de l'invitation publique — cinématique + musique + photo.
 *
 * Volontairement **convex-local** (pas d'import `lib/` app-side : le bundler
 * Convex ne suit pas ces imports). Miroirs à garder en phase :
 *  - `components/invitation/cinematics/registry.ts` (CINEMATIC_IDS) — tout
 *    univers proposé (`AVAILABLE_CINEMATIC_IDS`) doit figurer ici, sinon son
 *    enregistrement échoue en `INVALID_CINEMATIC`. `jardin-japonais` n'est
 *    volontairement pas enregistrable : il n'est pas proposé et n'a pas de nom
 *    traduit.
 *  - `lib/invitation/music.ts` (MUSIC_TRACK_IDS)
 */
import { eventHasFeature } from './entitlements';

export const CINEMATIC_IDS = [
  'seal',
  'fairepart',
  'royal',
  'floral',
  'cake',
  'voyage',
  'theatre',
  'etoiles',
  'lanternes',
  'rivage',
  'feux',
  'deco',
  'vinyle',
  'flamme',
  'vitrail',
  'escale',
  'champagne',
  'riviera',
  'riad',
  'livre',
  'machine',
  'disco',
] as const;
export type CinematicId = (typeof CINEMATIC_IDS)[number];

export const MUSIC_TRACK_IDS = ['aurore', 'jardin', 'celebration', 'envol', 'harmonie'] as const;

/** Papeterie de la page invité — miroir de `lib/invitation/stationery.ts`. */
export const STATIONERY_PAPERS = ['ivoire', 'blanc', 'blush', 'sauge'] as const;
export const STATIONERY_INKS = ['sepia', 'noir', 'marine', 'bordeaux'] as const;
export const STATIONERY_TYPES = ['bodoni', 'cormorant', 'playfair'] as const;
export const STATIONERY_INITIALS_MAX = 3;

export interface StoredStationery {
  paper?: string;
  ink?: string;
  type?: string;
  initials?: string;
}

/**
 * Valide la papeterie demandée et la normalise pour le stockage : ids connus
 * uniquement (sinon `INVALID_STATIONERY`), initiales réduites aux lettres et à
 * l'esperluette, en majuscules, 3 caractères au plus. Ouverte à tous les
 * forfaits, comme le sceau.
 */
export function normalizeStationery(input: StoredStationery): StoredStationery {
  const check = (list: readonly string[], value: string | undefined) => {
    if (value !== undefined && !list.includes(value)) throw new Error('INVALID_STATIONERY');
    return value;
  };
  const out: StoredStationery = {};
  const paper = check(STATIONERY_PAPERS, input.paper);
  const ink = check(STATIONERY_INKS, input.ink);
  const type = check(STATIONERY_TYPES, input.type);
  if (paper) out.paper = paper;
  if (ink) out.ink = ink;
  if (type) out.type = type;
  if (input.initials !== undefined) {
    const initials = Array.from(input.initials.normalize('NFC').replace(/[^\p{L}&]/gu, ''))
      .slice(0, STATIONERY_INITIALS_MAX)
      .join('')
      .toUpperCase();
    if (initials) out.initials = initials;
  }
  return out;
}

export function isCinematicId(value: unknown): value is CinematicId {
  return typeof value === 'string' && (CINEMATIC_IDS as readonly string[]).includes(value);
}

export function isLibraryTrackId(value: unknown): boolean {
  return typeof value === 'string' && (MUSIC_TRACK_IDS as readonly string[]).includes(value);
}

export interface StoredInvitationMusic {
  source: 'library' | 'custom';
  trackId?: string;
  s3Key?: string;
  title?: string;
}

export interface StoredInvitationPhoto {
  s3Key: string;
  width?: number;
  height?: number;
}

/** URL CloudFront d'une clé S3 — null si l'env n'est pas configurée. */
export function cdnUrl(s3Key: string): string | null {
  const domain = process.env.CLOUDFRONT_DOMAIN;
  return domain ? `https://${domain}/${s3Key}` : null;
}

/**
 * Projection client de la musique : jamais la clé S3 brute, mais l'URL
 * CloudFront résolue (source custom) ou l'id de piste (bibliothèque).
 */
export function musicForClient(music: StoredInvitationMusic | undefined | null): {
  source: 'library' | 'custom';
  trackId?: string;
  title?: string;
  customUrl?: string;
} | null {
  if (!music) return null;
  if (music.source === 'library') {
    if (!isLibraryTrackId(music.trackId)) return null;
    return { source: 'library', trackId: music.trackId };
  }
  if (!music.s3Key) return null;
  const customUrl = cdnUrl(music.s3Key);
  if (!customUrl) return null;
  return { source: 'custom', title: music.title, customUrl };
}

/**
 * Projection client de la photo du couple : jamais la clé S3 brute, mais
 * l'URL CloudFront résolue. `width`/`height` fixent le ratio côté rendu.
 */
export function photoForClient(photo: StoredInvitationPhoto | undefined | null): {
  url: string;
  width?: number;
  height?: number;
} | null {
  if (!photo?.s3Key) return null;
  const url = cdnUrl(photo.s3Key);
  if (!url) return null;
  return { url, width: photo.width, height: photo.height };
}

/**
 * Valide une demande de personnalisation et applique le gating Premium/Pro :
 * le sceau (défaut) et les morceaux de la bibliothèque restent ouverts à
 * tous ; choisir un AUTRE thème, importer sa musique ou une photo du couple
 * requiert la feature `cinematicInvitation`
 * (Premium particuliers, incluse sur tous les events Pro). Lève des erreurs
 * codées (mapError côté server actions).
 */
export function assertInvitationDesignAllowed(
  event: {
    _id: unknown;
    planTier?: 'essential' | 'signature' | 'premium';
    organizationId?: unknown;
  },
  args: { cinematic?: string; music?: StoredInvitationMusic; photo?: StoredInvitationPhoto },
): void {
  if (args.cinematic !== undefined && !isCinematicId(args.cinematic)) {
    throw new Error('INVALID_CINEMATIC');
  }
  if (args.music !== undefined) {
    if (args.music.source === 'library' && !isLibraryTrackId(args.music.trackId)) {
      throw new Error('INVALID_MUSIC_TRACK');
    }
    if (args.music.source === 'custom') {
      const key = args.music.s3Key ?? '';
      // La clé doit vivre sous le préfixe audio/{eventId}/ (hors modération
      // Lambda `incoming/`, et impossible de pointer le fichier d'un autre event).
      if (!key.startsWith(`audio/${String(event._id)}/`) || key.includes('..'))
        throw new Error('INVALID_MUSIC_KEY');
    }
  }
  if (args.photo !== undefined) {
    // Même garde que la musique : clé sous invitation/{eventId}/ (hors
    // `incoming/` donc hors modération Lambda, et cloisonnée par event).
    if (
      !args.photo.s3Key.startsWith(`invitation/${String(event._id)}/`) ||
      args.photo.s3Key.includes('..')
    ) {
      throw new Error('INVALID_PHOTO_KEY');
    }
  }
  const wantsPremium =
    (args.cinematic !== undefined && args.cinematic !== 'seal') ||
    // La bibliothèque musicale est ouverte à tous ; importer sa musique reste Premium.
    args.music?.source === 'custom' ||
    args.photo !== undefined;
  if (wantsPremium && !eventHasFeature(event, 'cinematicInvitation')) {
    throw new Error('FEATURE_LOCKED');
  }
}
