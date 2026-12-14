import { v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { assertWebhookSecret } from './lib/webhookSecret';
import { requireUserId } from './lib/identity';
import { GUEST_CAP_PRO_EVENT } from './lib/guestCap';

/** Miroir de `lib/payments/subscriptions.ts` (`PRO_EXTRA_GUEST_BLOCK`, max 20). */
const BLOCK = 50;
const MAX_BLOCKS = 20;

const CURRENCY = v.union(
  v.literal('EUR'),
  v.literal('USD'),
  v.literal('XOF'),
  v.literal('MAD'),
  v.literal('TND'),
);

/**
 * Avant d'ouvrir le checkout : le demandeur gère-t-il l'organisation qui porte
 * ce mariage ? Retourne l'organisation et le plafond actuel, ou throw.
 * Empêche d'acheter (et de payer) des places pour le mariage d'une autre agence.
 */
export const checkoutContext = query({
  args: { eventId: v.id('events') },
  handler: async (ctx, { eventId }) => {
    const userId = await requireUserId(ctx);
    const event = await ctx.db.get(eventId);
    if (!event?.organizationId) throw new Error('NOT_A_PRO_EVENT');
    const orgId = event.organizationId;
    const membership = await ctx.db
      .query('organizationMemberships')
      .withIndex('by_org_user', (q) => q.eq('organizationId', orgId).eq('userId', userId))
      .first();
    if (
      !membership ||
      membership.status !== 'active' ||
      (membership.role !== 'owner' && membership.role !== 'admin')
    ) {
      throw new Error('FORBIDDEN');
    }
    const org = await ctx.db.get(orgId);
    return {
      organizationId: orgId,
      stripeCustomerId: org?.stripeCustomerId ?? null,
      guestCap: GUEST_CAP_PRO_EVENT + (event.extraGuestSlots ?? 0),
    };
  },
});

/**
 * Webhook Stripe : ajoute les places payées au mariage. Idempotent par
 * Checkout Session (Stripe peut redélivrer). Refuse un mariage qui
 * n'appartient pas à l'organisation de l'achat.
 */
export const markPurchase = mutation({
  args: {
    webhookSecret: v.string(),
    organizationId: v.id('organizations'),
    requesterId: v.id('users'),
    eventId: v.id('events'),
    blocks: v.number(),
    stripeSessionId: v.string(),
    amountMinor: v.number(),
    currency: CURRENCY,
  },
  handler: async (ctx, args) => {
    assertWebhookSecret(args.webhookSecret);
    if (!Number.isInteger(args.blocks) || args.blocks < 1 || args.blocks > MAX_BLOCKS) {
      throw new Error('INVALID_BLOCKS');
    }
    const existing = await ctx.db
      .query('proGuestPurchases')
      .withIndex('by_session', (q) => q.eq('stripeSessionId', args.stripeSessionId))
      .first();
    if (existing) return { ok: true as const, alreadyApplied: true };

    const event = await ctx.db.get(args.eventId);
    if (!event) throw new Error('EVENT_NOT_FOUND');
    if (event.organizationId !== args.organizationId) throw new Error('ORGANIZATION_MISMATCH');

    const guests = args.blocks * BLOCK;
    const now = Date.now();
    await ctx.db.insert('proGuestPurchases', {
      organizationId: args.organizationId,
      eventId: args.eventId,
      requesterId: args.requesterId,
      stripeSessionId: args.stripeSessionId,
      blocks: args.blocks,
      guests,
      amountMinor: args.amountMinor,
      currency: args.currency,
      createdAt: now,
    });
    await ctx.db.patch(args.eventId, {
      extraGuestSlots: (event.extraGuestSlots ?? 0) + guests,
      updatedAt: now,
    });
    return { ok: true as const, alreadyApplied: false };
  },
});
