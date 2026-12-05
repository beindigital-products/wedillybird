/**
 * Identité de l'appelant — SEULE source de vérité : `ctx.auth`.
 *
 * Contexte (SEC-001) : avant ce module, chaque fonction publique faisait
 * confiance à un `userId` / `requesterId` / `adminId` passé en ARGUMENT. L'URL
 * Convex étant publique, n'importe qui pouvait usurper n'importe qui. L'app
 * Next signe désormais un JWT RS256 court (`sub` = `_id` du document `users`,
 * cf. `convex/auth.config.ts`) ; Convex en vérifie la signature et expose
 * l'identité via `ctx.auth.getUserIdentity()`.
 *
 * Codes d'erreur stables (messages d'`Error`, comme le reste du back) :
 *   - `UNAUTHENTICATED`    : pas de jeton valide, ou compte supprimé ;
 *   - `ACCOUNT_SUSPENDED`  : compte suspendu (cf. `accountStatus.ts`) ;
 *   - `FORBIDDEN`          : authentifié mais pas le droit (ex. non-admin).
 */
import type { Auth, GenericDatabaseReader } from 'convex/server';
import type { DataModel, Doc, Id } from '../_generated/dataModel';
import { isSuspended } from './accountStatus';

/** Contexte minimal : une action n'a pas de `db`, une query/mutation oui. */
interface AuthCtx {
  auth: Auth;
}
interface AuthDbCtx extends AuthCtx {
  db: GenericDatabaseReader<DataModel>;
}

/**
 * `_id` de l'utilisateur authentifié, ou `null` pour un appel anonyme (pages
 * publiques : invité, vitrine). N'accède pas à la base.
 */
export async function optionalUserId(ctx: AuthCtx): Promise<Id<'users'> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity || !identity.subject) return null;
  return identity.subject as Id<'users'>;
}

/** `_id` de l'utilisateur authentifié ; jette `UNAUTHENTICATED` sinon. */
export async function requireUserId(ctx: AuthCtx): Promise<Id<'users'>> {
  const userId = await optionalUserId(ctx);
  if (!userId) throw new Error('UNAUTHENTICATED');
  return userId;
}

/**
 * Document de l'utilisateur authentifié. Rejette un compte supprimé
 * (`UNAUTHENTICATED`) ou suspendu (`ACCOUNT_SUSPENDED`) : un jeton encore valide
 * ne survit donc pas à une suspension.
 */
export async function requireUser(ctx: AuthDbCtx): Promise<Doc<'users'>> {
  const userId = await requireUserId(ctx);
  // `normalizeId` : un `sub` qui n'est pas un id `users` valide ne doit pas
  // faire jeter `db.get`, mais être traité comme non authentifié.
  const normalized = ctx.db.normalizeId('users', userId);
  const user = normalized ? await ctx.db.get(normalized) : null;
  if (!user) throw new Error('UNAUTHENTICATED');
  if (isSuspended(user)) throw new Error('ACCOUNT_SUSPENDED');
  return user;
}

/** Comme {@link requireUser}, et exige `role === 'admin'` (`FORBIDDEN` sinon). */
export async function requireAdmin(ctx: AuthDbCtx): Promise<Doc<'users'>> {
  const user = await requireUser(ctx);
  if (user.role !== 'admin') throw new Error('FORBIDDEN');
  return user;
}
