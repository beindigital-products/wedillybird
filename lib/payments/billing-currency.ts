import type { Currency } from './plans';
import { isCurrency } from './plans';
import { currencyForCountry } from './country';

export const GEO_CURRENCY_COOKIE = 'wbb_ccy';

/**
 * Devise de facturation d'un visiteur (règle v2.4) : suit le PAYS, jamais la
 * langue d'interface. Ordre : choix explicite du visiteur (sélecteur de devise),
 * puis cookie géo `wbb_ccy` posé par `proxy.ts`, puis pays de l'en-tête géoIP.
 * Valeurs invalides ignorées (cookie corrompu).
 */
export function resolveBillingCurrency(input: {
  explicit?: string | null;
  cookie?: string | null;
  country?: string | null;
}): Currency {
  for (const candidate of [input.explicit, input.cookie]) {
    if (candidate && isCurrency(candidate)) return candidate;
  }
  return currencyForCountry(input.country ?? undefined);
}
