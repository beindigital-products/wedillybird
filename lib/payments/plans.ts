/**
 * Canonical pricing grid — Wedillybird (avril 2026).
 *
 * Source de vérité : `.context/redesign-direction.md` (section "Pricing figé")
 * et CLAUDE.md.
 *
 * Particuliers : paiement one-shot, 2 plans + 1 upsell post-mariage.
 * Pas de tier gratuit. Pas de quota d'invitations particuliers (capacity-based
 * → features-based, cf. spec).
 *
 * **EUR est la source unique** pour XOF/MAD/TND, dérivés via `convertFromEur`
 * (cf. `lib/payments/currency.ts`). **USD est posé en valeur marché** (nombres
 * ronds, décision 2026-07-06, cf. `.context/pricing-v2.md` § « Grille USD ») —
 * pas de conversion mécanique pour le marché US. Pas d'overlay régional, pas de
 * pricing spécial Afrique. L'utilisateur peut overrider la devise d'affichage
 * via le sélecteur footer (cf. `stores/currency-store.ts`).
 *
 * Multi-devises : EUR + USD + MAD réglés via Stripe. XOF/TND restent des
 * devises d'affichage uniquement (pas de processeur de paiement).
 * Les Stripe Prices stables sont nommés `STRIPE_PRICE_<PLAN>_<CURRENCY>` (ex.
 * STRIPE_PRICE_ESSENTIAL_MAD, STRIPE_PRICE_PREMIUM_USD). Le suffix sans devise
 * (`STRIPE_PRICE_ESSENTIAL`) reste un alias EUR pour rétro-compat env.
 */

import { convertFromEur, MINOR_UNIT_DIVISOR, pricesFromEur } from './currency';
import { toIntlTag } from '../i18n/locale-tags';

export type PlanTier = 'essential' | 'premium';
export type Currency = 'EUR' | 'USD' | 'XOF' | 'MAD' | 'TND';

interface PlanDefinition {
  tier: PlanTier;
  /** i18n keys (under `Plans.features.*`) listing what's included. */
  featureKeys: ReadonlyArray<string>;
  /** Days of gallery retention after event date (0 = pas de galerie partagée). */
  galleryRetentionDays: number;
  /** Montant canonique en centimes d'euro — source de vérité. */
  eurMinor: number;
  /**
   * Prix US en cents, posé à la main (nombre rond, valeur marché). Prioritaire
   * sur la conversion EUR quand présent — cf. `getPlanPrice`.
   */
  usdMinor?: number;
  /**
   * Table dérivée des prix par devise (en unités mineures). Calculée à partir
   * de `eurMinor` au chargement du module via `pricesFromEur`. Présente pour
   * la rétro-compatibilité des appelants existants (`PLANS[plan].prices.MAD`).
   */
  prices: Record<Currency, number>;
}

interface PostEventUpsellDefinition {
  /** i18n keys for what the upsell unlocks. */
  featureKeys: ReadonlyArray<string>;
  /** New retention days post-mariage upsell (replaces the plan's default). */
  galleryRetentionDays: number;
  /** Montant canonique en centimes d'euro — source de vérité. */
  eurMinor: number;
  /** Prix US en cents, posé à la main (cf. `PlanDefinition.usdMinor`). */
  usdMinor?: number;
  /** Table dérivée (cf. `PlanDefinition.prices`). */
  prices: Record<Currency, number>;
}

const ESSENTIAL_FEATURES = [
  'invitationPage',
  'qrCodes',
  'rsvpRealtime',
  'checkinOffline',
  'basicDashboard',
  'whatsappInvite',
  'guestReminders',
] as const;

const PREMIUM_EXTRA_FEATURES = [
  'gallerySharedExtended',
  'pdfAlbumFinal',
  'aiModeration',
  'faceSearch',
  'cinematicInvitation',
  'photoVariants',
  'galleryZipDownload',
  'seatingPlan',
  'customRsvpQuestions',
] as const;

const ESSENTIAL_EUR = 2900; // 29 €
const PREMIUM_EUR = 5900; // 59 € (grille v2 — absorbe le coût SMS US)
const UPSELL_EUR = 2900; // +29 €

// Grille USD posée en valeur marché — PAS la conversion EUR×1,08 (qui donnait
// $31.32/$63.72). Décision 2026-07-06 (cf. `.context/pricing-v2.md` § « Grille
// USD ») : nombres ronds (positionnement « one payment, no tricks »), ancrés
// sur les alternatives US (Paperless Post ~$85-375 pour la seule livraison,
// apps galerie $99-249) ; marge SMS US worst-case conservée ≥ 80 %.
const ESSENTIAL_USD = 4000; // $40
const PREMIUM_USD = 8000; // $80
const UPSELL_USD = 3000; // +$30

export const PLANS: Record<PlanTier, PlanDefinition> = {
  essential: {
    tier: 'essential',
    featureKeys: ESSENTIAL_FEATURES,
    // Essentiel = SANS galerie partagée (grille canonique, FON-011).
    galleryRetentionDays: 0,
    eurMinor: ESSENTIAL_EUR,
    usdMinor: ESSENTIAL_USD,
    prices: { ...pricesFromEur(ESSENTIAL_EUR), USD: ESSENTIAL_USD },
  },
  premium: {
    tier: 'premium',
    featureKeys: [...ESSENTIAL_FEATURES, ...PREMIUM_EXTRA_FEATURES],
    galleryRetentionDays: 180,
    eurMinor: PREMIUM_EUR,
    usdMinor: PREMIUM_USD,
    prices: { ...pricesFromEur(PREMIUM_EUR), USD: PREMIUM_USD },
  },
};

export const POST_EVENT_UPSELL: PostEventUpsellDefinition = {
  featureKeys: ['galleryRetention5y', 'photoBookHd', 'exportHd'],
  galleryRetentionDays: 5 * 365, // 5 ans
  eurMinor: UPSELL_EUR,
  usdMinor: UPSELL_USD,
  prices: { ...pricesFromEur(UPSELL_EUR), USD: UPSELL_USD },
};

export function isPaidPlan(value: string): value is PlanTier {
  return value === 'essential' || value === 'premium';
}

export function isCurrency(value: string): value is Currency {
  return (
    value === 'EUR' || value === 'USD' || value === 'XOF' || value === 'MAD' || value === 'TND'
  );
}

export function getPlanPrice(plan: PlanTier, currency: Currency): number {
  const def = PLANS[plan];
  if (currency === 'USD' && def.usdMinor !== undefined) return def.usdMinor;
  return convertFromEur(def.eurMinor, currency);
}

export function getUpsellPrice(currency: Currency): number {
  if (POST_EVENT_UPSELL.usdMinor !== undefined && currency === 'USD') {
    return POST_EVENT_UPSELL.usdMinor;
  }
  return convertFromEur(POST_EVENT_UPSELL.eurMinor, currency);
}

export function getGalleryRetentionDays(plan: PlanTier): number {
  return PLANS[plan].galleryRetentionDays;
}

/**
 * Computes the gallery expiry timestamp for a given event start date and plan.
 * Used by `convex/payments.markSucceeded` to set `events.galleryExpiresAt` when
 * a one-shot purchase succeeds. The post-event upsell extends this further (5y).
 */
export function computeGalleryExpiresAt(eventDateMs: number, plan: PlanTier): number | undefined {
  const days = getGalleryRetentionDays(plan);
  if (days <= 0) return undefined;
  return eventDateMs + days * 24 * 60 * 60 * 1000;
}

export function computeGalleryExpiresAtAfterUpsell(eventDateMs: number): number {
  return eventDateMs + POST_EVENT_UPSELL.galleryRetentionDays * 24 * 60 * 60 * 1000;
}

const FORMATTER_BY_CURRENCY: Record<Currency, Intl.NumberFormat> = {
  EUR: new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }),
  USD: new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }),
  XOF: new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'XOF' }),
  MAD: new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'MAD' }),
  TND: new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'TND' }),
};

const FORMATTER_BY_LOCALE = new Map<string, Intl.NumberFormat>();

/**
 * Formate un montant. Sans `locale`, comportement historique (EUR/XOF/MAD/TND
 * en fr-FR, USD en en-US) — réservé aux documents français (factures, e-mails).
 *
 * Avec `locale` (langue d'affichage de la page), le montant suit les usages de
 * cette langue (« €29.00 » en anglais, « 29,00 € » en français) : la DEVISE
 * reste celle du pays de facturation, seule la mise en forme suit la langue
 * (FON-019).
 */
export function formatAmount(minor: number, currency: Currency, locale?: string): string {
  const value = minor / MINOR_UNIT_DIVISOR[currency];
  if (!locale) return FORMATTER_BY_CURRENCY[currency].format(value);
  const tag = toIntlTag(locale);
  const key = `${tag}|${currency}`;
  let fmt = FORMATTER_BY_LOCALE.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat(tag, { style: 'currency', currency });
    FORMATTER_BY_LOCALE.set(key, fmt);
  }
  return fmt.format(value);
}

/**
 * Variante « affiche » de `formatAmount` : un montant rond perd ses décimales
 * (« 79 € » et non « 79,00 € »). Réservée aux gros titres marketing — les
 * grilles tarifaires et les factures gardent `formatAmount`.
 */
export function formatHeadlineAmount(minor: number, currency: Currency, locale: string): string {
  const value = minor / MINOR_UNIT_DIVISOR[currency];
  if (!Number.isInteger(value)) return formatAmount(minor, currency, locale);
  return new Intl.NumberFormat(toIntlTag(locale), {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Renvoie une valeur CSS `font-size` (via `clamp`) adaptée à la longueur de la
 * chaîne de prix formatée. EUR/USD restent grands ; XOF/MAD/TND produisent
 * des nombres beaucoup plus longs (« 228 929 F CFA ») et doivent être réduits
 * pour ne pas déborder de la carte.
 *
 * Les chaînes formatées par `Intl.NumberFormat` contiennent des espaces
 * insécables (U+00A0, U+202F) qui empêchent le retour à la ligne mid-amount —
 * on ne peut donc pas compter sur `flex-wrap` pour absorber le débordement, il
 * faut rétrécir la police elle-même.
 *
 * Deux échelles : `card` (cards particuliers, md:grid-cols-2, plus large) et
 * `card-compact` (cards pros, md:grid-cols-3, plus serrée).
 */
export function priceFontSizeClamp(
  formatted: string,
  scale: 'card' | 'card-compact' = 'card',
): string {
  const len = formatted.length;
  if (scale === 'card') {
    if (len <= 8) return 'clamp(2.75rem, 5vw, 3.75rem)';
    if (len <= 11) return 'clamp(2rem, 3.6vw, 2.75rem)';
    return 'clamp(1.5rem, 2.8vw, 2rem)';
  }
  if (len <= 8) return 'clamp(2.5rem, 4vw, 3.25rem)';
  if (len <= 11) return 'clamp(1.85rem, 3vw, 2.5rem)';
  return 'clamp(1.4rem, 2.4vw, 1.85rem)';
}

/**
 * Stripe Price IDs des plans particuliers (one-shot), résolus par devise.
 *
 * Convention env vars :
 *   STRIPE_PRICE_<PLAN>_<CURRENCY>   (ex. STRIPE_PRICE_ESSENTIAL_MAD)
 *   STRIPE_PRICE_<PLAN>              (alias EUR pour rétro-compat env)
 *
 * Devises XOF et TND : non supportées par Stripe comme settlement currency, et
 * sans processeur de paiement dédié — la fonction renvoie `undefined` pour ces
 * devises (le driver Stripe ne devrait jamais être appelé avec XOF ou TND, mais
 * on conserve un comportement défensif).
 *
 * Optionnel — si l'env var n'est pas définie, le driver Stripe peut tomber
 * sur `price_data` à la volée. Préférer toujours les Price IDs stables pour
 * pouvoir changer les tarifs sans déploiement (cf. scripts/sync-stripe-prices.ts).
 */
export function priceIdForPlan(plan: PlanTier, currency: Currency = 'EUR'): string | undefined {
  if (currency === 'XOF' || currency === 'TND') return undefined;
  const planUpper = plan.toUpperCase();
  const currencyEnvName = `STRIPE_PRICE_${planUpper}_${currency}` as const;
  const currencyValue = process.env[currencyEnvName];
  if (currencyValue) return currencyValue;
  if (currency === 'EUR') {
    const legacyName = `STRIPE_PRICE_${planUpper}` as const;
    return process.env[legacyName];
  }
  return undefined;
}

export function priceIdForPostEventUpsell(currency: Currency = 'EUR'): string | undefined {
  if (currency === 'XOF' || currency === 'TND') return undefined;
  const currencyEnvName = `STRIPE_PRICE_POST_EVENT_UPSELL_${currency}` as const;
  const currencyValue = process.env[currencyEnvName];
  if (currencyValue) return currencyValue;
  if (currency === 'EUR') return process.env.STRIPE_PRICE_POST_EVENT_UPSELL;
  return undefined;
}
