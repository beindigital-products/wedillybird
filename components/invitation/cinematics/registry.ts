/**
 * Registre des cinématiques d'ouverture d'invitation.
 *
 * Données pures (importables côté serveur comme côté client) — les
 * composants eux-mêmes sont chargés dynamiquement par `player.tsx` pour ne
 * pas alourdir le bundle des invités : seul le thème choisi est téléchargé.
 *
 * `seal` (le sceau v3) reste le défaut historique : tout event sans champ
 * `invitationCinematic` continue de jouer exactement la même ouverture.
 * Le CHOIX d'un autre thème est réservé Premium/Pro (`cinematicInvitation`).
 */
import type { MusicTrackId } from '@/lib/invitation/music';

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
  'jardin-japonais',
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

export const DEFAULT_CINEMATIC: CinematicId = 'seal';

/**
 * Cinématiques actuellement PROPOSÉES au public (pickers couple + agence,
 * bento landing). Les univers absents de cette liste restent dans le code
 * (rendus par `player.tsx`, validés côté serveur, accessibles via
 * `?cinematic=` en preview) mais sont retirés des surfaces de choix.
 * Ré-exposer un univers = rajouter son id ici, rien d'autre à modifier.
 *
 * `seal` est le défaut, seul univers accessible sans Premium. Les quatorze
 * autres sont des plaques filmées « ouvertes au doigt » (`photo-scene.tsx`) :
 * leur description i18n décrit le geste de l'invité et ce qu'il découvre.
 * L'ordre de cette liste est celui de la pellicule des pickers.
 *
 * ⚠️ Avant d'en rouvrir d'autres : `theatre` et `voyage` appellent des clés
 * i18n absentes des locales (`actOne`, `passDate`, `passGate`, `passSeat`)
 * et planteront au runtime. Contrôler avec l'audit de complétude i18n du skill
 * `invitation-cinematic` — la validation de parité ne les détecte pas.
 */
export const AVAILABLE_CINEMATIC_IDS: readonly CinematicId[] = [
  'seal',
  'floral',
  'fairepart',
  'royal',
  'lanternes',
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
];

export function isCinematicId(value: unknown): value is CinematicId {
  return typeof value === 'string' && (CINEMATIC_IDS as readonly string[]).includes(value);
}

/** Normalise une valeur stockée/URL vers un id valide (défaut : sceau). */
export function asCinematicId(value: unknown): CinematicId {
  return isCinematicId(value) ? value : DEFAULT_CINEMATIC;
}

interface CinematicMeta {
  id: CinematicId;
  /** Piste suggérée quand le couple active la musique depuis ce thème. */
  suggestedTrackId: MusicTrackId;
  /** Scène sombre (utile aux pickers pour le rendu des vignettes). */
  dark: boolean;
  /**
   * La scène attend le geste de l'invité (briser le sceau, poser le diamant,
   * allumer la bougie…) : ce geste démarre aussi la musique, le shell
   * n'affiche donc pas sa porte.
   */
  opensOnTap?: boolean;
}

export const CINEMATIC_META: Record<CinematicId, CinematicMeta> = {
  seal: { id: 'seal', suggestedTrackId: 'aurore', dark: false, opensOnTap: true },
  fairepart: { id: 'fairepart', suggestedTrackId: 'aurore', dark: false, opensOnTap: true },
  royal: { id: 'royal', suggestedTrackId: 'celebration', dark: true, opensOnTap: true },
  floral: { id: 'floral', suggestedTrackId: 'jardin', dark: false, opensOnTap: true },
  cake: { id: 'cake', suggestedTrackId: 'celebration', dark: true },
  voyage: { id: 'voyage', suggestedTrackId: 'envol', dark: true },
  theatre: { id: 'theatre', suggestedTrackId: 'harmonie', dark: true },
  etoiles: { id: 'etoiles', suggestedTrackId: 'harmonie', dark: true },
  lanternes: { id: 'lanternes', suggestedTrackId: 'aurore', dark: true, opensOnTap: true },
  rivage: { id: 'rivage', suggestedTrackId: 'envol', dark: false },
  feux: { id: 'feux', suggestedTrackId: 'celebration', dark: true },
  deco: { id: 'deco', suggestedTrackId: 'harmonie', dark: true },
  'jardin-japonais': { id: 'jardin-japonais', suggestedTrackId: 'jardin', dark: false },
  vinyle: { id: 'vinyle', suggestedTrackId: 'harmonie', dark: false, opensOnTap: true },
  flamme: { id: 'flamme', suggestedTrackId: 'aurore', dark: true, opensOnTap: true },
  vitrail: { id: 'vitrail', suggestedTrackId: 'harmonie', dark: true, opensOnTap: true },
  escale: { id: 'escale', suggestedTrackId: 'envol', dark: false, opensOnTap: true },
  champagne: { id: 'champagne', suggestedTrackId: 'celebration', dark: false, opensOnTap: true },
  riviera: { id: 'riviera', suggestedTrackId: 'envol', dark: false, opensOnTap: true },
  riad: { id: 'riad', suggestedTrackId: 'aurore', dark: true, opensOnTap: true },
  livre: { id: 'livre', suggestedTrackId: 'jardin', dark: false, opensOnTap: true },
  machine: { id: 'machine', suggestedTrackId: 'harmonie', dark: false, opensOnTap: true },
  disco: { id: 'disco', suggestedTrackId: 'celebration', dark: true, opensOnTap: true },
};
