import type { ProviderName } from './country';
import type { PaymentDriver } from './provider';
import { mockDriver } from './drivers/mock';
import { stripeDriver } from './drivers/stripe';
import { assertMockPaymentAllowed } from './mock-guard';

/**
 * Résout le driver. Le mock n'est servi que si `isMockPaymentAllowed()` (SEC-002) :
 * en production, `PAYMENTS_DRIVER=mock` ou un provider « mock » levent
 * `MOCK_PAYMENTS_DISABLED` au lieu de retomber silencieusement sur le mock.
 */
export function getPaymentDriver(name: ProviderName): PaymentDriver {
  if (process.env.PAYMENTS_DRIVER === 'mock' || name === 'mock') {
    assertMockPaymentAllowed();
    return mockDriver;
  }
  return stripeDriver;
}
