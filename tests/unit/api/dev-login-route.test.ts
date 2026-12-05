import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TEST_USERS } from '@/lib/dev/test-users';

/**
 * `/api/dev/login` : fermée en production, fonctionnelle en dev avec le
 * nouveau mécanisme (SEC-001 : `auth:userByPhone` n'est plus une query anonyme,
 * elle exige le secret partagé serveur).
 */

const queryMock = vi.fn();
const setSessionCookieMock = vi.fn();

vi.mock('@/lib/auth/convex-server', () => ({
  getConvexServerClient: () => ({ query: queryMock }),
  convexApi: { userByPhone: 'auth:userByPhone' },
}));
vi.mock('@/lib/auth/session', () => ({
  setSessionCookie: (payload: unknown) => setSessionCookieMock(payload),
}));

const originalNodeEnv = process.env.NODE_ENV;

function request(phone: string) {
  const body = new FormData();
  body.set('phone', phone);
  body.set('redirectTo', '/dashboard');
  return new Request('http://localhost/api/dev/login', { method: 'POST', body });
}

beforeEach(() => {
  queryMock.mockReset();
  setSessionCookieMock.mockReset();
});
afterEach(() => {
  vi.stubEnv('NODE_ENV', originalNodeEnv ?? 'test');
  vi.unstubAllEnvs();
});

describe('POST /api/dev/login', () => {
  it('répond 403 en production, sans toucher à Convex ni au cookie', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('CONVEX_WEBHOOK_SECRET', 'secret');
    const { POST } = await import('@/app/api/dev/login/route');
    const res = await POST(request(TEST_USERS[0]!.phone));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'DISABLED_IN_PRODUCTION' });
    expect(queryMock).not.toHaveBeenCalled();
    expect(setSessionCookieMock).not.toHaveBeenCalled();
  });

  it('en dev : interroge userByPhone avec le secret serveur, pose la session et redirige', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('CONVEX_WEBHOOK_SECRET', 'secret-dev');
    queryMock.mockResolvedValue({ _id: 'user_1', phone: TEST_USERS[0]!.phone });
    const { POST } = await import('@/app/api/dev/login/route');
    const res = await POST(request(TEST_USERS[0]!.phone));
    expect(queryMock).toHaveBeenCalledWith('auth:userByPhone', {
      phone: TEST_USERS[0]!.phone,
      secret: 'secret-dev',
    });
    expect(setSessionCookieMock).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user_1' }),
    );
    expect(res.status).toBe(303);
  });

  it('en dev sans secret serveur : erreur explicite, pas d’appel anonyme', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('CONVEX_WEBHOOK_SECRET', '');
    const { POST } = await import('@/app/api/dev/login/route');
    const res = await POST(request(TEST_USERS[0]!.phone));
    expect(res.status).toBe(500);
    expect(queryMock).not.toHaveBeenCalled();
  });
});
