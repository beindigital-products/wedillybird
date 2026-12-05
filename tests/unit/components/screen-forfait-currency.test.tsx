import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const fetchMock = vi.fn();
const assignMock = vi.fn();

vi.mock('next-intl', () => ({
  useLocale: () => 'fr',
  useTranslations: () => (key: string) => key,
}));

// The couple store imports server actions; the checkout path never calls them.
vi.mock('@/app/[locale]/(app)/mon-mariage/actions', () => ({}));

import { ForfaitScreen } from '@/components/mon-mariage/screen-forfait';
import { useMonMariage } from '@/stores/mon-mariage';
import { useCurrencyStore } from '@/stores/currency-store';

beforeEach(() => {
  fetchMock.mockReset();
  assignMock.mockReset();
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({ redirectUrl: 'https://checkout.test/session' }),
  });
  vi.stubGlobal('fetch', fetchMock);
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { assign: assignMock, href: 'http://test/', origin: 'http://test' },
  });
  useMonMariage.setState({
    event: { id: 'evt_1', currency: 'EUR' } as never,
    active: null,
  });
  useCurrencyStore.setState({ selected: 'USD' });
});

afterEach(() => {
  vi.unstubAllGlobals();
  useCurrencyStore.setState({ selected: null });
});

describe('ForfaitScreen checkout currency', () => {
  it('charges in the currency it displays when the visitor picked one in the footer', async () => {
    render(<ForfaitScreen view="choix" />);
    expect(screen.getAllByText(/\$/).length).toBeGreaterThan(0);

    const buttons = screen.getAllByRole('button', { name: /choosePlan/ });
    await userEvent.click(buttons[0]!);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [, init] = fetchMock.mock.calls[0]!;
    const body = JSON.parse((init as RequestInit).body as string) as { currency?: string };
    expect(body.currency).toBe('USD');
  });
});
