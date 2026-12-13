/**
 * Offre pro — grille v3 (validée par le fondateur le 2026-12-11).
 *
 * Tous les prix pros sont **affichés HT**. Stripe ne calcule aucune taxe sur ce
 * compte (cf. `vat.ts`) : le montant réellement débité est donc le HT majoré du
 * taux inclus de la devise (`proChargeMinor`) — 20 % en EUR, 0 % ailleurs.
 *
 * Ce qui est vendu :
 *   - Crédits mariage (one-shot, sans abonnement) : 1 mariage 79 € HT,
 *     pack 5 = 349 € HT, pack 12 = 749 € HT (marque blanche incluse 24 mois).
 *     USD : $89 / $389 / $829.
 *   - Studio : abonnement **annuel uniquement**, 1 190 € HT / an ($1 329),
 *     usage raisonnable de 30 mariages par an. Porté par le tier technique
 *     `agency` (pas de migration de données).
 *   - Dépassement : 0,20 € HT par invité au-delà de 200 par mariage.
 *
 * Starter et Business ne sont plus vendus. Leurs définitions restent ici pour
 * afficher et gérer les abonnements déjà souscrits (Customer Portal).
 *
 * Les Stripe Prices de la grille v3 sont lus dans des variables **versionnées**
 * (`STRIPE_PRICE_V3_STUDIO_ANNUAL_<CUR>`, `STRIPE_PRICE_V3_PRO_<PACK>_<CUR>`)
 * pour ne jamais débiter un ancien Price v2. Sans elles, le checkout facture le
 * montant du catalogue via `price_data`.
 */

import type { Currency } from './plans';
import { pricesFromEur } from './currency';
import { INCLUSIVE_VAT_RATES } from './vat';

export type SubscriptionTier = 'starter' | 'business' | 'agency';

export type SubscriptionBilling = 'monthly' | 'annual';

export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled' | 'unpaid';

interface SubscriptionTierDefinition {
  amountMinor: number;
  currency: 'EUR';
  label: string;
  /** i18n key under Plans.pro.descriptions.{tier} */
  descriptionKey: string;
  /** i18n keys under Plans.pro.features.{key} */
  featureKeys: readonly string[];
  /** Quota d'events actifs simultanés. `null` = illimité. */
  activeEventsQuota: number | null;
  /** Quota mensuel de messages WhatsApp inclus. */
  whatsappMessagesIncluded: number;
  /**
   * Montants équivalents par devise alternative (en unités mineures). Dérivés
   * d'`amountMinor` via `pricesFromEur`. EUR = `amountMinor`. XOF non supporté
   * par Stripe (devise d'affichage uniquement).
   */
  prices: Record<Currency, number>;
}

const STARTER_EUR = 9900; // 99 € (grille v2)
const BUSINESS_EUR = 21900; // 219 € (grille v2)
const AGENCY_EUR = 44900; // 449 € (grille v2)

// USD marché — parité nominale avec l'EUR (v2.3, cf. doc d'en-tête) : le pro
// US paie le même nombre rond ($99/$219/$449), plus de conversion ×1,08.
const STARTER_USD = 9900; // $99
const BUSINESS_USD = 21900; // $219
const AGENCY_USD = 44900; // $449

export const SUBSCRIPTION_TIER_PRICES: Record<SubscriptionTier, SubscriptionTierDefinition> = {
  starter: {
    amountMinor: STARTER_EUR,
    currency: 'EUR',
    label: 'Starter',
    descriptionKey: 'starter',
    featureKeys: ['events3', 'whatsapp2k', 'brandingWedillybird', 'supportEmail48h'],
    activeEventsQuota: 5,
    whatsappMessagesIncluded: 3000,
    prices: { ...pricesFromEur(STARTER_EUR), USD: STARTER_USD },
  },
  business: {
    amountMinor: BUSINESS_EUR,
    currency: 'EUR',
    label: 'Business',
    descriptionKey: 'business',
    featureKeys: ['events10', 'whatsapp6k', 'brandingLogoSubdomain', 'supportPriority24h'],
    activeEventsQuota: 20,
    whatsappMessagesIncluded: 10000,
    prices: { ...pricesFromEur(BUSINESS_EUR), USD: BUSINESS_USD },
  },
  agency: {
    amountMinor: AGENCY_EUR,
    currency: 'EUR',
    label: 'Studio',
    descriptionKey: 'agency',
    featureKeys: ['eventsUnlimited', 'whatsapp20k', 'brandingWhiteLabel', 'accountManager'],
    activeEventsQuota: 50,
    whatsappMessagesIncluded: 25000,
    prices: { ...pricesFromEur(AGENCY_EUR), USD: AGENCY_USD },
  },
};

/**
 * Variantes annuelles. Starter et Business gardent leurs montants historiques
 * (abonnés existants seulement). `agency` annuel = **Studio** v3, en HT.
 */
const STARTER_ANNUAL_EUR = 95100; // 951 € (historique, plus vendu)
const BUSINESS_ANNUAL_EUR = 210300; // 2 103 € (historique, plus vendu)
const STUDIO_ANNUAL_HT_EUR = 119000; // 1 190 € HT / an
const STUDIO_ANNUAL_USD = 132900; // $1,329 / an (US, HT)

const STARTER_ANNUAL_USD = 95100;
const BUSINESS_ANNUAL_USD = 210300;

export const SUBSCRIPTION_TIER_ANNUAL_PRICES: Record<
  SubscriptionTier,
  { amountMinor: number; prices: Record<Currency, number> }
> = {
  starter: {
    amountMinor: STARTER_ANNUAL_EUR,
    prices: { ...pricesFromEur(STARTER_ANNUAL_EUR), USD: STARTER_ANNUAL_USD },
  },
  business: {
    amountMinor: BUSINESS_ANNUAL_EUR,
    prices: { ...pricesFromEur(BUSINESS_ANNUAL_EUR), USD: BUSINESS_ANNUAL_USD },
  },
  agency: {
    amountMinor: STUDIO_ANNUAL_HT_EUR,
    prices: { ...pricesFromEur(STUDIO_ANNUAL_HT_EUR), USD: STUDIO_ANNUAL_USD },
  },
};

/** Usage raisonnable du Studio : mariages publiés par an. */
export const STUDIO_FAIR_USE_WEDDINGS_PER_YEAR = 30;

/**
 * Seule formule d'abonnement encore vendue : Studio annuel. Toute autre
 * combinaison (tier, cadence) est refusée au checkout.
 */
export function isSubscriptionOffered(tier: SubscriptionTier, billing: SubscriptionBilling) {
  return tier === 'agency' && billing === 'annual';
}

/**
 * Montant débité par Stripe pour un prix pro affiché HT : HT majoré du taux de
 * TVA inclus de la devise (20 % en EUR, 0 % ailleurs — cf. `vat.ts`).
 */
export function proChargeMinor(htMinor: number, currency: Currency): number {
  return Math.round(htMinor * (1 + (INCLUSIVE_VAT_RATES[currency] ?? 0)));
}

/* -------------------------------------------------------------------------- */
/*  Crédits mariage (one-shot)                                                 */
/* -------------------------------------------------------------------------- */

export type ProCreditPack = 'single' | 'pack5' | 'pack12';

export const PRO_CREDIT_PACK_ORDER: readonly ProCreditPack[] = ['single', 'pack5', 'pack12'];

interface ProCreditPackDefinition {
  /** Mariages crédités à l'organisation. */
  credits: number;
  /** Marque blanche offerte avec le pack (en mois), 0 = non. */
  whiteLabelMonths: number;
  /** Prix affichés **HT**, par devise (unités mineures). */
  prices: Record<Currency, number>;
}

function packPrices(htEur: number, usd: number): Record<Currency, number> {
  return { ...pricesFromEur(htEur), USD: usd };
}

export const PRO_CREDIT_PACKS: Record<ProCreditPack, ProCreditPackDefinition> = {
  single: { credits: 1, whiteLabelMonths: 0, prices: packPrices(7900, 8900) },
  pack5: { credits: 5, whiteLabelMonths: 0, prices: packPrices(34900, 38900) },
  pack12: { credits: 12, whiteLabelMonths: 24, prices: packPrices(74900, 82900) },
};

export function isProCreditPack(value: unknown): value is ProCreditPack {
  return value === 'single' || value === 'pack5' || value === 'pack12';
}

/**
 * Prix unitaire « 1 mariage », gardé sous ce nom pour les vitrines (landing,
 * bandeau pros) : 79 € HT / $89.
 */
export const PAYG_PRO_PRICE = {
  label: 'Pay-as-you-go',
  prices: PRO_CREDIT_PACKS.single.prices,
} as const;

/* -------------------------------------------------------------------------- */
/*  Dépassement invités (mariage d'agence au-delà de 200)                      */
/* -------------------------------------------------------------------------- */

/** Invités inclus par mariage pro. Miroir de `convex/lib/guestCap.ts`. */
export const PRO_GUESTS_INCLUDED = 200;

/** Le dépassement se vend par blocs de 50 invités (0,20 € HT l'invité). */
export const PRO_EXTRA_GUEST_BLOCK = 50;

/** Blocs achetables en une fois (1 000 invités de plus au maximum). */
const PRO_EXTRA_GUEST_MAX_BLOCKS = 20;

/** Prix HT d'un bloc de 50 invités, par devise : 10 € HT / $11. */
export const PRO_EXTRA_GUEST_BLOCK_PRICES: Record<Currency, number> = packPrices(1000, 1100);

/** Nombre de blocs valide (entier de 1 à 20) ? */
export function isExtraGuestBlocks(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= PRO_EXTRA_GUEST_MAX_BLOCKS
  );
}

/** Montant débité (TTC en EUR) pour `blocks` blocs d'invités supplémentaires. */
export function extraGuestsChargeMinor(blocks: number, currency: Currency): number {
  return proChargeMinor(PRO_EXTRA_GUEST_BLOCK_PRICES[currency] * blocks, currency);
}

/** Stripe Price v3 d'un pack de crédits, s'il est configuré. */
export function priceIdForCreditPack(pack: ProCreditPack, currency: Currency): string | undefined {
  return process.env[`STRIPE_PRICE_V3_PRO_${pack.toUpperCase()}_${currency}`] || undefined;
}

/** Stripe Price v3 du Studio annuel, s'il est configuré. */
export function priceIdForStudio(currency: Currency): string | undefined {
  return process.env[`STRIPE_PRICE_V3_STUDIO_ANNUAL_${currency}`] || undefined;
}

export function isSubscriptionTier(value: unknown): value is SubscriptionTier {
  return value === 'starter' || value === 'business' || value === 'agency';
}

export function isSubscriptionBilling(value: unknown): value is SubscriptionBilling {
  return value === 'monthly' || value === 'annual';
}

/**
 * Retourne le Stripe Price ID configuré dans l'environnement pour un tier
 * donné, une cadence de facturation et une devise.
 *
 * Convention env vars :
 *   STRIPE_PRICE_<TIER>[_ANNUAL]_<CURRENCY>   (ex. STRIPE_PRICE_STARTER_MAD,
 *                                              STRIPE_PRICE_AGENCY_ANNUAL_TND)
 *   STRIPE_PRICE_<TIER>[_ANNUAL]              (alias EUR pour rétro-compat env)
 *
 * Devise XOF : non supportée par Stripe (devise d'affichage uniquement, pas de
 * processeur de paiement) — la fonction throw `UNSUPPORTED_STRIPE_CURRENCY` si
 * on l'invoque avec XOF.
 *
 * Throw `MISSING_<ENVNAME>` si la variable n'est pas définie.
 */
export function priceIdForTier(
  tier: SubscriptionTier,
  billing: SubscriptionBilling = 'monthly',
  currency: Currency = 'EUR',
): string {
  if (currency === 'XOF') throw new Error('UNSUPPORTED_STRIPE_CURRENCY');
  const billingSuffix = billing === 'annual' ? '_ANNUAL' : '';
  const currencyEnvName = `STRIPE_PRICE_${tier.toUpperCase()}${billingSuffix}_${currency}` as const;
  const currencyValue = process.env[currencyEnvName];
  if (currencyValue) return currencyValue;
  // Fallback : l'env legacy `STRIPE_PRICE_STARTER` (sans suffix devise) reste
  // un alias EUR pour ne pas casser les déploiements existants.
  if (currency === 'EUR') {
    const legacyName = `STRIPE_PRICE_${tier.toUpperCase()}${billingSuffix}` as const;
    const legacyValue = process.env[legacyName];
    if (legacyValue) return legacyValue;
    throw new Error(`MISSING_${legacyName}`);
  }
  throw new Error(`MISSING_${currencyEnvName}`);
}

const TIER_VARIANTS: ReadonlyArray<{
  tier: SubscriptionTier;
  billing: SubscriptionBilling;
  envBase: string;
}> = [
  { tier: 'starter', billing: 'monthly', envBase: 'STRIPE_PRICE_STARTER' },
  { tier: 'starter', billing: 'annual', envBase: 'STRIPE_PRICE_STARTER_ANNUAL' },
  { tier: 'business', billing: 'monthly', envBase: 'STRIPE_PRICE_BUSINESS' },
  { tier: 'business', billing: 'annual', envBase: 'STRIPE_PRICE_BUSINESS_ANNUAL' },
  { tier: 'agency', billing: 'monthly', envBase: 'STRIPE_PRICE_AGENCY' },
  { tier: 'agency', billing: 'annual', envBase: 'STRIPE_PRICE_AGENCY_ANNUAL' },
];

const STRIPE_TIER_CURRENCIES: ReadonlyArray<Currency> = ['EUR', 'USD', 'MAD', 'TND'];

export function tierForPriceId(
  priceId: string,
): { tier: SubscriptionTier; billing: SubscriptionBilling; currency: Currency } | null {
  for (const currency of STRIPE_TIER_CURRENCIES) {
    if (priceId === priceIdForStudio(currency)) {
      return { tier: 'agency', billing: 'annual', currency };
    }
  }
  for (const variant of TIER_VARIANTS) {
    for (const currency of STRIPE_TIER_CURRENCIES) {
      const envName = `${variant.envBase}_${currency}`;
      if (priceId === process.env[envName]) {
        return { tier: variant.tier, billing: variant.billing, currency };
      }
    }
    // Fallback alias EUR sans suffix.
    if (priceId === process.env[variant.envBase]) {
      return { tier: variant.tier, billing: variant.billing, currency: 'EUR' };
    }
  }
  return null;
}
