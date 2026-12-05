import { cookies, headers } from 'next/headers';
import type { Currency } from './plans';
import { detectCountryFromHeaders } from './country';
import { GEO_CURRENCY_COOKIE, resolveBillingCurrency } from './billing-currency';

/**
 * Devise de facturation de la requête en cours, lisible dans un Server
 * Component : le HTML serveur affiche déjà le bon prix (FON-012), sans flash
 * après hydratation. Hors requête (génération statique), repli sur EUR.
 */
export async function getRequestBillingCurrency(explicit?: string | null): Promise<Currency> {
  try {
    const [jar, hdrs] = await Promise.all([cookies(), headers()]);
    return resolveBillingCurrency({
      explicit,
      cookie: jar.get(GEO_CURRENCY_COOKIE)?.value,
      country: detectCountryFromHeaders(hdrs),
    });
  } catch {
    return resolveBillingCurrency({ explicit });
  }
}
