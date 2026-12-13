import { v } from 'convex/values';
import { internalMutation, mutation, query } from './_generated/server';
import { internal } from './_generated/api';
import { assertWebhookSecret } from './lib/webhookSecret';
import { requireUserId } from './lib/identity';
import { CREDIT_PACK, CREDIT_PACK_GRANTS, nextWhiteLabelUntil } from './lib/creditPacks';
import { expireDueLots, revokeLot } from './lib/creditLots';
import { CREDIT_VALIDITY_MS } from './lib/proOffer';

const CURRENCY = v.union(
  v.literal('EUR'),
  v.literal('USD'),
  v.literal('XOF'),
  v.literal('MAD'),
  v.literal('TND'),
);

/**
 * Enregistre un achat Pay-as-you-go pro et crédite l'organisation.
 *
 * Idempotent : si une row avec le même `stripeSessionId` existe déjà, on
 * retourne `{ alreadyApplied: true }` sans rien re-créditer. Cette garantie
 * est importante car Stripe peut redélivrer le même `checkout.session.completed`
 * en cas de timeout webhook.
 */
export const markPurchase = mutation({
  args: {
    // Secret partagé Vercel ⇄ Convex : crédite un slot d'event pro (79 €).
    // Sans ce garde, un appel direct anonyme offrait des crédits à volonté.
    webhookSecret: v.string(),
    organizationId: v.id('organizations'),
    requesterId: v.id('users'),
    /** Pack acheté (grille v3). Absent = ancien achat unitaire. */
    pack: v.optional(CREDIT_PACK),
    stripeSessionId: v.string(),
    amountMinor: v.number(),
    currency: CURRENCY,
  },
  handler: async (ctx, args) => {
    assertWebhookSecret(args.webhookSecret);
    const existing = await ctx.db
      .query('paygPurchases')
      .withIndex('by_session', (q) => q.eq('stripeSessionId', args.stripeSessionId))
      .first();
    if (existing) {
      return { ok: true as const, alreadyApplied: true };
    }

    const org = await ctx.db.get(args.organizationId);
    if (!org) throw new Error('ORGANIZATION_NOT_FOUND');

    const now = Date.now();
    const pack = args.pack ?? 'single';
    const grant = CREDIT_PACK_GRANTS[pack];
    await ctx.db.insert('paygPurchases', {
      organizationId: args.organizationId,
      requesterId: args.requesterId,
      stripeSessionId: args.stripeSessionId,
      amountMinor: args.amountMinor,
      currency: args.currency,
      pack,
      credits: grant.credits,
      // Lot de crédits : valable 24 mois, consommé du plus ancien au plus récent.
      creditsRemaining: grant.credits,
      expiresAt: now + CREDIT_VALIDITY_MS,
      lotOpen: true,
      createdAt: now,
    });

    const currentCredits = org.paygCredits ?? 0;
    const whiteLabelUntil = nextWhiteLabelUntil(org.whiteLabelUntil, grant.whiteLabelMonths, now);
    await ctx.db.patch(args.organizationId, {
      paygCredits: currentCredits + grant.credits,
      ...(whiteLabelUntil !== org.whiteLabelUntil ? { whiteLabelUntil } : {}),
      updatedAt: now,
    });

    // Best-effort owner notification: only sent on the first transition (the
    // idempotency guard above already returned for repeat webhooks). If the
    // owner has no email, we silently skip — the credit is still applied.
    const owner = await ctx.db.get(org.ownerId);
    if (owner?.email) {
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://wedillybird.com';
      await ctx.scheduler.runAfter(0, internal.emailActions.sendProNotification, {
        to: owner.email,
        recipientName: owner.fullName ?? owner.phone ?? '',
        organizationName: org.name,
        kind: 'payg-credit-activated' as const,
        detailKey: 'paygCreditDetail',
        detailVars: { credits: currentCredits + grant.credits },
        ctaLabelKey: 'paygCreditActivated',
        ctaUrl: `${baseUrl.replace(/\/$/, '')}/pro/billing`,
        locale: owner.locale,
      });
    }

    return { ok: true as const, alreadyApplied: false };
  },
});

/**
 * Achat de crédits remboursé ou contesté dans Stripe : retire au prorata les
 * crédits non dépensés du lot (et, si total, la marque blanche d'un pack 12). Appelé par le webhook
 * quand la charge remboursée ne correspond à aucun paiement particulier.
 * Idempotent. `found: false` si la session n'est pas un achat de crédits.
 */
export const revokeBySession = mutation({
  args: {
    webhookSecret: v.string(),
    stripeSessionId: v.string(),
    /** Cumul remboursé et montant débité, unités mineures (comme Stripe). */
    refundedAmountMinor: v.number(),
    chargedAmountMinor: v.number(),
  },
  handler: async (
    ctx,
    { webhookSecret, stripeSessionId, refundedAmountMinor, chargedAmountMinor },
  ) => {
    assertWebhookSecret(webhookSecret);
    const lot = await ctx.db
      .query('paygPurchases')
      .withIndex('by_session', (q) => q.eq('stripeSessionId', stripeSessionId))
      .first();
    if (!lot) return { ok: true as const, found: false as const };
    const res = await revokeLot(ctx, lot, Date.now(), {
      refundedMinor: refundedAmountMinor,
      chargedMinor: chargedAmountMinor,
    });
    return { ok: true as const, found: true as const, ...res };
  },
});

/** Tâche planifiée : ferme les lots de crédits arrivés à échéance (24 mois). */
export const expireCreditLots = internalMutation({
  args: {},
  handler: async (ctx) => expireDueLots(ctx, Date.now(), 200),
});

export const getCreditsByOrganization = query({
  args: { organizationId: v.id('organizations') },
  handler: async (ctx, { organizationId }) => {
    const requesterId = await requireUserId(ctx);
    const org = await ctx.db.get(organizationId);
    if (!org) return null;
    if (org.ownerId !== requesterId) {
      const member = await ctx.db
        .query('organizationMemberships')
        .withIndex('by_org_user', (q) =>
          q.eq('organizationId', organizationId).eq('userId', requesterId),
        )
        .first();
      if (!member || member.status !== 'active') throw new Error('FORBIDDEN');
    }
    const now = Date.now();
    const lots = await ctx.db
      .query('paygPurchases')
      .withIndex('by_organization', (q) => q.eq('organizationId', organizationId))
      .collect();
    const live = lots
      .filter(
        (l) => l.lotOpen === true && (l.creditsRemaining ?? 0) > 0 && (l.expiresAt ?? 0) > now,
      )
      .sort((a, b) => (a.expiresAt ?? 0) - (b.expiresAt ?? 0));
    return {
      credits: org.paygCredits ?? 0,
      /** Prochaine échéance : combien de crédits expirent, et quand. */
      nextExpiry: live[0]
        ? { credits: live[0].creditsRemaining ?? 0, at: live[0].expiresAt ?? 0 }
        : null,
    };
  },
});

/**
 * Liste les 50 derniers achats Pay-as-you-go d'une organisation, triés par
 * date décroissante. Owner-only (le check d'accès est strictement identique
 * à `getCreditsByOrganization`). MVP : pas de pagination — 50 achats c'est
 * largement au-delà de la volumétrie attendue par compte pro.
 */
export const listByOrganization = query({
  args: { organizationId: v.id('organizations') },
  handler: async (ctx, { organizationId }) => {
    const requesterId = await requireUserId(ctx);
    const org = await ctx.db.get(organizationId);
    if (!org) return [];
    if (org.ownerId !== requesterId) {
      const member = await ctx.db
        .query('organizationMemberships')
        .withIndex('by_org_user', (q) =>
          q.eq('organizationId', organizationId).eq('userId', requesterId),
        )
        .first();
      if (!member || member.status !== 'active') throw new Error('FORBIDDEN');
    }
    const rows = await ctx.db
      .query('paygPurchases')
      .withIndex('by_organization', (q) => q.eq('organizationId', organizationId))
      .collect();
    return rows
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 50)
      .map((p) => ({
        _id: p._id,
        amountMinor: p.amountMinor,
        currency: p.currency,
        stripeSessionId: p.stripeSessionId,
        pack: p.pack ?? 'single',
        credits: p.credits ?? 1,
        createdAt: p.createdAt,
      }));
  },
});
