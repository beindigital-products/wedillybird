/**
 * Preuve de concept de la migration SEC-001 : une query et une mutation qui
 * n'utilisent QUE `ctx.auth`. Sert de cible aux tests des helpers
 * (`tests/integration/identity.test.ts`) ; ne contient aucune logique métier.
 */
import { mutation, query } from './_generated/server';
import { optionalUserId, requireAdmin, requireUser, requireUserId } from './lib/identity';

export const whoAmI = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    return { userId: user._id, role: user.role };
  },
});

export const maybeWho = query({
  args: {},
  handler: async (ctx) => optionalUserId(ctx),
});

export const idOnly = query({
  args: {},
  handler: async (ctx) => requireUserId(ctx),
});

export const adminPing = mutation({
  args: {},
  handler: async (ctx) => {
    const admin = await requireAdmin(ctx);
    return { ok: true as const, adminId: admin._id };
  },
});
