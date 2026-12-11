import { convertFromEur } from './currency';
import { formatAmount, type Currency } from './plans';

/**
 * Options et dépassements pros — grille canonique (CLAUDE.md, section Pricing).
 *
 * Montants en centimes d'euro. USD : parité nominale avec l'EUR, comme les
 * forfaits pros (v2.3 : $99/$219/$449/$79) — pas de conversion ×1,08 sur des
 * fractions de centime. Autres devises : conversion depuis l'euro.
 *
 * Il n'y a PAS de prix de siège supplémentaire dans la grille : le siège est
 * « sur devis » (VIS-010).
 */
type ProExtraKey = 'message' | 'guest' | 'storageGbMonth' | 'concurrentEventMonth';

const PRO_EXTRA_EUR_MINOR: Record<ProExtraKey, number> = {
  message: 6, // 0,06 €/msg au-delà du bundle
  guest: 20, // 0,20 € HT/invité au-delà du cap de 200 par mariage (grille v3)
  storageGbMonth: 3, // 0,03 €/Go/mois
  concurrentEventMonth: 1900, // 19 €/event simultané/mois (prorata)
};

export function proExtraMinor(key: ProExtraKey, currency: Currency): number {
  const eur = PRO_EXTRA_EUR_MINOR[key];
  if (currency === 'EUR' || currency === 'USD') return eur;
  return convertFromEur(eur, currency);
}

/** Montant formaté dans la devise du pays, mis en forme selon la langue (FON-013/019). */
export function formatProExtra(key: ProExtraKey, currency: Currency, locale: string): string {
  return formatAmount(proExtraMinor(key, currency), currency, locale);
}

/**
 * Équivalent mensuel d'un prix annuel, arrondi à l'unité (FON-018) : la grille
 * annonce 79 / 175 / 359 € par mois en annuel (et non 79,25 / 175,25 / 359,25).
 * Le total annuel facturé reste affiché tel quel ($951 / $2 103 / $4 311).
 */
export function annualMonthlyEquivalentMinor(annualMinor: number): number {
  return Math.round(annualMinor / 12 / 100) * 100;
}
