/**
 * « À faire maintenant » du cockpit agence.
 *
 * À partir des agrégats déjà chargés par `pro:cockpit`, choisit au plus trois
 * actions concrètes, de la plus urgente à la moins urgente, chacune avec son
 * lien. Le planner ouvre son tableau de bord et sait par où commencer.
 *
 * Fonction pure, testée dans `tests/unit/pro/today-focus.test.ts`.
 */

export interface FocusWedding {
  _id: string;
  partnerA: string;
  partnerB: string;
  daysUntil: number;
  rsvpAttending: number;
  rsvpTotal: number;
  /** Invités sans réponse (statut RSVP `pending`). */
  rsvpPending: number;
  status: 'draft' | 'active' | 'archived' | 'cancelled';
}

export interface FocusDeadline {
  _id: string;
  title: string;
  daysUntil: number;
  eventId: string;
  coupleLabel: string;
}

export interface FocusInput {
  overdueTasks: number;
  draftEvents: number;
  upcoming: ReadonlyArray<FocusWedding>;
  deadlines: ReadonlyArray<FocusDeadline>;
}

export type FocusItem =
  | { kind: 'overdue'; count: number; href: string }
  | { kind: 'dayOf'; couple: string; days: number; href: string }
  | { kind: 'replies'; couple: string; pending: number; days: number; href: string }
  | { kind: 'deadline'; title: string; couple: string; days: number; href: string }
  | { kind: 'drafts'; count: number; href: string };

/** Fenêtre « jour J imminent ». */
export const DAY_OF_WINDOW = 14;
/** Fenêtre où les réponses manquantes deviennent une relance à faire. */
export const REPLIES_WINDOW = 60;
/** Fenêtre d'une échéance à signaler. */
export const DEADLINE_WINDOW = 7;

function couple(w: FocusWedding): string {
  return `${w.partnerA} & ${w.partnerB}`;
}

function pendingOf(w: FocusWedding): number {
  return Math.max(0, w.rsvpPending);
}

export function computeTodayFocus(input: FocusInput, max = 3): FocusItem[] {
  const items: FocusItem[] = [];
  const live = input.upcoming.filter((w) => w.status === 'active' && w.daysUntil >= 0);

  if (input.overdueTasks > 0) {
    items.push({ kind: 'overdue', count: input.overdueTasks, href: '/pro/planning' });
  }

  const soonest = [...live].sort((a, b) => a.daysUntil - b.daysUntil)[0];
  if (soonest && soonest.daysUntil <= DAY_OF_WINDOW) {
    items.push({
      kind: 'dayOf',
      couple: couple(soonest),
      days: soonest.daysUntil,
      href: `/events/${soonest._id}`,
    });
  }

  // Le mariage le plus proche qui attend encore des réponses (hors celui déjà
  // signalé en jour J, pour ne pas répéter le même couple).
  const needsReplies = [...live]
    .filter((w) => w.daysUntil <= REPLIES_WINDOW && pendingOf(w) > 0)
    .filter((w) => !(items.some((i) => i.kind === 'dayOf') && w._id === soonest?._id))
    .sort((a, b) => a.daysUntil - b.daysUntil)[0];
  if (needsReplies) {
    items.push({
      kind: 'replies',
      couple: couple(needsReplies),
      pending: pendingOf(needsReplies),
      days: needsReplies.daysUntil,
      href: `/events/${needsReplies._id}/guests`,
    });
  }

  const nextDeadline = [...input.deadlines]
    .filter((d) => d.daysUntil >= 0 && d.daysUntil <= DEADLINE_WINDOW)
    .sort((a, b) => a.daysUntil - b.daysUntil)[0];
  if (nextDeadline) {
    items.push({
      kind: 'deadline',
      title: nextDeadline.title,
      couple: nextDeadline.coupleLabel,
      days: nextDeadline.daysUntil,
      href: '/pro/planning',
    });
  }

  if (input.draftEvents > 0) {
    items.push({ kind: 'drafts', count: input.draftEvents, href: '/pro/weddings' });
  }

  return items.slice(0, Math.max(0, max));
}
