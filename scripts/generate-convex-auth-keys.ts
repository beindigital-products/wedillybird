/**
 * Génère la paire de clés RS256 de l'authentification Convex (SEC-001).
 *
 *   pnpm tsx scripts/generate-convex-auth-keys.ts <dossier-de-sortie>
 *
 * Écrit `<dossier>/convex-auth-private.pem` (droits 600) et
 * `<dossier>/convex-auth-jwks.json`. N'AFFICHE JAMAIS la clé privée.
 *
 *   Next (Vercel)  : CONVEX_AUTH_PRIVATE_KEY = contenu du .pem (secret, sensible)
 *   Convex         : pnpx convex env set CONVEX_AUTH_JWKS "$(cat convex-auth-jwks.json)"
 *                    (--prod pour la production), puis pousser auth.config.ts
 *
 * Une clé de production ne doit JAMAIS être réutilisée en dev/test ni commitée.
 */
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { generateConvexAuthKeyPair } from '../lib/auth/convex-jwt-core';

async function main(): Promise<void> {
  const outDir = process.argv[2];
  if (!outDir) {
    console.error('Usage : tsx scripts/generate-convex-auth-keys.ts <dossier-de-sortie>');
    process.exit(1);
  }

  const { privateKeyPem, jwks } = await generateConvexAuthKeyPair();
  mkdirSync(outDir, { recursive: true });
  const privatePath = path.join(outDir, 'convex-auth-private.pem');
  writeFileSync(privatePath, privateKeyPem, { mode: 0o600 });
  chmodSync(privatePath, 0o600);
  writeFileSync(path.join(outDir, 'convex-auth-jwks.json'), JSON.stringify(jwks));
  console.log(`Clés écrites dans ${outDir} (clé privée : ${privatePath}, droits 600).`);
}

void main();
