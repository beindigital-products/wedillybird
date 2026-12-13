/**
 * Parcours du couple sur son tableau de bord (`/events/[eventId]`).
 *
 * Cinq étapes, dans l'ordre où un couple les franchit. Chaque étape est
 * calculée à partir de l'état réel de l'événement : rien n'est stocké, rien ne
 * peut se désynchroniser. L'écran en tire deux choses :
 *  - la frise « 2 étapes sur 5 » (fait / en cours / à venir) ;
 *  - UNE seule prochaine action, mise en avant avec son bouton.
 *
 * Fonction pure : aucune dépendance React / Convex, testée dans
 * `tests/unit/couple/journey.test.ts`.
 */

export type JourneyStepId = 'details' | 'guests' | 'plan' | 'publish' | 'send';

export type JourneyStepState = 'done' | 'current' | 'todo';

export interface JourneyInput {
  /** Le lieu est renseigné (nom non vide). */
  hasVenue: boolean;
  /** Nombre total d'invitations (foyers) dans la liste. */
  guestCount: number;
  /** Nombre d'invités déjà invités (invitation envoyée au moins une fois). */
  invitedCount: number;
  /**
   * La publication est couverte : forfait particulier payé, ou mariage porté
   * par une agence (abonnement, crédit, compte offert).
   */
  planCovered: boolean;
  /** Statut de l'événement. */
  status: 'draft' | 'active' | 'archived' | 'cancelled';
}

export interface JourneyStep {
  id: JourneyStepId;
  state: JourneyStepState;
}

export interface Journey {
  steps: JourneyStep[];
  doneCount: number;
  total: number;
  /** Étape à mettre en avant ; `null` quand tout est fait. */
  next: JourneyStepId | null;
}

const ORDER: readonly JourneyStepId[] = ['details', 'guests', 'plan', 'publish', 'send'];

function isDone(id: JourneyStepId, input: JourneyInput): boolean {
  const published = input.status !== 'draft';
  switch (id) {
    case 'details':
      return input.hasVenue;
    case 'guests':
      return input.guestCount > 0;
    case 'plan':
      // Un événement déjà publié a forcément passé la porte de publication.
      return input.planCovered || published;
    case 'publish':
      return published;
    case 'send':
      return input.invitedCount > 0;
  }
}

export function computeJourney(input: JourneyInput): Journey {
  const done = ORDER.map((id) => isDone(id, input));
  const nextIndex = done.indexOf(false);
  const steps = ORDER.map((id, i) => ({
    id,
    state: done[i] ? 'done' : i === nextIndex ? 'current' : 'todo',
  })) satisfies JourneyStep[];
  return {
    steps,
    doneCount: done.filter(Boolean).length,
    total: ORDER.length,
    next: nextIndex === -1 ? null : ORDER[nextIndex]!,
  };
}

/**
 * Jours restants avant le mariage, arrondis au jour calendaire supérieur
 * (J-1 la veille, J-0 le jour même). Négatif une fois passé.
 */
export function daysUntil(eventDate: number, now: number): number {
  const DAY = 24 * 60 * 60 * 1000;
  return Math.ceil((eventDate - now) / DAY);
}
