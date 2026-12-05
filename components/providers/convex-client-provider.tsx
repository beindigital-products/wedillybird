'use client';

import { ReactNode, useEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { ConvexProvider, ConvexReactClient } from 'convex/react';

let cached: ConvexReactClient | null = null;

function getClient(url: string): ConvexReactClient {
  if (cached) return cached;
  cached = new ConvexReactClient(url);
  return cached;
}

/**
 * Jeton Convex du visiteur connecté, obtenu auprès de Next (le cookie de
 * session est `httpOnly` : le navigateur ne peut pas le lire). `null` = anonyme
 * (401), ce qui laisse les `useQuery` publics fonctionner. Un échec réseau
 * donne aussi `null` : mieux vaut un appel anonyme refusé qu'un composant bloqué.
 */
export async function fetchConvexToken(): Promise<string | null> {
  try {
    const res = await fetch('/api/auth/convex-token', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { token?: unknown };
    return typeof body.token === 'string' ? body.token : null;
  } catch {
    return null;
  }
}

export function ConvexClientProvider({
  children,
  convexUrl,
}: {
  children: ReactNode;
  convexUrl: string | undefined;
}) {
  const client = useMemo(() => (convexUrl ? getClient(convexUrl) : null), [convexUrl]);
  const pathname = usePathname();

  // `setAuth` rappelle `fetchConvexToken` dès que Convex a besoin d'un jeton
  // (expiration, rejet serveur). On le ré-arme aussi à chaque changement de
  // route : une connexion ou une déconnexion se fait sans rechargement complet,
  // et le client mis en cache garderait sinon l'identité d'avant.
  useEffect(() => {
    client?.setAuth(fetchConvexToken);
  }, [client, pathname]);

  if (!client) {
    return <>{children}</>;
  }

  return <ConvexProvider client={client}>{children}</ConvexProvider>;
}
