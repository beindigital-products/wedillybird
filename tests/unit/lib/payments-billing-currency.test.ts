import { describe, expect, it } from 'vitest';
import { resolveBillingCurrency } from '@/lib/payments/billing-currency';

describe('resolveBillingCurrency — la devise suit le pays, jamais la langue', () => {
  it('pays US sans autre signal : USD', () => {
    expect(resolveBillingCurrency({ country: 'US' })).toBe('USD');
  });
  it('pays FR : EUR, quelle que soit la langue (la langue n’est pas une entrée)', () => {
    expect(resolveBillingCurrency({ country: 'FR' })).toBe('EUR');
  });
  it('aucun signal : EUR', () => {
    expect(resolveBillingCurrency({})).toBe('EUR');
  });
  it('le cookie géo prime sur l’en-tête pays', () => {
    expect(resolveBillingCurrency({ cookie: 'USD', country: 'FR' })).toBe('USD');
  });
  it('un choix explicite du visiteur prime sur le cookie', () => {
    expect(resolveBillingCurrency({ explicit: 'MAD', cookie: 'USD', country: 'US' })).toBe('MAD');
  });
  it('ignore une valeur invalide', () => {
    expect(resolveBillingCurrency({ explicit: 'GBP', cookie: 'xx', country: 'US' })).toBe('USD');
  });
});
