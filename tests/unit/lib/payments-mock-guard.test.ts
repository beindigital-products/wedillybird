import { afterEach, describe, expect, it, vi } from 'vitest';
import { isMockPaymentAllowed } from '@/lib/payments/mock-guard';
import { getPaymentDriver } from '@/lib/payments';
import { mockDriver } from '@/lib/payments/drivers/mock';
import { routePayment } from '@/lib/payments/country';

/**
 * SEC-002 — le fournisseur « mock » (signature fixe `mock-signature`, session
 * toujours « payée ») ne doit JAMAIS être joignable en production.
 */
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('isMockPaymentAllowed', () => {
  it('refuse par défaut', () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('E2E_MODE', '');
    vi.stubEnv('PAYMENTS_DRIVER', '');
    expect(isMockPaymentAllowed()).toBe(false);
  });

  it('refuse en production même avec PAYMENTS_DRIVER=mock', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('E2E_MODE', '');
    vi.stubEnv('PAYMENTS_DRIVER', 'mock');
    expect(isMockPaymentAllowed()).toBe(false);
  });

  it('autorise PAYMENTS_DRIVER=mock hors production', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('E2E_MODE', '');
    vi.stubEnv('PAYMENTS_DRIVER', 'mock');
    expect(isMockPaymentAllowed()).toBe(true);
  });

  it('autorise E2E_MODE=1 (la pile de test sert un build de production)', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('E2E_MODE', '1');
    vi.stubEnv('PAYMENTS_DRIVER', '');
    expect(isMockPaymentAllowed()).toBe(true);
  });
});

describe('getPaymentDriver / routePayment en production', () => {
  function prod() {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('E2E_MODE', '');
  }

  it('PAYMENTS_DRIVER=mock en production ne renvoie plus le driver mock', () => {
    prod();
    vi.stubEnv('PAYMENTS_DRIVER', 'mock');
    expect(() => getPaymentDriver('stripe')).toThrow('MOCK_PAYMENTS_DISABLED');
    expect(() => getPaymentDriver('mock')).toThrow('MOCK_PAYMENTS_DISABLED');
  });

  it('un provider « mock » demandé en production est refusé', () => {
    prod();
    vi.stubEnv('PAYMENTS_DRIVER', 'stripe');
    expect(() => getPaymentDriver('mock')).toThrow('MOCK_PAYMENTS_DISABLED');
    expect(getPaymentDriver('stripe').name).toBe('stripe');
  });

  it('routePayment ne route jamais vers mock en production', () => {
    prod();
    vi.stubEnv('PAYMENTS_DRIVER', 'mock');
    expect(routePayment('FR').provider).toBe('stripe');
  });

  it('hors production, PAYMENTS_DRIVER=mock route vers mock', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('E2E_MODE', '');
    vi.stubEnv('PAYMENTS_DRIVER', 'mock');
    expect(getPaymentDriver('stripe')).toBe(mockDriver);
    expect(routePayment('FR').provider).toBe('mock');
  });

  it('le driver mock refuse lui-même webhook et statut en production', async () => {
    prod();
    vi.stubEnv('PAYMENTS_DRIVER', 'mock');
    await expect(
      mockDriver.verifyAndParseWebhook(
        JSON.stringify({
          providerSessionId: 's',
          providerEventId: 'e',
          status: 'succeeded',
          amountMinor: 1,
          currency: 'EUR',
        }),
        'mock-signature',
      ),
    ).rejects.toThrow('MOCK_PAYMENTS_DISABLED');
    await expect(mockDriver.retrieveSessionStatus('mock_sess_x')).rejects.toThrow(
      'MOCK_PAYMENTS_DISABLED',
    );
  });
});
