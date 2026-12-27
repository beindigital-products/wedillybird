import type { Doc } from '../_generated/dataModel';
import type { QueryCtx } from '../_generated/server';

export const GUESTBOOK_MAX_LENGTH = 400;
const MAX_SHOWN = 40;

export type GuestGuestbook = {
  /** Messages validés, du plus récent au plus ancien (prénoms uniquement). */
  approved: Array<{ name: string; message: string }>;
  /** Message de l'invité lui-même, avec son état de validation. */
  mine: { message: string; status: 'pending' | 'approved' } | null;
};

/** Prénom affiché dans le livre d'or : jamais le nom de famille. */
export function guestbookAuthorName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? '';
}

/** Nettoie un message : espaces, longueur. Retourne `null` s'il est vide. */
export function cleanGuestbookMessage(raw: string): string | null {
  const text = raw.replace(/\s+/g, ' ').trim().slice(0, GUESTBOOK_MAX_LENGTH);
  return text.length > 0 ? text : null;
}

/**
 * Livre d'or vu par UN invité : `null` si le couple ne l'a pas activé. Seuls les
 * messages validés des autres sont exposés.
 */
export async function buildGuestGuestbook(
  ctx: QueryCtx,
  event: Doc<'events'>,
  guest: Doc<'guests'>,
): Promise<GuestGuestbook | null> {
  if (event.invitationSections?.guestbook?.enabled !== true) return null;
  const all = await ctx.db
    .query('guestbookMessages')
    .withIndex('by_event', (q) => q.eq('eventId', event._id))
    .collect();
  const approved = all
    .filter((m) => m.status === 'approved')
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, MAX_SHOWN)
    .map((m) => ({ name: m.authorName, message: m.message }));
  const own = all.find((m) => m.guestId === guest._id);
  return { approved, mine: own ? { message: own.message, status: own.status } : null };
}
