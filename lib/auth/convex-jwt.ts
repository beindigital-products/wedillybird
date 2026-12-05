import 'server-only';
import { signConvexJwt } from './convex-jwt-core';

/**
 * Émission du JWT que Convex accepte comme identité (SEC-001).
 *
 * La clé privée vient de `CONVEX_AUTH_PRIVATE_KEY` (PEM PKCS#8, retours à la
 * ligne tolérés en `\n` littéraux). Elle ne quitte JAMAIS le serveur Next ; la
 * clé publique correspondante est déclarée côté Convex (`CONVEX_AUTH_JWKS`,
 * cf. `convex/auth.config.ts`).
 */

export function hasConvexAuthKey(): boolean {
  return Boolean(process.env.CONVEX_AUTH_PRIVATE_KEY?.trim());
}

/**
 * Signe un jeton court (10 min) pour `userId` (= `_id` du document `users`).
 * Jette si la clé n'est pas configurée : l'appelant décide du repli.
 */
export async function mintConvexJwt(userId: string): Promise<string> {
  const privateKeyPem = process.env.CONVEX_AUTH_PRIVATE_KEY?.trim();
  if (!privateKeyPem) throw new Error('CONVEX_AUTH_PRIVATE_KEY is not set');
  return signConvexJwt({ privateKeyPem, subject: userId });
}
