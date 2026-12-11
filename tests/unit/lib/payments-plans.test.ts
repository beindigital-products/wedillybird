import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  PLANS,
  PLAN_GUEST_CAPS,
  POST_EVENT_UPSELL,
  computeGalleryExpiresAt,
  computeGalleryExpiresAtAfterUpsell,
  formatAmount,
  getGalleryRetentionDays,
  getPlanPrice,
  getUpsellPrice,
  isCurrency,
  isPaidPlan,
  priceIdForPlan,
  priceIdForPostEventUpsell,
} from '@/lib/payments/plans';

describe('payments/plans — canonical grid v3', () => {
  it('exposes essential, signature and premium (Prestige) plans only (no free tier)', () => {
    expect(PLANS.essential.tier).toBe('essential');
    expect(PLANS.signature.tier).toBe('signature');
    expect(PLANS.premium.tier).toBe('premium');
    expect(Object.keys(PLANS).sort()).toEqual(['essential', 'premium', 'signature']);
  });

  it('matches the canonical grid: 49 € essential, 89 € signature, 149 € prestige', () => {
    expect(PLANS.essential.prices.EUR).toBe(4900);
    expect(PLANS.signature.prices.EUR).toBe(8900);
    expect(PLANS.premium.prices.EUR).toBe(14900);
  });

  it('USD market prices stay above the converted EUR price', () => {
    expect(PLANS.essential.prices.USD).toBe(5900);
    expect(PLANS.signature.prices.USD).toBe(9900);
    expect(PLANS.premium.prices.USD).toBe(16900);
  });

  it('guest caps: 120 / 250 / 400', () => {
    expect(PLAN_GUEST_CAPS).toEqual({ essential: 120, signature: 250, premium: 400 });
  });

  it('post-event upsell is +29 € for 5 years of retention', () => {
    expect(POST_EVENT_UPSELL.prices.EUR).toBe(2900);
    expect(POST_EVENT_UPSELL.galleryRetentionDays).toBe(5 * 365);
  });

  it('each plan is cheaper than the next across all currencies', () => {
    for (const currency of ['EUR', 'USD', 'XOF', 'MAD', 'TND'] as const) {
      expect(PLANS.essential.prices[currency]).toBeLessThan(PLANS.signature.prices[currency]);
      expect(PLANS.signature.prices[currency]).toBeLessThan(PLANS.premium.prices[currency]);
    }
  });

  it('each plan includes every feature of the plan below', () => {
    for (const key of PLANS.essential.featureKeys) {
      expect(PLANS.signature.featureKeys).toContain(key);
    }
    for (const key of PLANS.signature.featureKeys) {
      expect(PLANS.premium.featureKeys).toContain(key);
    }
    expect(PLANS.essential.featureKeys).not.toContain('cinematicInvitation');
    expect(PLANS.signature.featureKeys).toContain('cinematicInvitation');
    expect(PLANS.signature.featureKeys).not.toContain('faceSearch');
  });

  it('isPaidPlan rejects free + only accepts the three paid plans', () => {
    expect(isPaidPlan('essential')).toBe(true);
    expect(isPaidPlan('signature')).toBe(true);
    expect(isPaidPlan('premium')).toBe(true);
    expect(isPaidPlan('free')).toBe(false);
    expect(isPaidPlan('garbage')).toBe(false);
  });

  it('isCurrency only accepts supported currencies', () => {
    expect(isCurrency('EUR')).toBe(true);
    expect(isCurrency('USD')).toBe(true);
    expect(isCurrency('XOF')).toBe(true);
    expect(isCurrency('MAD')).toBe(true);
    expect(isCurrency('TND')).toBe(true);
    expect(isCurrency('GBP')).toBe(false);
    expect(isCurrency('')).toBe(false);
  });

  it('getPlanPrice + getUpsellPrice read from the catalog', () => {
    expect(getPlanPrice('essential', 'EUR')).toBe(PLANS.essential.prices.EUR);
    expect(getPlanPrice('signature', 'USD')).toBe(9900);
    expect(getUpsellPrice('EUR')).toBe(POST_EVENT_UPSELL.prices.EUR);
  });

  it('gallery retention: Essentiel and Signature without gallery, Prestige J+365', () => {
    expect(getGalleryRetentionDays('essential')).toBe(0);
    expect(getGalleryRetentionDays('signature')).toBe(0);
    expect(getGalleryRetentionDays('premium')).toBe(365);
  });

  it('computeGalleryExpiresAt adds the retention window to the event date', () => {
    const eventDate = Date.parse('2026-06-15T12:00:00Z');
    const MS_PER_DAY = 86_400_000;
    expect(computeGalleryExpiresAt(eventDate, 'essential')).toBeUndefined();
    expect(computeGalleryExpiresAt(eventDate, 'signature')).toBeUndefined();
    expect(computeGalleryExpiresAt(eventDate, 'premium')).toBe(eventDate + 365 * MS_PER_DAY);
    expect(computeGalleryExpiresAtAfterUpsell(eventDate)).toBe(eventDate + 5 * 365 * MS_PER_DAY);
  });

  it('formatAmount divides by minor units and outputs locale-aware string', () => {
    expect(formatAmount(1900, 'EUR')).toMatch(/19,00/);
    expect(formatAmount(4900, 'EUR')).toMatch(/49,00/);
    expect(formatAmount(40000, 'TND')).toMatch(/40,000/); // TND uses millimes
  });
});

describe('priceIdForPlan / priceIdForPostEventUpsell — env v3', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    for (const key of Object.keys(process.env)) {
      if (key.startsWith('STRIPE_PRICE_')) delete process.env[key];
    }
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it('reads STRIPE_PRICE_V3_<PLAN>_<CURRENCY>', () => {
    process.env.STRIPE_PRICE_V3_ESSENTIAL_EUR = 'price_essential_EUR';
    process.env.STRIPE_PRICE_V3_SIGNATURE_USD = 'price_signature_USD';
    process.env.STRIPE_PRICE_V3_PREMIUM_MAD = 'price_premium_MAD';
    expect(priceIdForPlan('essential')).toBe('price_essential_EUR');
    expect(priceIdForPlan('signature', 'USD')).toBe('price_signature_USD');
    expect(priceIdForPlan('premium', 'MAD')).toBe('price_premium_MAD');
  });

  it('never reads the v2 env vars, which point at the old 29 / 59 € prices', () => {
    process.env.STRIPE_PRICE_ESSENTIAL = 'price_v2';
    process.env.STRIPE_PRICE_ESSENTIAL_EUR = 'price_v2_eur';
    process.env.STRIPE_PRICE_PREMIUM = 'price_v2_premium';
    expect(priceIdForPlan('essential', 'EUR')).toBeUndefined();
    expect(priceIdForPlan('premium', 'EUR')).toBeUndefined();
  });

  it('TND and XOF are never settled through Stripe', () => {
    process.env.STRIPE_PRICE_V3_ESSENTIAL_TND = 'price_should_be_ignored';
    process.env.STRIPE_PRICE_V3_ESSENTIAL_XOF = 'price_should_be_ignored';
    expect(priceIdForPlan('essential', 'TND')).toBeUndefined();
    expect(priceIdForPlan('essential', 'XOF')).toBeUndefined();
  });

  it('post-event upsell reads only the v3 env vars', () => {
    process.env.STRIPE_PRICE_POST_EVENT_UPSELL = 'price_v2';
    expect(priceIdForPostEventUpsell()).toBeUndefined();
    process.env.STRIPE_PRICE_V3_POST_EVENT_UPSELL_EUR = 'price_upsell_EUR';
    process.env.STRIPE_PRICE_V3_POST_EVENT_UPSELL_MAD = 'price_upsell_MAD';
    expect(priceIdForPostEventUpsell()).toBe('price_upsell_EUR');
    expect(priceIdForPostEventUpsell('MAD')).toBe('price_upsell_MAD');
    expect(priceIdForPostEventUpsell('XOF')).toBeUndefined();
    expect(priceIdForPostEventUpsell('TND')).toBeUndefined();
  });
});

describe('formatAmount — mise en forme selon la langue, devise inchangée (FON-019)', () => {
  it('euros en anglais : €29.00 (pas « 29,00 € »)', async () => {
    const { formatAmount } = await import('@/lib/payments/plans');
    expect(formatAmount(2900, 'EUR', 'en')).toBe('€29.00');
  });
  it('euros en français : 29,00 €', async () => {
    const { formatAmount } = await import('@/lib/payments/plans');
    expect(formatAmount(2900, 'EUR', 'fr').replace(/\s/g, ' ')).toBe('29,00 €');
  });
  it('dollars en français : la devise reste USD', async () => {
    const { formatAmount } = await import('@/lib/payments/plans');
    expect(formatAmount(4000, 'USD', 'fr')).toMatch(/40,00.*\$|\$.*40/);
  });
  it('sans langue : comportement historique inchangé', async () => {
    const { formatAmount } = await import('@/lib/payments/plans');
    expect(formatAmount(4000, 'USD')).toBe('$40.00');
  });
});

describe('priceFontSizeClamp — bornes exactes (mutant survivant de la revue senior)', () => {
  it('8 caractères restent « grands », 9 passent à l’échelle moyenne', async () => {
    const { priceFontSizeClamp } = await import('@/lib/payments/plans');
    expect(priceFontSizeClamp('12345678')).toBe('clamp(2.75rem, 5vw, 3.75rem)');
    expect(priceFontSizeClamp('123456789')).toBe('clamp(2rem, 3.6vw, 2.75rem)');
    expect(priceFontSizeClamp('12345678', 'card-compact')).toBe('clamp(2.5rem, 4vw, 3.25rem)');
    expect(priceFontSizeClamp('123456789', 'card-compact')).toBe('clamp(1.85rem, 3vw, 2.5rem)');
  });
  it('11 caractères restent à l’échelle moyenne, 12 passent à la petite', async () => {
    const { priceFontSizeClamp } = await import('@/lib/payments/plans');
    expect(priceFontSizeClamp('12345678901')).toBe('clamp(2rem, 3.6vw, 2.75rem)');
    expect(priceFontSizeClamp('123456789012')).toBe('clamp(1.5rem, 2.8vw, 2rem)');
    expect(priceFontSizeClamp('12345678901', 'card-compact')).toBe('clamp(1.85rem, 3vw, 2.5rem)');
    expect(priceFontSizeClamp('123456789012', 'card-compact')).toBe(
      'clamp(1.4rem, 2.4vw, 1.85rem)',
    );
  });
});

describe('formatHeadlineAmount — prix d’affiche', () => {
  it('retire les décimales d’un montant rond', async () => {
    const { formatHeadlineAmount } = await import('../../../lib/payments/plans');
    expect(formatHeadlineAmount(7900, 'EUR', 'fr').replace(/\s/g, ' ')).toBe('79 €');
    expect(formatHeadlineAmount(7900, 'USD', 'en')).toMatch(/\$79$/);
  });

  it('garde les centimes quand il y en a', async () => {
    const { formatHeadlineAmount } = await import('../../../lib/payments/plans');
    expect(formatHeadlineAmount(7950, 'EUR', 'fr').replace(/\s/g, ' ')).toBe('79,50 €');
  });
});
