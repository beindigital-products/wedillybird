// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const getActiveSessionMock = vi.fn();
vi.mock('@/lib/auth/session', () => ({ getActiveSession: () => getActiveSessionMock() }));

const req = (headers: Record<string, string> = {}) =>
  new Request('http://localhost:3000/api/auth/session-state', { headers });

beforeEach(() => getActiveSessionMock.mockReset());

describe('GET /api/auth/session-state', () => {
  it('renvoie authenticated=false sans session, en no-store', async () => {
    getActiveSessionMock.mockResolvedValue(null);
    const { GET } = await import('@/app/api/auth/session-state/route');
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ authenticated: false });
  });

  it("renvoie authenticated=true sans exposer l'identifiant", async () => {
    getActiveSessionMock.mockResolvedValue({ userId: 'user_42', issuedAt: Date.now() });
    const { GET } = await import('@/app/api/auth/session-state/route');
    const res = await GET(req());
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({ authenticated: true });
    expect(text).not.toContain('user_42');
  });

  it('refuse un appel cross-origin (403)', async () => {
    const { GET } = await import('@/app/api/auth/session-state/route');
    const res = await GET(req({ origin: 'https://evil.example', host: 'localhost:3000' }));
    expect(res.status).toBe(403);
    expect(getActiveSessionMock).not.toHaveBeenCalled();
  });
});
