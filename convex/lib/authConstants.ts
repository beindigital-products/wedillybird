/**
 * Constantes partagées entre `convex/auth.config.ts` (qui déclare quels JWT
 * Convex accepte) et `lib/auth/convex-jwt*.ts` (qui les émet côté Next).
 * Les deux côtés DOIVENT lire les mêmes valeurs : `iss` et `aud` du jeton
 * sont comparés à l'identique par Convex.
 *
 * Fichier sans import : il est chargé par le bundle Convex, par Next et par
 * le backend de test en mémoire.
 */

/** `iss` du jeton. Pas d'URL à joindre : le JWKS est embarqué (data: URI). */
export const CONVEX_AUTH_ISSUER = 'https://wedillybird.com/convex-auth';

/** `aud` du jeton (= `applicationID` du provider). */
export const CONVEX_AUTH_AUDIENCE = 'wedillybird-convex';

export const CONVEX_AUTH_ALGORITHM = 'RS256';

/** Durée de vie d'un jeton émis par Next (secondes). */
export const CONVEX_JWT_TTL_SECONDS = 10 * 60;
