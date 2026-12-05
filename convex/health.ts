import { v } from 'convex/values';
import { mutation } from './_generated/server';
import { decideRateLimit } from './lib/rateLimit';

/**
 * Health-check indépendant du money-path (T2-1, plan de lancement).
 *
 * Le webhook (`app/api/webhooks/[provider]/route.ts`) et le filet de la page
 * success (`upgrade/success/page.tsx`) partagent le même client Convex +
 * `CONVEX_WEBHOOK_SECRET` : une dérive de config casse les deux identiquement,
 * en silence, jusqu'au premier paiement perdu. Ce pont fait faire l'aller-retour
 * au secret pour prouver la dérive AVANT qu'un vrai paiement ne la découvre.
 *
 * SEC-011 : l'ancienne `query` publique `verifyWebhookSecret` était un oracle
 * illimité du secret (comparaison non constante, réponse MISMATCH/OK, aucun
 * plafond). Elle est remplacée par une mutation qui :
 *  - compare en temps constant ;
 *  - plafonne les ÉCHECS à `PROBE_MAX_FAILURES` par fenêtre, tous appelants
 *    confondus : un attaquant n'obtient que quelques essais par minute sur un
 *    secret de 256 bits, et passé le plafond même le bon secret est refusé
 *    (`RATE_LIMITED`) ;
 *  - ne renvoie jamais la valeur ni un indice (booléen + raison).
 * C'est une mutation (et non une query) pour que le compteur d'échecs soit
 * écrit même quand la réponse est un refus.
 */
export const PROBE_SCOPE = 'health_probe_failures';
export const PROBE_MAX_FAILURES = 10;
export const PROBE_WINDOW_MS = 60_000;

function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  const len = Math.max(x.length, y.length);
  for (let i = 0; i < len; i += 1) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export const probeWebhookBridge = mutation({
  args: { secret: v.string() },
  handler: async (ctx, { secret }) => {
    const now = Date.now();
    const bucket = await ctx.db
      .query('rateLimitBuckets')
      .withIndex('by_scope_key', (q) => q.eq('scope', PROBE_SCOPE).eq('key', 'global'))
      .first();
    // Plafond atteint : on refuse avant toute comparaison.
    const state = bucket ? { count: bucket.count, windowStartedAt: bucket.windowStartedAt } : null;
    const windowOpen = state !== null && now - state.windowStartedAt < PROBE_WINDOW_MS;
    if (windowOpen && state.count >= PROBE_MAX_FAILURES) {
      return { ok: false as const, reason: 'RATE_LIMITED' as const };
    }

    const expected = process.env.CONVEX_WEBHOOK_SECRET;
    if (!expected) return { ok: false as const, reason: 'NOT_CONFIGURED' as const };
    if (safeEqual(secret, expected)) return { ok: true as const };

    const decision = decideRateLimit(state, now, PROBE_MAX_FAILURES + 1, PROBE_WINDOW_MS);
    if (decision.allow) {
      if (bucket) {
        await ctx.db.patch(bucket._id, {
          count: decision.nextState.count,
          windowStartedAt: decision.nextState.windowStartedAt,
          updatedAt: now,
        });
      } else {
        await ctx.db.insert('rateLimitBuckets', {
          scope: PROBE_SCOPE,
          key: 'global',
          count: decision.nextState.count,
          windowStartedAt: decision.nextState.windowStartedAt,
          updatedAt: now,
        });
      }
    }
    return { ok: false as const, reason: 'MISMATCH' as const };
  },
});
