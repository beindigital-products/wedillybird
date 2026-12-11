import { describe, expect, it } from 'vitest';
import {
  annualMonthlyEquivalentMinor,
  formatProExtra,
  proExtraMinor,
} from '@/lib/payments/pro-extras';
import { SUBSCRIPTION_TIER_ANNUAL_PRICES } from '@/lib/payments/subscriptions';
import { formatAmount } from '@/lib/payments/plans';

/**
 * FON-013 : options et dépassements pros dans la devise du pays (grille
 * CLAUDE.md : SMS/WhatsApp 0,06 €, invité 0,25 €, stockage 0,03 €/Go/mois,
 * event simultané 19 €/mois). USD en parité nominale, comme les forfaits pros.
 */
describe('proExtraMinor — valeurs de la grille', () => {
  it('euros : montants de la grille canonique', () => {
    expect(proExtraMinor('message', 'EUR')).toBe(6);
    expect(proExtraMinor('guest', 'EUR')).toBe(20);
    expect(proExtraMinor('storageGbMonth', 'EUR')).toBe(3);
    expect(proExtraMinor('concurrentEventMonth', 'EUR')).toBe(1900);
  });
  it('dollars : parité nominale (v2.3), jamais en dessous de la grille', () => {
    expect(proExtraMinor('message', 'USD')).toBe(6);
    expect(proExtraMinor('guest', 'USD')).toBe(20);
    expect(proExtraMinor('storageGbMonth', 'USD')).toBe(3);
    expect(proExtraMinor('concurrentEventMonth', 'USD')).toBe(1900);
  });
  it('dirhams : conversion depuis l’euro', () => {
    expect(proExtraMinor('concurrentEventMonth', 'MAD')).toBe(Math.round(19 * 10.7 * 100));
  });
});

describe('formatProExtra', () => {
  it('visiteur US en français : $19, pas 19 €', () => {
    expect(formatProExtra('concurrentEventMonth', 'USD', 'fr')).not.toContain('€');
    expect(formatProExtra('concurrentEventMonth', 'USD', 'fr')).toMatch(/19/);
  });
  it('visiteur FR en anglais : €0.06', () => {
    expect(formatProExtra('message', 'EUR', 'en')).toBe('€0.06');
  });
  it('3 centimes se lisent 0,03', () => {
    expect(formatProExtra('storageGbMonth', 'EUR', 'fr').replace(/\s/g, ' ')).toBe('0,03 €');
  });
});

describe('annualMonthlyEquivalentMinor — FON-018', () => {
  it('annuel affiché 79 / 175 €/mois comme la grille (pas 79,25…), Studio ≈ 99 €/mois', () => {
    const a = SUBSCRIPTION_TIER_ANNUAL_PRICES;
    expect(annualMonthlyEquivalentMinor(a.starter.prices.EUR)).toBe(7900);
    expect(annualMonthlyEquivalentMinor(a.business.prices.EUR)).toBe(17500);
    expect(annualMonthlyEquivalentMinor(a.agency.prices.EUR)).toBe(9900);
    expect(formatAmount(annualMonthlyEquivalentMinor(a.starter.prices.USD), 'USD')).toBe('$79.00');
  });
});
