import { describe, expect, it } from 'vitest';
import { checkoutAmountMinor } from '@/lib/payments/upgrade-pricing';
import { PLANS } from '@/lib/payments/plans';

/**
 * FON-009 (décision fondateur) : monter de formule coûte la DIFFÉRENCE ;
 * le total payé est le prix de la formule visée. Grille v3 : 49 / 89 / 149 €.
 */
describe('checkoutAmountMinor', () => {
  it('forfait neuf : prix plein de la grille dans la devise', () => {
    expect(checkoutAmountMinor('essential', undefined, 'EUR')).toEqual({
      amountMinor: 4900,
      fullMinor: 4900,
      credit: 0,
    });
    expect(checkoutAmountMinor('signature', undefined, 'EUR')?.amountMinor).toBe(8900);
    expect(checkoutAmountMinor('premium', undefined, 'EUR')?.amountMinor).toBe(14900);
    expect(checkoutAmountMinor('essential', undefined, 'USD')?.amountMinor).toBe(5900);
    expect(checkoutAmountMinor('premium', undefined, 'USD')?.amountMinor).toBe(16900);
  });

  it('Essentiel → Prestige en euros : 100 €, total = 149 €', () => {
    const r = checkoutAmountMinor('premium', 'essential', 'EUR');
    expect(r).toEqual({ amountMinor: 10000, fullMinor: 14900, credit: 4900 });
    expect(r!.credit + r!.amountMinor).toBe(PLANS.premium.prices.EUR);
  });

  it('Essentiel → Signature en euros : 40 €', () => {
    const r = checkoutAmountMinor('signature', 'essential', 'EUR');
    expect(r).toEqual({ amountMinor: 4000, fullMinor: 8900, credit: 4900 });
  });

  it('Signature → Prestige en dollars : $70, total = $169', () => {
    const r = checkoutAmountMinor('premium', 'signature', 'USD');
    expect(r).toEqual({ amountMinor: 7000, fullMinor: 16900, credit: 9900 });
  });

  it('Essentiel → Premium en dirhams : la différence dans la devise', () => {
    const r = checkoutAmountMinor('premium', 'essential', 'MAD');
    expect(r!.amountMinor).toBe(PLANS.premium.prices.MAD - PLANS.essential.prices.MAD);
  });

  it('refuse (null) un forfait égal ou inférieur au forfait actuel', () => {
    expect(checkoutAmountMinor('essential', 'essential', 'EUR')).toBeNull();
    expect(checkoutAmountMinor('premium', 'premium', 'EUR')).toBeNull();
    expect(checkoutAmountMinor('essential', 'premium', 'EUR')).toBeNull();
    expect(checkoutAmountMinor('signature', 'premium', 'EUR')).toBeNull();
    expect(checkoutAmountMinor('essential', 'signature', 'EUR')).toBeNull();
  });
});
