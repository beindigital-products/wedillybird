import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createTranslator } from 'next-intl';

/**
 * FON-011 : l'Essentiel est SANS galerie partagée (grille canonique). Plus aucun
 * texte client ne promet « galerie 30 jours » ; les messages à pluriel gèrent 0.
 */
const LOCALES = ['fr', 'en', 'es', 'it', 'pt', 'de', 'ar'] as const;
const THIRTY_DAYS = /30[\s-]?(jours|days?|Tage|días|giorni|dias)|30 يومًا/i;

describe.each(LOCALES)('messages/%s.json — Essentiel sans galerie', (locale) => {
  const m = JSON.parse(readFileSync(`messages/${locale}.json`, 'utf8'));

  it('les CGV ne promettent plus de galerie 30 jours à l’Essentiel', () => {
    expect(m.Legal.terms.article4Body).not.toMatch(THIRTY_DAYS);
  });

  it('les libellés de rétention affichent un texte dédié pour 0 jour', () => {
    for (const raw of [m.Upgrade.galleryRetention, m.Plans.retentionShort]) {
      const t = createTranslator({ locale, messages: { retention: raw } });
      const out = t('retention', { days: 0 });
      expect(out).not.toMatch(/\b0\b|٠/);
      expect(out.length).toBeGreaterThan(5);
      expect(t('retention', { days: 180 })).toMatch(/180/);
    }
  });
});

/** Les messages de prix reçoivent leurs montants en paramètres (FON-006/013) : ICU valide partout. */
describe.each(LOCALES)('messages/%s.json — montants passés en paramètres', (locale) => {
  const m = JSON.parse(readFileSync(`messages/${locale}.json`, 'utf8'));
  const t = createTranslator({ locale, messages: m });

  it('Plans.pro / Pros.pricing / forfaits-pros : aucun montant en dur, le paramètre est rendu', () => {
    const amount = 'AMT123';
    const checks: Array<[string, Record<string, string>]> = [
      ['Plans.pro.addons', { amount }],
      ['Plans.pro.overflow.whatsapp', { price: amount }],
      ['Plans.pro.overflow.guests', { price: amount }],
      ['Plans.pro.overflow.storage', { price: amount }],
      ['Plans.pro.overflow.event', { price: amount }],
      ['Pros.pricing.addons.hdUpsell.price', { amount }],
      ['Pros.pricing.addons.concurrentEvent.price', { amount }],
      ['Pros.pricing.overages.message.price', { amount }],
      ['Pros.pricing.overages.guest.price', { amount }],
      ['Pros.pricing.overages.storage.price', { amount }],
      ['Landing.forfaitsPros.faq.q2Body', { price: amount }],
      ['Upgrade.upgradeRemaining', { paid: amount, amount, total: amount }],
    ];
    for (const [key, vars] of checks) {
      const out = t(key as never, vars as never) as string;
      expect(out, `${locale} ${key}`).toContain(amount);
      expect(out, `${locale} ${key}`).not.toMatch(/\d\s?€|€\s?\d|\$\s?\d/);
    }
  });

  it('VIS-010 : plus de prix de siège supplémentaire dans la ligne d’options', () => {
    expect(t('Plans.pro.addons' as never, { amount: 'AMT123' } as never) as string).not.toMatch(
      /seat|siège|Sitz|asiento|postazione|lugar|مقعد/i,
    );
  });
});
