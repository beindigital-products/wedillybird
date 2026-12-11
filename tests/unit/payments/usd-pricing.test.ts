import { describe, expect, it } from 'vitest';

import { PLANS, POST_EVENT_UPSELL, getPlanPrice, getUpsellPrice } from '@/lib/payments/plans';
import { getRegionalPlanPrice, getRegionalUpsellPrice } from '@/lib/payments/region';
import {
  PAYG_PRO_PRICE,
  SUBSCRIPTION_TIER_ANNUAL_PRICES,
  SUBSCRIPTION_TIER_PRICES,
} from '@/lib/payments/subscriptions';
import { convertFromEur } from '@/lib/payments/currency';

/**
 * Grille USD posée en valeur marché (2026-07-06) — cf. `.context/pricing-v2.md`
 * § « Grille USD ». Le marché US paie des nombres ronds ($40/$80/$30), PAS la
 * conversion mécanique EUR×1,08 ($31.32/$63.72). Les autres devises restent
 * dérivées de l'EUR.
 */
describe('grille USD marché (overrides)', () => {
  it('applique les prix US ronds sur les plans consumer (grille v3)', () => {
    expect(getPlanPrice('essential', 'USD')).toBe(5900); // $59
    expect(getPlanPrice('signature', 'USD')).toBe(9900); // $99
    expect(getPlanPrice('premium', 'USD')).toBe(16900); // $169
    expect(getUpsellPrice('USD')).toBe(3500); // +$35
  });

  it('expose les mêmes montants via la table prices', () => {
    expect(PLANS.essential.prices.USD).toBe(5900);
    expect(PLANS.signature.prices.USD).toBe(9900);
    expect(PLANS.premium.prices.USD).toBe(16900);
    expect(POST_EVENT_UPSELL.prices.USD).toBe(3500);
  });

  it('ne touche pas à la grille EUR canonique', () => {
    expect(getPlanPrice('essential', 'EUR')).toBe(4900);
    expect(getPlanPrice('signature', 'EUR')).toBe(8900);
    expect(getPlanPrice('premium', 'EUR')).toBe(14900);
    expect(getUpsellPrice('EUR')).toBe(2900);
  });

  it('USD consumer toujours ≥ l’équivalent EUR converti', () => {
    for (const tier of ['essential', 'signature', 'premium'] as const) {
      expect(PLANS[tier].prices.USD).toBeGreaterThanOrEqual(
        convertFromEur(PLANS[tier].eurMinor, 'USD'),
      );
    }
  });

  it('laisse les autres devises dérivées de l’EUR', () => {
    expect(getPlanPrice('essential', 'MAD')).toBe(convertFromEur(4900, 'MAD'));
    expect(getPlanPrice('premium', 'XOF')).toBe(convertFromEur(14900, 'XOF'));
  });

  it('aligne les helpers régionaux sur les mêmes overrides', () => {
    expect(getRegionalPlanPrice('essential', 'americas', 'USD')).toBe(5900);
    expect(getRegionalPlanPrice('premium', 'americas', 'USD')).toBe(16900);
    expect(getRegionalUpsellPrice('americas', 'USD')).toBe(3500);
    expect(getRegionalPlanPrice('essential', 'europe', 'EUR')).toBe(4900);
  });

  it('applique la grille USD marché pro (parité EUR, v2.3)', () => {
    expect(SUBSCRIPTION_TIER_PRICES.starter.prices.USD).toBe(9900); // $99
    expect(SUBSCRIPTION_TIER_PRICES.business.prices.USD).toBe(21900); // $219
    expect(SUBSCRIPTION_TIER_PRICES.agency.prices.USD).toBe(44900); // $449
    expect(SUBSCRIPTION_TIER_ANNUAL_PRICES.starter.prices.USD).toBe(95100); // $951
    expect(SUBSCRIPTION_TIER_ANNUAL_PRICES.business.prices.USD).toBe(210300); // $2,103
    expect(SUBSCRIPTION_TIER_ANNUAL_PRICES.agency.prices.USD).toBe(431100); // $4,311
    expect(PAYG_PRO_PRICE.prices.USD).toBe(7900); // $79
  });

  it('respecte la règle devise v2.3 : USD pro en parité nominale avec l’EUR', () => {
    // v2.3 : le pro US paie le même nombre rond que l'EUR (parité), sans la
    // conversion mécanique ×1,08 (abandonnée). USD nominal === EUR nominal, en
    // mensuel comme en annuel, PAYG inclus.
    for (const tier of ['starter', 'business', 'agency'] as const) {
      const def = SUBSCRIPTION_TIER_PRICES[tier];
      expect(def.prices.USD).toBe(def.prices.EUR);
      const annual = SUBSCRIPTION_TIER_ANNUAL_PRICES[tier];
      expect(annual.prices.USD).toBe(annual.prices.EUR);
    }
    expect(PAYG_PRO_PRICE.prices.USD).toBe(PAYG_PRO_PRICE.prices.EUR);
  });

  it('ne touche pas aux montants pro EUR ni aux dérivés MAD', () => {
    expect(SUBSCRIPTION_TIER_PRICES.starter.prices.EUR).toBe(9900);
    expect(SUBSCRIPTION_TIER_ANNUAL_PRICES.agency.prices.EUR).toBe(431100);
    expect(SUBSCRIPTION_TIER_PRICES.starter.prices.MAD).toBe(convertFromEur(9900, 'MAD'));
    expect(PAYG_PRO_PRICE.prices.EUR).toBe(7900);
  });
});
