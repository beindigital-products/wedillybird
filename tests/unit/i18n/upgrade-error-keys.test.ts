import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * INT-009 : tout code d'erreur renvoyé par les routes de paiement doit avoir une
 * traduction dans chaque langue, sinon la clé brute s'affiche à l'écran.
 */
const LOCALES = ['fr', 'en', 'es', 'it', 'pt', 'de', 'ar'];
const CHECKOUT_CODES = [
  'invalid_input',
  'invalid_plan_price',
  'forbidden',
  'payment_record_failed',
  'stripe_driver_not_configured',
  'plan_not_an_upgrade',
  'event_not_found',
  'network',
  'unknown',
];
const UPSELL_CODES = [
  'invalid_input',
  'forbidden',
  'plan_required',
  'premium_required',
  'already_purchased',
  'invalid_plan_price',
  'stripe_driver_not_configured',
  'network',
  'unknown',
];

describe.each(LOCALES)('messages/%s.json — erreurs de paiement', (locale) => {
  const messages = JSON.parse(readFileSync(`messages/${locale}.json`, 'utf8'));
  it('Upgrade.errors couvre les codes de /api/checkout', () => {
    for (const code of CHECKOUT_CODES) {
      expect(messages.Upgrade.errors[code], `${locale} Upgrade.errors.${code}`).toBeTruthy();
    }
  });
  it('Upgrade.upsell.errors couvre les codes de /api/checkout/upsell', () => {
    for (const code of UPSELL_CODES) {
      expect(
        messages.Upgrade.upsell.errors[code],
        `${locale} Upgrade.upsell.errors.${code}`,
      ).toBeTruthy();
    }
  });
});
