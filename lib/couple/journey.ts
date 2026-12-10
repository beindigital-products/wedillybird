/**
 * Où en est un mariage dans son parcours — la logique derrière « Votre
 * prochaine étape » de l'accueil couple. Pure : testée sans rendu.
 */
export const JOURNEY_STEPS = ['guests', 'publish', 'send', 'replies', 'day'] as const;
type JourneyStepKey = (typeof JOURNEY_STEPS)[number];

/**
 * `numbers` : des invités existent mais aucun n'a de numéro — variante de `send`.
 * `seating` : tout le monde a répondu et le mariage est encore loin — on place
 * les invités avant de parler de l'entrée.
 */
type JourneyMoment = JourneyStepKey | 'numbers' | 'seating' | 'after' | 'closed';

interface JourneyInput {
  status: 'draft' | 'active' | 'archived' | 'cancelled';
  /** Jours avant le mariage (négatif = passé). */
  daysUntil: number;
  counts: { total: number; pending: number; invited: number; withPhone: number };
}

export function resolveJourney({ status, daysUntil, counts }: JourneyInput): {
  moment: JourneyMoment;
  /** Index dans `JOURNEY_STEPS` ; `JOURNEY_STEPS.length` quand tout est derrière. */
  index: number;
} {
  if (status === 'archived' || status === 'cancelled') {
    return { moment: 'closed', index: JOURNEY_STEPS.length };
  }
  if (daysUntil < 0 && status === 'active') return { moment: 'after', index: JOURNEY_STEPS.length };
  if (counts.total === 0) return { moment: 'guests', index: 0 };
  if (status === 'draft') return { moment: 'publish', index: 1 };
  if (counts.invited < counts.withPhone) return { moment: 'send', index: 2 };
  if (counts.withPhone === 0 && counts.pending > 0) return { moment: 'numbers', index: 2 };
  // À une semaine du mariage, l'entrée passe devant les dernières réponses.
  if (counts.pending > 0 && daysUntil > 7) return { moment: 'replies', index: 3 };
  if (daysUntil > 7) return { moment: 'seating', index: 4 };
  return { moment: 'day', index: 4 };
}
