/**
 * Moments d'un mariage (cérémonie, dîner, brunch…) — modèle partagé couple /
 * agence ⇄ invité ⇄ serveur. Source de vérité **pure** (aucun import Convex ni
 * React), sur le modèle de `lib/rsvp/questions.ts`.
 *
 * Règles :
 *  - Un mariage sans moment fonctionne comme avant : une seule réponse
 *    (`guests.rsvpStatus`).
 *  - Avec des moments, l'invité répond pour chacun de ceux auxquels il est
 *    invité (`guests.momentRsvps`). `guests.rsvpStatus` reste le statut global
 *    dérivé (présent à au moins un moment) : stats, rappels, plan de table et
 *    exports continuent donc de lire un seul champ.
 *  - `guests.momentIds` absent = invité à tous les moments.
 */

export const MAX_MOMENTS = 6;
export const MAX_MOMENT_LABEL = 60;
export const MAX_MOMENT_PLACE = 120;

export type MomentAnswerStatus = 'attending' | 'declined' | 'maybe';
export type GuestRsvpStatus = 'pending' | MomentAnswerStatus;

export interface Moment {
  /** Identifiant stable (généré côté éditeur). */
  id: string;
  label: string;
  /** Début, en ms epoch UTC. Absent = horaire non communiqué. */
  startsAt?: number;
  /** Lieu du moment, s'il diffère du lieu principal. */
  place?: string;
  /** Le plan de table s'applique à ce moment (dîner…). */
  seated?: boolean;
}

export interface MomentAnswer {
  momentId: string;
  status: MomentAnswerStatus;
  respondedAt: number;
}

/** Réponse sans horodatage (côté affichage). */
export type MomentAnswerLite = Pick<MomentAnswer, 'momentId' | 'status'>;

export interface MomentCheckIn {
  momentId: string;
  at: number;
}

const ANSWER_STATUSES: readonly MomentAnswerStatus[] = ['attending', 'declined', 'maybe'];

const clip = (s: string | undefined, max: number): string | undefined => {
  const out = s?.trim().slice(0, max);
  return out ? out : undefined;
};

/** Nettoie la saisie du couple : ids uniques, libellés bornés, 6 moments max, tri par heure. */
export function sanitizeMoments(input: readonly Moment[] | undefined): Moment[] {
  const seen = new Set<string>();
  const out: Moment[] = [];
  for (const m of input ?? []) {
    const id = m.id?.trim();
    const label = clip(m.label, MAX_MOMENT_LABEL);
    if (!id || !label || seen.has(id)) continue;
    seen.add(id);
    const startsAt =
      typeof m.startsAt === 'number' && Number.isFinite(m.startsAt) && m.startsAt > 0
        ? Math.round(m.startsAt)
        : undefined;
    out.push({
      id,
      label,
      ...(startsAt !== undefined ? { startsAt } : {}),
      ...(clip(m.place, MAX_MOMENT_PLACE) ? { place: clip(m.place, MAX_MOMENT_PLACE) } : {}),
      ...(m.seated ? { seated: true } : {}),
    });
    if (out.length === MAX_MOMENTS) break;
  }
  // Tri chronologique stable ; sans horaire, l'ordre de saisie est conservé en fin de liste.
  return out
    .map((m, i) => ({ m, i }))
    .sort((a, b) => (a.m.startsAt ?? Infinity) - (b.m.startsAt ?? Infinity) || a.i - b.i)
    .map(({ m }) => m);
}

/** Un seul moment n'a aucun sens : on le traite comme « pas de moments ». */
export function hasMultipleMoments(moments: readonly Moment[] | undefined): boolean {
  return (moments?.length ?? 0) >= 2;
}

/** Moments auxquels l'invité est invité (`momentIds` absent = tous). */
export function invitedMoments(
  moments: readonly Moment[] | undefined,
  momentIds: readonly string[] | undefined,
): Moment[] {
  if (!hasMultipleMoments(moments)) return [];
  const all = moments ?? [];
  if (momentIds === undefined) return [...all];
  const allowed = new Set(momentIds);
  return all.filter((m) => allowed.has(m.id));
}

export type MomentAnswerErrorCode = 'MOMENT_ANSWER_REQUIRED' | 'MOMENT_NOT_INVITED';

/**
 * Valide les réponses reçues contre les moments de l'invité. Autorité serveur :
 * écarte les ids inconnus, refuse une réponse à un moment non invité, exige une
 * réponse pour chaque moment invité.
 */
export function sanitizeMomentAnswers(
  moments: readonly Moment[] | undefined,
  momentIds: readonly string[] | undefined,
  incoming: ReadonlyArray<{ momentId: string; status: string }>,
  now: number,
): { answers: MomentAnswer[]; error?: MomentAnswerErrorCode } {
  const invited = invitedMoments(moments, momentIds);
  const known = new Set((moments ?? []).map((m) => m.id));
  const invitedIds = new Set(invited.map((m) => m.id));
  const byMoment = new Map<string, MomentAnswerStatus>();
  for (const a of incoming) {
    if (!known.has(a.momentId)) continue;
    if (!invitedIds.has(a.momentId)) return { answers: [], error: 'MOMENT_NOT_INVITED' };
    if (!(ANSWER_STATUSES as readonly string[]).includes(a.status)) continue;
    byMoment.set(a.momentId, a.status as MomentAnswerStatus);
  }
  const answers: MomentAnswer[] = [];
  for (const m of invited) {
    const status = byMoment.get(m.id);
    if (!status) return { answers: [], error: 'MOMENT_ANSWER_REQUIRED' };
    answers.push({ momentId: m.id, status, respondedAt: now });
  }
  return { answers };
}

/**
 * Statut global dérivé des réponses par moment : présent dès qu'un moment l'est,
 * sinon « peut-être » si l'un l'est, sinon refusé. Sans réponse : `pending`.
 */
export function deriveOverallStatus(answers: ReadonlyArray<{ status: string }>): GuestRsvpStatus {
  if (answers.length === 0) return 'pending';
  if (answers.some((a) => a.status === 'attending')) return 'attending';
  if (answers.some((a) => a.status === 'maybe')) return 'maybe';
  return 'declined';
}

/** Statut de l'invité pour un moment donné. `null` = non invité à ce moment. */
export function statusForMoment(
  guest: {
    rsvpStatus: GuestRsvpStatus;
    momentIds?: readonly string[];
    momentRsvps?: readonly MomentAnswerLite[];
  },
  moments: readonly Moment[] | undefined,
  momentId: string,
): GuestRsvpStatus | null {
  if (!hasMultipleMoments(moments)) return guest.rsvpStatus;
  if (!invitedMoments(moments, guest.momentIds).some((m) => m.id === momentId)) return null;
  return guest.momentRsvps?.find((a) => a.momentId === momentId)?.status ?? 'pending';
}

/**
 * Le plan de table concerne-t-il cet invité ? Sans moment « à table », tout
 * invité présent est concerné (comportement historique). Sinon seuls ceux qui
 * viennent à au moins un moment « à table » le sont.
 */
export function needsSeat(
  guest: {
    rsvpStatus: GuestRsvpStatus;
    momentIds?: readonly string[];
    momentRsvps?: readonly MomentAnswerLite[];
  },
  moments: readonly Moment[] | undefined,
): boolean {
  if (guest.rsvpStatus !== 'attending') return false;
  const seated = (moments ?? []).filter((m) => m.seated);
  if (!hasMultipleMoments(moments) || seated.length === 0) return true;
  return seated.some((m) => statusForMoment(guest, moments, m.id) === 'attending');
}

/**
 * Sanitize `momentIds` d'un invité : ids connus, dédoublonnés. Tous les moments
 * cochés = `undefined` (invité partout, y compris aux moments ajoutés plus tard).
 */
export function sanitizeGuestMomentIds(
  moments: readonly Moment[] | undefined,
  momentIds: readonly string[] | undefined,
): string[] | undefined {
  if (momentIds === undefined || !hasMultipleMoments(moments)) return undefined;
  const known = new Set((moments ?? []).map((m) => m.id));
  const ids = [...new Set(momentIds)].filter((id) => known.has(id));
  return ids.length === known.size ? undefined : ids;
}

/** Retire des réponses et pointages les moments supprimés par le couple. */
export function pruneRemovedMoments<T extends { momentId: string }>(
  rows: readonly T[] | undefined,
  moments: readonly Moment[],
): T[] | undefined {
  if (!rows) return undefined;
  const known = new Set(moments.map((m) => m.id));
  const kept = rows.filter((r) => known.has(r.momentId));
  return kept.length > 0 ? kept : undefined;
}

/** Reste-t-il un moment invité sans réponse ? (relance de réponse partielle) */
export function hasPendingMoment(
  moments: readonly Moment[] | undefined,
  momentIds: readonly string[] | undefined,
  momentRsvps: readonly MomentAnswerLite[] | undefined,
): boolean {
  const answered = new Set((momentRsvps ?? []).map((a) => a.momentId));
  return invitedMoments(moments, momentIds).some((m) => !answered.has(m.id));
}
