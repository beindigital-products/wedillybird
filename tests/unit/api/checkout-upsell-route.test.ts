import { afterEach, describe, expect, it, vi } from 'vitest';

/** L'upsell HD prolonge une galerie : réservé au Premium (FON-011 / INT-017). */
const queryMock = vi.fn();
const createUpsellMock = vi.fn();

vi.mock('@/lib/auth/session', () => ({ getActiveSession: async () => ({ userId: 'user_1' }) }));
vi.mock('@/lib/auth/csrf', () => ({ assertSameOrigin: () => null }));
vi.mock('@/lib/auth/convex-server', () => ({
  getAuthedConvexClient: () => ({
    query: queryMock,
    mutation: vi.fn().mockResolvedValue({ appliedMinor: 0 }),
  }),
  convexApi: {
    getEventById: 'events:getById',
    reserveCreditForCheckout: 'x',
    releaseCreditReservation: 'y',
  },
}));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock('@/lib/payments/drivers/stripe', () => ({
  createPostEventUpsellCheckout: (...a: unknown[]) => createUpsellMock(...a),
  createOneTimeAmountCoupon: vi.fn(),
}));
vi.mock('@/lib/analytics/posthog-server', () => ({
  captureServer: vi.fn(),
  EVENTS: { checkoutStarted: 'checkout_started' },
}));

afterEach(() => {
  queryMock.mockReset();
  createUpsellMock.mockReset();
});

function post(country = 'FR') {
  return import('@/app/api/checkout/upsell/route').then(({ POST }) =>
    POST(
      new Request('http://localhost/api/checkout/upsell', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-vercel-ip-country': country },
        body: JSON.stringify({ eventId: 'evt_1' }),
      }),
    ),
  );
}

describe('POST /api/checkout/upsell', () => {
  it('refuse (409) un event Essentiel : pas de galerie à prolonger', async () => {
    queryMock.mockResolvedValue({ ownerId: 'user_1', planTier: 'essential' });
    const res = await post();
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'PREMIUM_REQUIRED' });
    expect(createUpsellMock).not.toHaveBeenCalled();
  });

  it('accepte un event Prestige, devise du pays (US : $35)', async () => {
    queryMock.mockResolvedValue({ ownerId: 'user_1', planTier: 'premium' });
    createUpsellMock.mockResolvedValue({ redirectUrl: 'https://checkout.stripe.com/c/x' });
    const res = await post('US');
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ currency: 'USD', amountMinor: 3500 });
  });
});
