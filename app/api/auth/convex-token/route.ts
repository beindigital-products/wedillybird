import { NextResponse } from 'next/server';
import { assertSameOrigin } from '@/lib/auth/csrf';
import { getActiveSession } from '@/lib/auth/session';
import { hasConvexAuthKey, mintConvexJwt } from '@/lib/auth/convex-jwt';

/**
 * GET /api/auth/convex-token
 *
 * Jeton Convex court (JWT RS256, 10 min) pour les composants CLIENT qui font
 * des `useQuery` (cf. `components/providers/convex-client-provider.tsx`,
 * `ConvexReactClient.setAuth`). Le cookie de session reste `httpOnly` : seul
 * ce jeton, borné dans le temps, atteint le navigateur.
 *
 *  - 401 sans session valide, ou compte suspendu/supprimé (`getActiveSession`) ;
 *  - 403 si l'appel est cross-origin (même garde que les autres routes cookie) ;
 *  - 503 si la clé de signature n'est pas configurée ;
 *  - `Cache-Control: no-store` : un jeton ne doit jamais être mis en cache.
 */
const NO_STORE = { 'Cache-Control': 'no-store' } as const;

export async function GET(request: Request) {
  const csrf = assertSameOrigin(request);
  if (csrf) return csrf;

  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json({ error: 'UNAUTHENTICATED' }, { status: 401, headers: NO_STORE });
  }
  if (!hasConvexAuthKey()) {
    return NextResponse.json({ error: 'AUTH_NOT_CONFIGURED' }, { status: 503, headers: NO_STORE });
  }

  const token = await mintConvexJwt(session.userId);
  return NextResponse.json({ token }, { headers: NO_STORE });
}
