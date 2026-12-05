import { NextResponse } from 'next/server';
import { assertSameOrigin } from '@/lib/auth/csrf';
import { getActiveSession } from '@/lib/auth/session';

/**
 * GET /api/auth/session-state
 *
 * Réponse minimale `{ authenticated: boolean }` pour les en-têtes publics, qui
 * restent statiques : le cookie de session est `httpOnly`, donc seul le serveur
 * sait s'il existe. Aucune donnée personnelle n'est renvoyée (ni identifiant,
 * ni nom, ni rôle) et rien n'est posé dans un cookie lisible par JavaScript.
 * `no-store` : l'état ne doit jamais être servi depuis un cache partagé.
 */
export async function GET(request: Request) {
  const csrf = assertSameOrigin(request);
  if (csrf) return csrf;
  const session = await getActiveSession();
  return NextResponse.json(
    { authenticated: session !== null },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
