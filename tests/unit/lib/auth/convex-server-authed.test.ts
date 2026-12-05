// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateConvexAuthKeyPair, verifyConvexJwt } from '@/lib/auth/convex-jwt-core';
import type { JsonWebKeySet } from '@/lib/auth/convex-jwt-core';

vi.mock('server-only', () => ({}));

const getSessionMock = vi.fn();
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSessionMock() }));

/** Remplace le client HTTP : chaque instance garde SON jeton et trace ses appels. */
interface FakeClient {
  token: string | null;
  setAuth(t: string): void;
  query(ref: string, args: unknown): Promise<{ token: string | null; ref: string }>;
  mutation(ref: string, args: unknown): Promise<{ token: string | null; ref: string }>;
  action(ref: string, args: unknown): Promise<{ token: string | null; ref: string }>;
}
const instances: FakeClient[] = [];
vi.mock('convex/browser', () => ({
  ConvexHttpClient: class implements FakeClient {
    token: string | null = null;
    constructor() {
      instances.push(this);
    }
    setAuth(t: string) {
      this.token = t;
    }
    async query(ref: string) {
      return { token: this.token, ref };
    }
    async mutation(ref: string) {
      return { token: this.token, ref };
    }
    async action(ref: string) {
      return { token: this.token, ref };
    }
  },
}));

let jwks: JsonWebKeySet;

beforeAll(async () => {
  const pair = await generateConvexAuthKeyPair();
  jwks = pair.jwks;
  process.env.CONVEX_AUTH_PRIVATE_KEY = pair.privateKeyPem;
  process.env.NEXT_PUBLIC_CONVEX_URL = 'http://127.0.0.1:3210';
});

beforeEach(() => {
  instances.length = 0;
  getSessionMock.mockReset();
});

async function load() {
  return import('@/lib/auth/convex-server');
}

describe('getAuthedConvexClient', () => {
  it('authentifie chaque appel avec un JWT dont sub = userId de la session', async () => {
    getSessionMock.mockResolvedValue({ userId: 'user_A', issuedAt: Date.now() });
    const { getAuthedConvexClient } = await load();
    const res = (await getAuthedConvexClient().query('x:y' as never, {} as never)) as {
      token: string;
    };
    const claims = await verifyConvexJwt(res.token, jwks);
    expect(claims?.sub).toBe('user_A');
  });

  it('isole les requêtes : deux utilisateurs successifs ne partagent ni client ni jeton', async () => {
    const { getAuthedConvexClient } = await load();
    const convex = getAuthedConvexClient(); // même façade réutilisée à tort

    getSessionMock.mockResolvedValueOnce({ userId: 'user_A', issuedAt: Date.now() });
    const a = (await convex.query('x:y' as never, {} as never)) as { token: string };
    getSessionMock.mockResolvedValueOnce({ userId: 'user_B', issuedAt: Date.now() });
    const b = (await convex.mutation('x:y' as never, {} as never)) as { token: string };

    expect((await verifyConvexJwt(a.token, jwks))?.sub).toBe('user_A');
    expect((await verifyConvexJwt(b.token, jwks))?.sub).toBe('user_B');
    expect(instances).toHaveLength(2);
    expect(instances[0]).not.toBe(instances[1]);
  });

  it('sans session : appel anonyme (aucun jeton)', async () => {
    getSessionMock.mockResolvedValue(null);
    const { getAuthedConvexClient } = await load();
    const res = (await getAuthedConvexClient().action('x:y' as never, {} as never)) as {
      token: string | null;
    };
    expect(res.token).toBeNull();
  });

  it('hors requête (cookies() jette) : appel anonyme', async () => {
    getSessionMock.mockRejectedValue(new Error('cookies outside request scope'));
    const { getAuthedConvexClient } = await load();
    const res = (await getAuthedConvexClient().query('x:y' as never, {} as never)) as {
      token: string | null;
    };
    expect(res.token).toBeNull();
  });

  it('getConvexServerClient reste un client anonyme partagé, jamais authentifié', async () => {
    getSessionMock.mockResolvedValue({ userId: 'user_A', issuedAt: Date.now() });
    const { getConvexServerClient, getAuthedConvexClient } = await load();
    await getAuthedConvexClient().query('x:y' as never, {} as never);
    const shared = getConvexServerClient() as unknown as FakeClient;
    expect(shared.token).toBeNull();
    expect(getConvexServerClient()).toBe(getConvexServerClient());
  });

  it('getConvexClientForSession authentifie avec la session fournie sans lire le cookie', async () => {
    const { getConvexClientForSession } = await load();
    const res = (await getConvexClientForSession({ userId: 'user_Z' }).query(
      'x:y' as never,
      {} as never,
    )) as { token: string };
    expect((await verifyConvexJwt(res.token, jwks))?.sub).toBe('user_Z');
    expect(getSessionMock).not.toHaveBeenCalled();
  });
});
