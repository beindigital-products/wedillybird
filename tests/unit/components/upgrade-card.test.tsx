import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const fetchMock = vi.fn();
const assignMock = vi.fn();

vi.mock('next-intl', () => ({
  useLocale: () => 'fr',
  useTranslations: () => (key: string, vars?: Record<string, unknown>) => {
    if (vars) {
      const parts = Object.entries(vars).map(([k, v]) => `${k}=${String(v)}`);
      return `${key}(${parts.join(',')})`;
    }
    return key;
  },
}));

import { UpgradeCard } from '@/components/payments/upgrade-card';

beforeEach(() => {
  fetchMock.mockReset();
  assignMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { assign: assignMock, href: 'http://test/', origin: 'http://test' },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('UpgradeCard', () => {
  it('shows essential + premium when current tier is free', () => {
    render(<UpgradeCard eventId="evt_1" currentTier={undefined} currency="EUR" />);
    expect(screen.getByTestId('upgrade-plan-essential')).toBeInTheDocument();
    expect(screen.getByTestId('upgrade-plan-premium')).toBeInTheDocument();
  });

  it('shows signature and premium upgrades when current tier is essential', () => {
    render(<UpgradeCard eventId="evt_1" currentTier="essential" currency="EUR" />);
    expect(screen.queryByTestId('upgrade-plan-essential')).not.toBeInTheDocument();
    expect(screen.getByTestId('upgrade-plan-signature')).toBeInTheDocument();
    expect(screen.getByTestId('upgrade-plan-premium')).toBeInTheDocument();
  });

  it('shows only premium upgrade when current tier is signature', () => {
    render(<UpgradeCard eventId="evt_1" currentTier="signature" currency="EUR" />);
    expect(screen.queryByTestId('upgrade-plan-signature')).not.toBeInTheDocument();
    expect(screen.getByTestId('upgrade-plan-premium')).toBeInTheDocument();
  });

  it('lays a single upgrade card out full width, without an empty column (VIS-018)', () => {
    const { rerender } = render(
      <UpgradeCard eventId="evt_1" currentTier="signature" currency="EUR" />,
    );
    const grid = screen.getByTestId('upgrade-plan-premium').parentElement!;
    expect(grid.className).not.toContain('sm:grid-cols-2');
    rerender(<UpgradeCard eventId="evt_1" currentTier="essential" currency="EUR" />);
    expect(screen.getByTestId('upgrade-plan-premium').parentElement!.className).toContain(
      'sm:grid-cols-2',
    );
    rerender(<UpgradeCard eventId="evt_1" currentTier={undefined} currency="EUR" />);
    expect(screen.getByTestId('upgrade-plan-essential').parentElement!.className).toContain(
      'sm:grid-cols-3',
    );
  });

  it('does not announce a gallery duration for Essential, which has no shared gallery', () => {
    render(<UpgradeCard eventId="evt_1" currentTier={undefined} currency="EUR" />);
    expect(screen.getByTestId('upgrade-plan-essential')).not.toHaveTextContent(
      'galleryRetention(days=0)',
    );
    expect(screen.getByTestId('upgrade-plan-premium')).toHaveTextContent(
      'galleryRetention(days=365)',
    );
  });

  it('shows premium-already message when current tier is premium', () => {
    render(<UpgradeCard eventId="evt_1" currentTier="premium" currency="EUR" />);
    expect(screen.queryByTestId('upgrade-card')).not.toBeInTheDocument();
    expect(screen.getByText(/alreadyPremium/)).toBeInTheDocument();
  });

  it('POSTs to /api/checkout and redirects on success', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ redirectUrl: '/api/checkout/mock?x=1' }),
    });
    const user = userEvent.setup();

    render(<UpgradeCard eventId="evt_1" currentTier={undefined} currency="EUR" />);
    await user.click(screen.getByTestId('upgrade-cta-essential'));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith('/api/checkout', expect.any(Object)),
    );
    const body = JSON.parse(fetchMock.mock.calls[0]![1].body);
    expect(body).toEqual({ eventId: 'evt_1', plan: 'essential', currency: 'EUR' });

    await waitFor(() => expect(assignMock).toHaveBeenCalledWith('/api/checkout/mock?x=1'));
  });

  it('renders an error when /api/checkout responds non-ok', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'FORBIDDEN' }),
    });
    const user = userEvent.setup();

    render(<UpgradeCard eventId="evt_1" currentTier={undefined} currency="EUR" />);
    await user.click(screen.getByTestId('upgrade-cta-premium'));

    expect(await screen.findByRole('alert')).toHaveTextContent(/forbidden/);
    expect(assignMock).not.toHaveBeenCalled();
  });

  it('FON-006 : une seule devise, celle du cookie géo (visiteur US = $59, jamais 49 €)', () => {
    document.cookie = 'wbb_ccy=USD';
    try {
      render(<UpgradeCard eventId="evt_1" currentTier={undefined} currency="EUR" />);
      const essential = screen.getByTestId('upgrade-plan-essential');
      expect(essential).toHaveTextContent(/59/);
      expect(essential).not.toHaveTextContent('€');
      expect(screen.getByTestId('upgrade-plan-premium')).toHaveTextContent(/169/);
    } finally {
      document.cookie = 'wbb_ccy=; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    }
  });

  it('FON-006 : le checkout reçoit la devise affichée', async () => {
    document.cookie = 'wbb_ccy=USD';
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ redirectUrl: '/x' }) });
    const user = userEvent.setup();
    try {
      render(<UpgradeCard eventId="evt_1" currentTier={undefined} currency="EUR" />);
      await user.click(screen.getByTestId('upgrade-cta-essential'));
      await waitFor(() => expect(fetchMock).toHaveBeenCalled());
      expect(JSON.parse(fetchMock.mock.calls[0]![1].body).currency).toBe('USD');
    } finally {
      document.cookie = 'wbb_ccy=; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    }
  });

  it('FON-009 : Signature → Prestige affiche la différence (60 €) et le total (149 €)', () => {
    render(<UpgradeCard eventId="evt_1" currentTier="signature" currency="EUR" />);
    const premium = screen.getByTestId('upgrade-plan-premium');
    expect(premium).toHaveTextContent(/60/);
    // note « déjà réglé / reste à payer / total »
    expect(screen.getByTestId('upgrade-remaining')).toHaveTextContent(/paid=89/);
    expect(screen.getByTestId('upgrade-remaining')).toHaveTextContent(/amount=60/);
    expect(screen.getByTestId('upgrade-remaining')).toHaveTextContent(/total=149/);
  });

  it('forfait neuf : aucune note de différence', () => {
    render(<UpgradeCard eventId="evt_1" currentTier={undefined} currency="EUR" />);
    expect(screen.queryByTestId('upgrade-remaining')).not.toBeInTheDocument();
  });

  it('un code d’erreur inconnu retombe sur un message générique (jamais une clé brute)', async () => {
    fetchMock.mockResolvedValue({ ok: false, json: async () => ({ error: 'SOMETHING_ODD' }) });
    const user = userEvent.setup();
    render(<UpgradeCard eventId="evt_1" currentTier={undefined} currency="EUR" />);
    await user.click(screen.getByTestId('upgrade-cta-premium'));
    expect(await screen.findByRole('alert')).toHaveTextContent('errors.unknown');
  });
});

describe('UpgradeCard — dépassement du plafond Essentiel (FON2-001)', () => {
  it('au-delà de 120 invités : alerte claire et CTA Essentiel désactivé, Signature et Prestige restent actifs', () => {
    render(<UpgradeCard eventId="evt_1" currentTier={undefined} currency="EUR" guestCount={250} />);
    expect(screen.getByTestId('essential-over-cap')).toHaveTextContent(
      'essentialOverCap(count=250,cap=120,excess=130)',
    );
    expect(screen.getByTestId('upgrade-cta-essential')).toBeDisabled();
    expect(screen.getByTestId('upgrade-cta-signature')).toBeEnabled();
    expect(screen.getByTestId('upgrade-cta-premium')).toBeEnabled();
  });

  it('à 120 invités ou moins : aucune alerte, CTA actif', () => {
    render(<UpgradeCard eventId="evt_1" currentTier={undefined} currency="EUR" guestCount={120} />);
    expect(screen.queryByTestId('essential-over-cap')).not.toBeInTheDocument();
    expect(screen.getByTestId('upgrade-cta-essential')).toBeEnabled();
  });

  it('erreur serveur GUEST_LIMIT_EXCEEDED : message traduit dédié', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'GUEST_LIMIT_EXCEEDED' }),
    });
    const user = userEvent.setup();
    render(<UpgradeCard eventId="evt_1" currentTier={undefined} currency="EUR" />);
    await user.click(screen.getByTestId('upgrade-cta-essential'));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('errors.guest_limit_exceeded'),
    );
  });
});
