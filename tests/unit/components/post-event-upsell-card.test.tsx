import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const fetchMock = vi.fn();

vi.mock('next-intl', () => ({
  useLocale: () => 'fr',
  useTranslations: () => (key: string) => key,
}));
vi.mock('@/components/payments/photo-book-order-dialog', () => ({
  PhotoBookOrderDialog: () => null,
}));

import { PostEventUpsellCard } from '@/components/payments/post-event-upsell-card';

beforeEach(() => vi.stubGlobal('fetch', fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe('PostEventUpsellCard — erreurs lisibles (INT-009)', () => {
  it('affiche un message traduit pour un code connu', async () => {
    fetchMock.mockResolvedValue({ ok: false, json: async () => ({ error: 'PREMIUM_REQUIRED' }) });
    render(<PostEventUpsellCard eventId="e" currency="EUR" purchased={false} />);
    await userEvent.setup().click(screen.getByTestId('upsell-cta'));
    expect(await screen.findByRole('alert')).toHaveTextContent('errors.premium_required');
  });

  it('un code inconnu retombe sur « unknown », jamais une clé brute', async () => {
    fetchMock.mockResolvedValue({ ok: false, json: async () => ({ error: 'WHATEVER_NEW' }) });
    render(<PostEventUpsellCard eventId="e" currency="EUR" purchased={false} />);
    await userEvent.setup().click(screen.getByTestId('upsell-cta'));
    expect(await screen.findByRole('alert')).toHaveTextContent('errors.unknown');
  });

  it('la devise suit le pays (cookie wbb_ccy) : $35 pour un visiteur US', () => {
    document.cookie = 'wbb_ccy=USD';
    try {
      render(<PostEventUpsellCard eventId="e" currency="EUR" purchased={false} />);
      expect(screen.getByTestId('upsell-card')).toHaveTextContent(/35/);
      expect(screen.getByTestId('upsell-card')).not.toHaveTextContent('€');
    } finally {
      document.cookie = 'wbb_ccy=; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    }
  });
});
