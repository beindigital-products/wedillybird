import { describe, expect, it } from 'vitest';
import { checkoutAmountMinor } from '@/lib/payments/upgrade-pricing';
import { PLANS } from '@/lib/payments/plans';

/**
 * FON-009 (décision fondateur) : passer d'Essentiel à Premium coûte la
 * DIFFÉRENCE (30 € / $40) ; le total payé est le prix du Premium.
 */
describe('checkoutAmountMinor', () => {
  it('forfait neuf : prix plein de la grille dans la devise', () => {
    expect(checkoutAmountMinor('essential', undefined, 'EUR')).toEqual({
      amountMinor: 2900,
      fullMinor: 2900,
      credit: 0,
    });
    expect(checkoutAmountMinor('premium', undefined, 'EUR')?.amountMinor).toBe(5900);
    expect(checkoutAmountMinor('essential', undefined, 'USD')?.amountMinor).toBe(4000);
    expect(checkoutAmountMinor('premium', undefined, 'USD')?.amountMinor).toBe(8000);
  });

  it('Essentiel → Premium en euros : 30 €, total = 59 €', () => {
    const r = checkoutAmountMinor('premium', 'essential', 'EUR');
    expect(r).toEqual({ amountMinor: 3000, fullMinor: 5900, credit: 2900 });
    expect(r!.credit + r!.amountMinor).toBe(PLANS.premium.prices.EUR);
  });

  it('Essentiel → Premium en dollars : $40, total = $80', () => {
    const r = checkoutAmountMinor('premium', 'essential', 'USD');
    expect(r).toEqual({ amountMinor: 4000, fullMinor: 8000, credit: 4000 });
  });

  it('Essentiel → Premium en dirhams : la différence dans la devise', () => {
    const r = checkoutAmountMinor('premium', 'essential', 'MAD');
    expect(r!.amountMinor).toBe(PLANS.premium.prices.MAD - PLANS.essential.prices.MAD);
  });

  it('refuse (null) un forfait égal ou inférieur au forfait actuel', () => {
    expect(checkoutAmountMinor('essential', 'essential', 'EUR')).toBeNull();
    expect(checkoutAmountMinor('premium', 'premium', 'EUR')).toBeNull();
    expect(checkoutAmountMinor('essential', 'premium', 'EUR')).toBeNull();
  });
});
