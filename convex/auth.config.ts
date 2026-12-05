import type { AuthConfig } from 'convex/server';
import {
  CONVEX_AUTH_ALGORITHM,
  CONVEX_AUTH_AUDIENCE,
  CONVEX_AUTH_ISSUER,
} from './lib/authConstants';

/**
 * Fournisseur d'identité : JWT RS256 émis par l'app Next (`lib/auth/convex-jwt.ts`)
 * à partir de la session cookie. `sub` = `_id` du document `users`.
 *
 * JWKS embarqué en `data:` URI, construit à partir de la variable d'environnement
 * Convex `CONVEX_AUTH_JWKS` (JSON `{"keys":[…clé publique…]}`) au moment du push :
 * Convex n'a jamais besoin de joindre l'app Next, et le même mécanisme sert au
 * cloud, à `convex dev` et aux tests. Variable absente → JWKS vide : AUCUN jeton
 * n'est accepté (échec fermé, tout appel reste anonyme).
 *
 *   pnpx convex env set CONVEX_AUTH_JWKS "$(cat jwks.json)"
 *
 * Rotation de clé : poser le nouveau JWKS (ancienne + nouvelle clé le temps de
 * la transition), pousser, puis changer `CONVEX_AUTH_PRIVATE_KEY` côté Next.
 */
const jwks = process.env.CONVEX_AUTH_JWKS?.trim() || '{"keys":[]}';

const authConfig = {
  providers: [
    {
      type: 'customJwt',
      applicationID: CONVEX_AUTH_AUDIENCE,
      issuer: CONVEX_AUTH_ISSUER,
      jwks: `data:text/plain;charset=utf-8;base64,${btoa(jwks)}`,
      algorithm: CONVEX_AUTH_ALGORITHM,
    },
  ],
} satisfies AuthConfig;

export default authConfig;
