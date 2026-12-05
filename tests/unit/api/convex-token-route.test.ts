// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateConvexAuthKeyPair, verifyConvexJwt } from '@/lib/auth/convex-jwt-core';
import type { JsonWebKeySet } from '@/lib/auth/convex-jwt-core';

vi.mock('server-only', () => ({}));
const getActiveSessionMock = vi.fn();
vi.mock('@/lib/auth/session', () => ({ getActiveSession: () => getActiveSessionMock() }));

let jwks: JsonWebKeySet;
let privateKeyPem: string;

beforeAll(async () => {
  const pair = await generateConvexAuthKeyPair();
  jwks = pair.jwks;
  privateKeyPem = pair.privateKeyPem;
});

beforeEach(() => {
  getActiveSessionMock.mockReset();
  process.env.CONVEX_AUTH_PRIVATE_KEY = privateKeyPem;
});

const req = (headers: Record<string, string> = {}) =>
  new Request('http://localhost:3000/api/auth/convex-token', { headers });

describe('GET /api/auth/convex-token', () => {
  it('renvoie 401 sans session', async () => {
    getActiveSessionMock.mockResolvedValue(null);
    const { GET } = await import('@/app/api/auth/convex-token/route');
    const res = await GET(req());
    expect(res.status).toBe(401);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ error: 'UNAUTHENTICATED' });
  });

  it('renvoie un JWT valide dont sub = userId de la session', async () => {
    getActiveSessionMock.mockResolvedValue({ userId: 'user_42', issuedAt: Date.now() });
    const { GET } = await import('@/app/api/auth/convex-token/route');
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const { token } = (await res.json()) as { token: string };
    expect((await verifyConvexJwt(token, jwks))?.sub).toBe('user_42');
  });

  it('refuse un appel cross-origin (403) sans toucher à la session', async () => {
    const { GET } = await import('@/app/api/auth/convex-token/route');
    const res = await GET(req({ origin: 'https://evil.example', host: 'localhost:3000' }));
    expect(res.status).toBe(403);
    expect(getActiveSessionMock).not.toHaveBeenCalled();
  });

  it('renvoie 503 quand la clé de signature est absente', async () => {
    delete process.env.CONVEX_AUTH_PRIVATE_KEY;
    getActiveSessionMock.mockResolvedValue({ userId: 'user_42', issuedAt: Date.now() });
    const { GET } = await import('@/app/api/auth/convex-token/route');
    expect((await GET(req())).status).toBe(503);
  });
});
