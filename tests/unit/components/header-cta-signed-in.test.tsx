import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock('@/lib/analytics/posthog-client', () => ({ analytics: { ctaClicked: vi.fn() } }));

import { HeaderCta } from '@/components/landing/header-cta';
import { resetSignedInCache } from '@/lib/auth/use-signed-in';

const fetchMock = vi.fn();
beforeEach(() => {
  resetSignedInCache();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('HeaderCta hideWhenSignedIn (INT-021)', () => {
  it('shows « Se connecter » for an anonymous visitor', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ authenticated: false }) });
    render(<HeaderCta href="/sign-in" label="Se connecter" source="header" hideWhenSignedIn />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.getByText('Se connecter')).toBeInTheDocument();
  });

  it('hides it once the session is known to exist', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ authenticated: true }) });
    render(<HeaderCta href="/sign-in" label="Se connecter" source="header" hideWhenSignedIn />);
    await waitFor(() => expect(screen.queryByText('Se connecter')).not.toBeInTheDocument());
  });

  it('keeps the link on network failure', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    render(<HeaderCta href="/sign-in" label="Se connecter" source="header" hideWhenSignedIn />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.getByText('Se connecter')).toBeInTheDocument();
  });
});
