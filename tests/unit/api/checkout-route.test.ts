import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * /api/checkout — FON-006 (devise du pays), FON-009 (différence Essentiel →
 * Premium), FON-017 (propriété vérifiée AVANT d'ouvrir une session de
 * paiement), FON-002 (jamais de forfait ≤ actuel), SEC-002 (secret serveur).
 */
const queryMock = vi.fn();
const mutationMock = vi.fn();
const createCheckoutMock = vi.fn();
const cookieGet = vi.fn();

vi.mock('@/lib/auth/session', () => ({
  getActiveSession: async () => ({ userId: 'user_1' }),
}));
vi.mock('@/lib/auth/csrf', () => ({ assertSameOrigin: () => null }));
vi.mock('@/lib/auth/convex-server', () => ({
  getAuthedConvexClient: () => ({ query: queryMock, mutation: mutationMock }),
  convexApi: {
    getEventById: 'events:getById',
    getAffiliateByCode: 'affiliate:getByCode',
    recordPaymentIntent: 'payments:recordIntent',
    reserveCreditForCheckout: 'affiliate:reserve',
    releaseCreditReservation: 'affiliate:release',
  },
}));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: cookieGet }),
}));
vi.mock('@/lib/payments', () => ({
  getPaymentDriver: () => ({ name: 'stripe', createCheckout: createCheckoutMock }),
}));
vi.mock('@/lib/payments/drivers/stripe', () => ({ createOneTimeAmountCoupon: vi.fn() }));
vi.mock('@/lib/analytics/posthog-server', () => ({
  captureServer: vi.fn(),
  EVENTS: { checkoutStarted: 'checkout_started' },
}));

function post(body: unknown, country?: string) {
  return import('@/app/api/checkout/route').then(({ POST }) =>
    POST(
      new Request('http://localhost/api/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(country ? { 'x-vercel-ip-country': country } : {}),
        },
        body: JSON.stringify(body),
      }),
    ),
  );
}

beforeEach(() => {
  vi.stubEnv('CONVEX_WEBHOOK_SECRET', 'whsec_test');
  cookieGet.mockReturnValue(undefined);
  createCheckoutMock.mockResolvedValue({
    providerSessionId: 'cs_1',
    redirectUrl: 'https://checkout.stripe.com/c/pay/cs_1',
  });
  mutationMock.mockResolvedValue({ id: 'pay_1' });
  queryMock.mockImplementation(async (name: string) => {
    if (name === 'events:getById') return { _id: 'evt_1', ownerId: 'user_1', planTier: undefined };
    return null;
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  queryMock.mockReset();
  mutationMock.mockReset();
  createCheckoutMock.mockReset();
  cookieGet.mockReset();
});

describe('POST /api/checkout', () => {
  it('visiteur US : $59 en USD (pas 49 €) et un seul montant envoyé', async () => {
    const res = await post({ eventId: 'evt_1', plan: 'essential' }, 'US');
    expect(res.status).toBe(200);
    expect(createCheckoutMock).toHaveBeenCalledWith(
      expect.objectContaining({ currency: 'USD', amountMinor: 5900 }),
    );
    expect(await res.json()).toMatchObject({ currency: 'USD', amountMinor: 5900 });
  });

  it('visiteur FR : 49 € en EUR', async () => {
    const res = await post({ eventId: 'evt_1', plan: 'essential' }, 'FR');
    expect(await res.json()).toMatchObject({ currency: 'EUR', amountMinor: 4900 });
  });

  it('le cookie wbb_ccy fait foi quand l’en-tête pays est absent', async () => {
    cookieGet.mockReturnValue({ value: 'USD' });
    const res = await post({ eventId: 'evt_1', plan: 'premium' });
    expect(await res.json()).toMatchObject({ currency: 'USD', amountMinor: 16900 });
  });

  it('FON-009 : Essentiel → Prestige coûte la différence (100 €)', async () => {
    queryMock.mockResolvedValue({ _id: 'evt_1', ownerId: 'user_1', planTier: 'essential' });
    const res = await post({ eventId: 'evt_1', plan: 'premium' }, 'FR');
    expect(res.status).toBe(200);
    expect(createCheckoutMock).toHaveBeenCalledWith(
      expect.objectContaining({ amountMinor: 10000, upgradeFrom: 'essential' }),
    );
    expect(mutationMock).toHaveBeenCalledWith(
      'payments:recordIntent',
      expect.objectContaining({ amountMinor: 10000, plan: 'premium', webhookSecret: 'whsec_test' }),
    );
  });

  it('FON-009 : Essentiel → Prestige en dollars = $110', async () => {
    queryMock.mockResolvedValue({ _id: 'evt_1', ownerId: 'user_1', planTier: 'essential' });
    const res = await post({ eventId: 'evt_1', plan: 'premium' }, 'US');
    expect(await res.json()).toMatchObject({ currency: 'USD', amountMinor: 11000 });
  });

  it('FON-002 : refuse (409) un forfait ≤ forfait actuel, sans ouvrir de session', async () => {
    queryMock.mockResolvedValue({ _id: 'evt_1', ownerId: 'user_1', planTier: 'premium' });
    const res = await post({ eventId: 'evt_1', plan: 'essential' }, 'FR');
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'PLAN_NOT_AN_UPGRADE' });
    expect(createCheckoutMock).not.toHaveBeenCalled();
  });

  it('FON2-001 : Essentiel refusé (409) au-delà de 120 invités, sans ouvrir de session', async () => {
    queryMock.mockResolvedValue({
      _id: 'evt_1',
      ownerId: 'user_1',
      planTier: undefined,
      pendingPlanTier: 'premium',
      guestCount: 250,
    });
    const res = await post({ eventId: 'evt_1', plan: 'essential' }, 'FR');
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      error: 'GUEST_LIMIT_EXCEEDED',
      guestCount: 250,
      cap: 120,
    });
    expect(createCheckoutMock).not.toHaveBeenCalled();
    expect(mutationMock).not.toHaveBeenCalled();
  });

  it('FON2-001 : Essentiel accepté à exactement 100 invités ; Premium accepté à 250', async () => {
    queryMock.mockResolvedValue({
      _id: 'evt_1',
      ownerId: 'user_1',
      planTier: undefined,
      guestCount: 100,
    });
    expect((await post({ eventId: 'evt_1', plan: 'essential' }, 'FR')).status).toBe(200);
    queryMock.mockResolvedValue({
      _id: 'evt_1',
      ownerId: 'user_1',
      planTier: undefined,
      guestCount: 250,
    });
    expect((await post({ eventId: 'evt_1', plan: 'premium' }, 'FR')).status).toBe(200);
  });

  it('FON2-001 : GUEST_LIMIT_EXCEEDED levé par recordIntent → 409', async () => {
    mutationMock.mockRejectedValue(new Error('Uncaught Error: GUEST_LIMIT_EXCEEDED'));
    const res = await post({ eventId: 'evt_1', plan: 'essential' }, 'FR');
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: 'GUEST_LIMIT_EXCEEDED' });
  });

  it('FON-017 : event inexistant ou étranger → 404, aucune session ouverte', async () => {
    queryMock.mockResolvedValue(null);
    const res = await post({ eventId: 'zzz', plan: 'essential' }, 'FR');
    expect(res.status).toBe(404);
    expect(createCheckoutMock).not.toHaveBeenCalled();
  });

  it('FON-017 : un collaborateur non propriétaire → 403, aucune session ouverte', async () => {
    queryMock.mockResolvedValue({ _id: 'evt_1', ownerId: 'someone_else' });
    const res = await post({ eventId: 'evt_1', plan: 'essential' }, 'FR');
    expect(res.status).toBe(403);
    expect(createCheckoutMock).not.toHaveBeenCalled();
  });

  it('sans secret serveur configuré : 500, aucune session ouverte', async () => {
    vi.stubEnv('CONVEX_WEBHOOK_SECRET', '');
    const res = await post({ eventId: 'evt_1', plan: 'essential' }, 'FR');
    expect(res.status).toBe(500);
    expect(createCheckoutMock).not.toHaveBeenCalled();
  });
});
