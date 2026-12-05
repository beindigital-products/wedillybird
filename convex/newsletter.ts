import { v } from 'convex/values';
import { internalMutation, internalQuery, mutation, query } from './_generated/server';
import type { MutationCtx, QueryCtx } from './_generated/server';
import type { Id } from './_generated/dataModel';
import { requireAdmin } from './lib/identity';
import { decideRateLimit } from './lib/rateLimit';
import { assertWebhookSecret } from './lib/webhookSecret';

/**
 * Adresse acceptable pour un envoi : plus stricte que `isValidEmail` (qui
 * laisse passer `<script>@x.test`). Partie locale limitée aux caractères
 * usuels d'une adresse (lettres, chiffres, `._%+'-`), domaine en labels
 * alphanumériques (FON-021).
 */
const STRICT_EMAIL_RE = /^[A-Za-z0-9._%+'-]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$/;

export function isStrictEmail(value: string): boolean {
  return value.length <= 254 && STRICT_EMAIL_RE.test(value);
}

/** Revérifie le rôle admin d'un id déjà authentifié par l'appelant (fonctions internes). */
async function assertAdminDoc(ctx: MutationCtx | QueryCtx, adminId: Id<'users'>) {
  const u = await ctx.db.get(adminId);
  if (!u || u.role !== 'admin') throw new Error('FORBIDDEN');
  return u;
}

/* ----------------------- Limitation de débit (SEC-010) ---------------------- */

/**
 * Seuils. La clé « par IP » est fournie par la route Next à partir de l'en-tête
 * de la plateforme (jamais d'un champ de formulaire) ; les plafonds globaux et
 * par adresse protègent aussi un appelant qui parle directement à Convex.
 */
export const PUBLIC_SEND_LIMITS = {
  newsletter: {
    perKey: { max: 5, windowMs: 3_600_000 },
    global: { max: 200, windowMs: 3_600_000 },
  },
  contact: { perKey: { max: 5, windowMs: 3_600_000 }, global: { max: 100, windowMs: 3_600_000 } },
} as const;

type RateDecision = { allow: true } | { allow: false; retryAfterMs: number };

async function consumeBucket(
  ctx: MutationCtx,
  scope: string,
  key: string,
  max: number,
  windowMs: number,
): Promise<RateDecision> {
  const existing = await ctx.db
    .query('rateLimitBuckets')
    .withIndex('by_scope_key', (q) => q.eq('scope', scope).eq('key', key))
    .first();
  const now = Date.now();
  const decision = decideRateLimit(
    existing ? { count: existing.count, windowStartedAt: existing.windowStartedAt } : null,
    now,
    max,
    windowMs,
  );
  if (!decision.allow) return { allow: false, retryAfterMs: decision.retryAfterMs };
  if (existing) {
    await ctx.db.patch(existing._id, {
      count: decision.nextState.count,
      windowStartedAt: decision.nextState.windowStartedAt,
      updatedAt: now,
    });
  } else {
    await ctx.db.insert('rateLimitBuckets', {
      scope,
      key,
      count: decision.nextState.count,
      windowStartedAt: decision.nextState.windowStartedAt,
      updatedAt: now,
    });
  }
  return { allow: true };
}

/**
 * Pont pour les routes publiques `/api/contact` et `/api/newsletter` : consomme
 * un jeton de débit pour (scope, clé d'appelant) puis pour le plafond global.
 * Protégé par le secret partagé (la route est le seul appelant légitime ; un
 * appel direct ne peut ni lire ni vider les compteurs).
 */
export const consumePublicSendQuota = mutation({
  args: {
    webhookSecret: v.string(),
    scope: v.union(v.literal('newsletter'), v.literal('contact')),
    /** Empreinte de l'IP réelle, calculée côté Next. */
    key: v.string(),
  },
  handler: async (ctx, { webhookSecret, scope, key }) => {
    assertWebhookSecret(webhookSecret);
    const limits = PUBLIC_SEND_LIMITS[scope];
    const perKey = await consumeBucket(
      ctx,
      `${scope}_ip`,
      key.slice(0, 128),
      limits.perKey.max,
      limits.perKey.windowMs,
    );
    if (!perKey.allow) return perKey;
    return consumeBucket(
      ctx,
      `${scope}_global`,
      'global',
      limits.global.max,
      limits.global.windowMs,
    );
  },
});

/**
 * Newsletter subscribers — store-first MVP.
 *
 * `subscribe` est idempotente :
 *  - email inexistant → insert avec status='active'
 *  - email avec status='active' → no-op (return alreadyActive: true)
 *  - email avec status='unsubscribed' → réactivation (patch status + reset
 *    unsubscribedAt + nouveau subscribedAt)
 *
 * Email normalisé en lowercase trim côté Zod, mais on re-trim ici par
 * defense-in-depth (les writes Convex ne passent pas forcément par notre
 * validator — un script seed direct, par ex.).
 */

export const subscribe = mutation({
  args: {
    email: v.string(),
    source: v.optional(v.string()),
    ipAddress: v.optional(v.string()),
  },
  handler: async (ctx, { email, source, ipAddress }) => {
    const normalized = email.trim().toLowerCase();
    if (!isStrictEmail(normalized)) throw new Error('INVALID_EMAIL');

    // Plafond global + par adresse (`ipAddress` vient de l'appelant : jamais
    // une clé de limite). Une réponse `rateLimited` plutôt qu'une exception :
    // l'exception annulerait l'incrément du compteur.
    const global = await consumeBucket(
      ctx,
      'newsletter_subscribe_global',
      'global',
      PUBLIC_SEND_LIMITS.newsletter.global.max,
      PUBLIC_SEND_LIMITS.newsletter.global.windowMs,
    );
    if (!global.allow) return { rateLimited: true as const, retryAfterMs: global.retryAfterMs };
    const perEmail = await consumeBucket(
      ctx,
      'newsletter_subscribe_email',
      normalized,
      PUBLIC_SEND_LIMITS.newsletter.perKey.max,
      PUBLIC_SEND_LIMITS.newsletter.perKey.windowMs,
    );
    if (!perEmail.allow) return { rateLimited: true as const, retryAfterMs: perEmail.retryAfterMs };

    const now = Date.now();
    const existing = await ctx.db
      .query('newsletterSubscribers')
      .withIndex('by_email', (q) => q.eq('email', normalized))
      .first();

    if (!existing) {
      const id = await ctx.db.insert('newsletterSubscribers', {
        email: normalized,
        status: 'active',
        source,
        subscribedAt: now,
        ipAddress,
      });
      return {
        rateLimited: false as const,
        id,
        alreadyActive: false as const,
        reactivated: false as const,
      };
    }

    if (existing.status === 'active') {
      return {
        rateLimited: false as const,
        id: existing._id,
        alreadyActive: true as const,
        reactivated: false as const,
      };
    }

    // status === 'unsubscribed' → réactivation
    await ctx.db.patch(existing._id, {
      status: 'active',
      subscribedAt: now,
      unsubscribedAt: undefined,
      source: source ?? existing.source,
      ipAddress: ipAddress ?? existing.ipAddress,
    });
    return {
      rateLimited: false as const,
      id: existing._id,
      alreadyActive: false as const,
      reactivated: true as const,
    };
  },
});

/**
 * Soft-unsubscribe : flip le status à 'unsubscribed' et store le timestamp.
 * Pas exposé publiquement pour le moment (pas de page /unsubscribe). Sera
 * appelé depuis le lien dans les emails de campagne quand on les enverra.
 */
export const unsubscribe = mutation({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    const normalized = email.trim().toLowerCase();
    const existing = await ctx.db
      .query('newsletterSubscribers')
      .withIndex('by_email', (q) => q.eq('email', normalized))
      .first();

    if (!existing) return { ok: true as const, found: false as const };
    if (existing.status === 'unsubscribed') return { ok: true as const, found: true as const };

    await ctx.db.patch(existing._id, {
      status: 'unsubscribed',
      unsubscribedAt: Date.now(),
    });
    return { ok: true as const, found: true as const };
  },
});

/**
 * Liste les abonnés actifs — pour usage admin futur (campagnes email).
 * Pour l'instant pas exposé via une page UI, mais la requête est là pour
 * le moment où on en aura besoin.
 */
export const listActive = internalQuery({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, { limit }) => {
    const subscribers = await ctx.db
      .query('newsletterSubscribers')
      .withIndex('by_status_subscribedAt', (q) => q.eq('status', 'active'))
      .order('desc')
      .take(limit ?? 500);

    return subscribers.map((s) => ({
      _id: s._id,
      email: s.email,
      source: s.source,
      subscribedAt: s.subscribedAt,
    }));
  },
});

export const countActive = internalQuery({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db
      .query('newsletterSubscribers')
      .withIndex('by_status_subscribedAt', (q) => q.eq('status', 'active'))
      .collect();
    return { total: all.length };
  },
});

/* -------------------------------------------------------------------------- */
/*  Campagnes — composées et envoyées depuis l'admin via SES.                  */
/*  L'envoi réel se fait dans l'action `emailActions:sendNewsletterCampaign`   */
/*  (runtime node) ; ici on fournit le contexte + on enregistre le résultat.  */
/* -------------------------------------------------------------------------- */

/** Contexte d'envoi : email de l'admin (pour les tests) + emails actifs. Interne. */
export const campaignContext = internalQuery({
  args: { adminId: v.id('users') },
  handler: async (ctx, { adminId }) => {
    const admin = await assertAdminDoc(ctx, adminId);
    const subscribers = await ctx.db
      .query('newsletterSubscribers')
      .withIndex('by_status_subscribedAt', (q) => q.eq('status', 'active'))
      .collect();
    return {
      adminEmail: (admin as { email?: string }).email ?? null,
      emails: subscribers.map((s) => s.email),
    };
  },
});

export const createCampaign = internalMutation({
  args: {
    adminId: v.id('users'),
    subject: v.string(),
    bodyText: v.string(),
    totalRecipients: v.number(),
  },
  handler: async (ctx, { adminId, subject, bodyText, totalRecipients }) => {
    await assertAdminDoc(ctx, adminId);
    const id = await ctx.db.insert('newsletterCampaigns', {
      subject,
      bodyText,
      status: 'sending',
      totalRecipients,
      sentCount: 0,
      failedCount: 0,
      createdBy: adminId,
      createdAt: Date.now(),
    });
    return id;
  },
});

export const finalizeCampaign = internalMutation({
  args: {
    campaignId: v.id('newsletterCampaigns'),
    sentCount: v.number(),
    failedCount: v.number(),
  },
  handler: async (ctx, { campaignId, sentCount, failedCount }) => {
    await ctx.db.patch(campaignId, {
      status: failedCount > 0 && sentCount === 0 ? 'failed' : 'sent',
      sentCount,
      failedCount,
      sentAt: Date.now(),
    });
    return { ok: true };
  },
});

/** Historique des campagnes pour l'admin (plus récentes d'abord). */
export const listCampaigns = query({
  args: { adminId: v.optional(v.id('users')) }, // ignoré : identité = ctx.auth
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const campaigns = await ctx.db
      .query('newsletterCampaigns')
      .withIndex('by_createdAt')
      .order('desc')
      .take(50);
    return campaigns.map((c) => ({
      _id: c._id,
      subject: c.subject,
      status: c.status,
      totalRecipients: c.totalRecipients,
      sentCount: c.sentCount,
      failedCount: c.failedCount,
      createdAt: c.createdAt,
      sentAt: c.sentAt,
    }));
  },
});
