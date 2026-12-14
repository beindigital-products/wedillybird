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
/*  FAQ pros                                                                  */
/* -------------------------------------------------------------------------- */

/** Identifiants des questions — Q/R via `Pros.faq.items.<key>.{q,a}`. */
export const FAQ_KEYS = [
  'brand',
  'money',
  'guests',
  'data',
  'cancel',
  'overage',
  'beginner',
] as const;
