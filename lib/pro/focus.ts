/**
 * « À traiter aujourd'hui » du cockpit agence : la courte liste d'actions qui
 * répond à « par quoi je commence ? ». Pure — testée sans rendu.
 */
export interface FocusWedding {
  _id: string;
  partnerA: string;
  partnerB: string;
  daysUntil: number;
  rsvpTotal: number;
  status: 'draft' | 'active' | 'archived' | 'cancelled';
}

/** Ce qu'un mariage attend de l'agence, du plus pressant au plus calme. */
export type WeddingStep = 'door' | 'publish' | 'guests' | 'follow';

export function weddingNextStep(w: FocusWedding): WeddingStep {
  if (w.status === 'active' && w.daysUntil >= 0 && w.daysUntil <= 7) return 'door';
  if (w.status === 'draft') return 'publish';
  if (w.rsvpTotal === 0) return 'guests';
  return 'follow';
}

export type FocusItem =
  | { kind: 'overdue'; count: number; href: string }
  | { kind: 'door' | 'publish' | 'guests'; wedding: FocusWedding; href: string }
  | { kind: 'replies'; count: number; href: string };

/** Poids de tri : l'entrée de la salle d'abord, les retards ensuite. */
const WEIGHT: Record<FocusItem['kind'], number> = {
  door: 0,
  overdue: 1,
  publish: 2,
  guests: 3,
  replies: 4,
};

export const FOCUS_LIMIT = 4;

export function buildFocus(input: {
  upcoming: ReadonlyArray<FocusWedding>;
  overdueTasks: number;
  pendingRsvp: number;
}): FocusItem[] {
  const items: FocusItem[] = [];
  if (input.overdueTasks > 0) {
    items.push({ kind: 'overdue', count: input.overdueTasks, href: '/pro/planning' });
  }
  for (const w of input.upcoming) {
    if (w.status !== 'draft' && w.status !== 'active') continue;
    if (w.daysUntil < 0) continue;
    const step = weddingNextStep(w);
    if (step === 'door')
      items.push({ kind: 'door', wedding: w, href: `/events/${w._id}/check-in` });
    if (step === 'publish') items.push({ kind: 'publish', wedding: w, href: `/events/${w._id}` });
    if (step === 'guests') {
      items.push({ kind: 'guests', wedding: w, href: `/events/${w._id}/guests` });
    }
  }
  if (input.pendingRsvp > 0) {
    items.push({ kind: 'replies', count: input.pendingRsvp, href: '/pro/weddings' });
  }
  // Tri stable : à poids égal, le mariage le plus proche reste devant.
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => WEIGHT[a.item.kind] - WEIGHT[b.item.kind] || a.i - b.i)
    .slice(0, FOCUS_LIMIT)
    .map(({ item }) => item);
}
