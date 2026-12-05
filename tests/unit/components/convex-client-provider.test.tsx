import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';

const setAuth = vi.fn();
vi.mock('convex/react', () => ({
  ConvexReactClient: class {
    setAuth = setAuth;
  },
  ConvexProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('next/navigation', () => ({ usePathname: () => '/fr' }));

import {
  ConvexClientProvider,
  fetchConvexToken,
} from '@/components/providers/convex-client-provider';

afterEach(() => {
  vi.unstubAllGlobals();
  setAuth.mockClear();
});

describe('ConvexClientProvider', () => {
  it('arme setAuth avec fetchConvexToken', () => {
    render(
      <ConvexClientProvider convexUrl="http://127.0.0.1:3210">
        <span>x</span>
      </ConvexClientProvider>,
    );
    expect(setAuth).toHaveBeenCalledWith(fetchConvexToken);
  });

  it('ne fait rien sans URL Convex', () => {
    render(
      <ConvexClientProvider convexUrl={undefined}>
        <span>x</span>
      </ConvexClientProvider>,
    );
    expect(setAuth).not.toHaveBeenCalled();
  });
});

describe('fetchConvexToken', () => {
  it('renvoie le jeton de la route Next', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ token: 'jwt' }) });
    vi.stubGlobal('fetch', fetchMock);
    expect(await fetchConvexToken()).toBe('jwt');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/convex-token',
      expect.objectContaining({ credentials: 'same-origin', cache: 'no-store' }),
    );
  });

  it('renvoie null sur 401 ou erreur réseau', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }));
    expect(await fetchConvexToken()).toBeNull();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(await fetchConvexToken()).toBeNull();
  });
});
