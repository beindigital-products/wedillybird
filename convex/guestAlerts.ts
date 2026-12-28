import { v } from 'convex/values';
import { internalMutation, internalQuery, query } from './_generated/server';
import { requireUserId } from './lib/identity';
import { assertEventAccess } from './lib/eventAuth';
import {
  ALERT_MIN_INTERVAL_MS,
  alertQuotaForEvent,
  gateAlert,
  type AlertKind,
} from './lib/guestAlertPolicy';

const kindValidator = v.union(v.literal('seating'), v.literal('announcement'));

/** État affiché à côté des boutons « Prévenir les invités ». */
export const status = query({
  args: { eventId: v.id('events') },
  handler: async (ctx, { eventId }) => {
    const userId = await requireUserId(ctx);
    const event = await assertEventAccess(ctx, eventId, userId, { write: true });
    const rows = await ctx.db
      .query('guestAlerts')
      .withIndex('by_event', (q) => q.eq('eventId', eventId))
      .collect();
    const quota = alertQuotaForEvent(event);
    const used = rows.filter((r) => r.paid).length;
    const last = (kind: AlertKind) =>
      rows.filter((r) => r.kind === kind).reduce((max, r) => Math.max(max, r.sentAt), 0);
    const lastSeating = last('seating');
    const lastAnnouncement = last('announcement');
    return {
      quota,
      used,
      remaining: Math.max(0, quota - used),
      seatingNextAllowedAt: lastSeating ? lastSeating + ALERT_MIN_INTERVAL_MS : null,
      announcementNextAllowedAt: lastAnnouncement ? lastAnnouncement + ALERT_MIN_INTERVAL_MS : null,
    };
  },
});

/** Contrôle d'accès + règle, puis liste des invités présents à prévenir. */
export const _prepare = internalQuery({
  args: { eventId: v.id('events'), requesterId: v.id('users'), kind: kindValidator },
  handler: async (ctx, { eventId, requesterId, kind }) => {
    const event = await assertEventAccess(ctx, eventId, requesterId, { write: true });
    if (event.status !== 'active') throw new Error('EVENT_NOT_PUBLISHED');

    const sections = event.invitationSections;
    if (kind === 'seating' && !sections?.seating?.shared) throw new Error('NOTHING_TO_ALERT');
    if (kind === 'announcement' && !sections?.announcement?.text?.trim()) {
      throw new Error('NOTHING_TO_ALERT');
    }

    const previous = await ctx.db
      .query('guestAlerts')
      .withIndex('by_event', (q) => q.eq('eventId', eventId))
      .collect();
    const gate = gateAlert({
      event,
      kind,
      previous: previous.map((p) => ({ kind: p.kind, sentAt: p.sentAt, paid: p.paid })),
      now: Date.now(),
    });
    if (!gate.ok) throw new Error(gate.reason);

    const owner = await ctx.db.get(event.ownerId);
    const guests = await ctx.db
      .query('guests')
      .withIndex('by_event_rsvp', (q) => q.eq('eventId', eventId).eq('rsvpStatus', 'attending'))
      .collect();

    return {
      paid: gate.paid,
      eventTitle: event.title,
      coupleNames: `${event.coupleNames.partnerA} & ${event.coupleNames.partnerB}`,
      ownerLocale: owner?.locale,
      announcementText: sections?.announcement?.text?.trim(),
      guests: guests.map((g) => ({
        _id: g._id,
        fullName: g.fullName,
        phone: g.optedOutAt ? undefined : g.phone,
        email: g.email,
        qrCodeToken: g.qrCodeToken,
        invitationChannel: g.invitationChannel,
      })),
    };
  },
});

export const _record = internalMutation({
  args: {
    eventId: v.id('events'),
    kind: kindValidator,
    sentBy: v.id('users'),
    paid: v.boolean(),
    counts: v.object({
      whatsapp: v.number(),
      sms: v.number(),
      email: v.number(),
      skipped: v.number(),
      failed: v.number(),
    }),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert('guestAlerts', { ...args, sentAt: Date.now() });
  },
});
