/**
 * Structure de la page Pros (`/pros`) — agences & wedding planners.
 *
 * Les montants restent pilotés par `lib/payments/subscriptions.ts` ; ce module
 * ne décrit que la *structure* (identifiants stables). Les libellés visibles
 * sont résolus par les composants via next-intl (namespace `Pros`).
 */

/* -------------------------------------------------------------------------- */
/*  Parcours « de A à Z » — le constat → la promesse                          */
/* -------------------------------------------------------------------------- */

/** Étapes du parcours — libellés via `Pros.journey.steps.<step>.{title,detail}`. */
export const JOURNEY_STEPS = ['01', '02', '03', '04', '05', '06'] as const;

/* -------------------------------------------------------------------------- */
/*  Add-ons & dépassements (transverses, hors tiering)                        */
/* -------------------------------------------------------------------------- */

/** Une ligne de prix : seul l'identifiant est structurel (libellés via i18n). */
interface PriceLine {
  /** Clé stable → `Pros.pricing.addons.<key>.*` ou `Pros.pricing.overages.<key>.*`. */
  key: string;
}

export const ADDONS: readonly PriceLine[] = [
  { key: 'stripe' },
  { key: 'hdUpsell' },
  { key: 'extraSeat' },
  { key: 'concurrentEvent' },
];

export const OVERAGES: readonly PriceLine[] = [
  { key: 'message' },
  { key: 'guest' },
  { key: 'storage' },
];

/* -------------------------------------------------------------------------- */
/*  Capacités par forfait (garde-fou marge — pas le récit de vente)           */
/* -------------------------------------------------------------------------- */

interface CapacityRow {
  /** Clé stable → `Pros.pricing.capacities.<key>` (libellé de ligne). */
  key: string;
  starter: string;
  business: string;
  /** Clé i18n si la valeur est textuelle (ex. « Illimités »), sinon valeur brute. */
  agency: string;
  /** `true` quand `agency` est une clé i18n plutôt qu'une valeur affichable telle quelle. */
  agencyIsKey?: boolean;
}

export const CAPACITIES: readonly CapacityRow[] = [
  { key: 'concurrentWeddings', starter: '5', business: '20', agency: '50' },
  { key: 'guestsPerWedding', starter: '150', business: '150', agency: '150' },
  { key: 'messagesPerMonth', starter: '3 000', business: '10 000', agency: '25 000' },
  { key: 'galleryStorage', starter: '50 Go', business: '200 Go', agency: '500 Go' },
  { key: 'teamSeats', starter: '2', business: '8', agency: 'unlimited', agencyIsKey: true },
];

/* -------------------------------------------------------------------------- */
/*  FAQ pros                                                                  */
/* -------------------------------------------------------------------------- */

/** Identifiants des questions — Q/R via `Pros.faq.items.<key>.{q,a}`. */
export const FAQ_KEYS = ['brand', 'money', 'guests', 'data', 'cancel', 'beginner'] as const;
