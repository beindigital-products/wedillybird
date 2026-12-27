import { v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { requireUserId } from './lib/identity';
import { assertEventAccess } from './lib/eventAuth';
import { cleanGuestbookMessage, guestbookAuthorName } from './lib/guestbook';

/**
 * Un invité laisse (ou modifie) son message. Un seul message par invité ; toute
 * modification repasse en attente de validation. Le livre d'or doit avoir été
 * activé par le couple.
 */
export const submit = mutation({
  args: { token: v.string(), message: v.string() },
  handler: async (ctx, { token, message }) => {
    const guest = await ctx.db
      .query('guests')
      .withIndex('by_qr_token', (q) => q.eq('qrCodeToken', token))
      .first();
    if (!guest) throw new Error('INVITATION_NOT_FOUND');
    const event = await ctx.db.get(guest.eventId);
    if (!event) throw new Error('EVENT_NOT_FOUND');
    if (event.status === 'cancelled' || event.status === 'archived') {
      throw new Error('EVENT_CLOSED');
    }
    if (event.invitationSections?.guestbook?.enabled !== true) {
      throw new Error('GUESTBOOK_DISABLED');
    }
    const text = cleanGuestbookMessage(message);
    if (!text) throw new Error('EMPTY_MESSAGE');

    const now = Date.now();
    const existing = await ctx.db
      .query('guestbookMessages')
      .withIndex('by_guest', (q) => q.eq('guestId', guest._id))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, { message: text, status: 'pending', updatedAt: now });
    } else {
      await ctx.db.insert('guestbookMessages', {
        eventId: event._id,
        guestId: guest._id,
        authorName: guestbookAuthorName(guest.fullName),
        message: text,
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      });
    }
    return null;
  },
});

/** Messages du livre d'or pour la modération du couple (en attente d'abord). */
export const listForEvent = query({
  args: { eventId: v.id('events') },
  handler: async (ctx, { eventId }) => {
    const requesterId = await requireUserId(ctx);
    await assertEventAccess(ctx, eventId, requesterId);
    const all = await ctx.db
      .query('guestbookMessages')
      .withIndex('by_event', (q) => q.eq('eventId', eventId))
      .collect();
    return all
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'pending' ? -1 : 1;
        return b.createdAt - a.createdAt;
      })
      .map((m) => ({
        _id: m._id,
        authorName: m.authorName,
        message: m.message,
        status: m.status,
        createdAt: m.createdAt,
      }));
  },
});

/** Valide ou supprime un message. */
export const moderate = mutation({
  args: {
    eventId: v.id('events'),
    messageId: v.id('guestbookMessages'),
    action: v.union(v.literal('approve'), v.literal('delete')),
  },
  handler: async (ctx, { eventId, messageId, action }) => {
    const requesterId = await requireUserId(ctx);
    await assertEventAccess(ctx, eventId, requesterId, { write: true });
    const msg = await ctx.db.get(messageId);
    if (!msg || msg.eventId !== eventId) throw new Error('MESSAGE_NOT_FOUND');
    if (action === 'delete') await ctx.db.delete(messageId);
    else await ctx.db.patch(messageId, { status: 'approved', updatedAt: Date.now() });
    return null;
  },
});
