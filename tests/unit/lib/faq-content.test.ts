import { describe, expect, it } from 'vitest';
import fr from '@/messages/fr.json';
import en from '@/messages/en.json';
import { COUPLE_FAQ_KEYS, PRO_FAQ_KEYS } from '@/lib/seo/faq-keys';
import { fillValues, guidePriceValues } from '@/lib/guides/articles';
import { buildLlmsTxt } from '@/lib/seo/llms-txt';

type Items = Record<string, { q: string; a: string }>;
const locales = { fr, en } as const;

// Règle fondateur (2026-12-20) : aucun détail technique ni nom de prestataire
// ou lieu d'hébergement dans les FAQ publiques.
const FORBIDDEN = /convex|stripe|vercel|aws|amazon|indexeddb|francfort|frankfurt|hébergé|hosted/i;

describe('FAQ publiques', () => {
  for (const [locale, messages] of Object.entries(locales)) {
    const sets: [string, Items, readonly string[]][] = [
      ['couples', messages.Landing.faq.items as Items, COUPLE_FAQ_KEYS],
      ['pros', messages.Pros.faq.items as Items, PRO_FAQ_KEYS],
    ];
    for (const [name, items, keys] of sets) {
      it(`${locale} ${name} : chaque clé a une question et une réponse, prix remplis`, () => {
        const values = guidePriceValues(locale);
        for (const key of keys) {
          const item = items[key];
          expect(item, key).toBeDefined();
          expect(item!.q.length).toBeGreaterThan(10);
          expect(item!.a.length).toBeGreaterThan(20);
          expect(fillValues(item!.q + item!.a, values)).not.toMatch(/\{\w+\}/);
        }
      });
      it(`${locale} ${name} : aucun détail technique ni nom de prestataire`, () => {
        for (const key of keys) {
          expect(items[key]!.q + items[key]!.a, key).not.toMatch(FORBIDDEN);
        }
      });
    }
  }

  it('llms.txt reprend les questions des deux FAQ', () => {
    const txt = buildLlmsTxt('https://wedillybird.com');
    for (const key of COUPLE_FAQ_KEYS) {
      expect(txt).toContain((fr.Landing.faq.items as Items)[key]!.q.replace(/\{\w+\}/g, ''));
    }
    expect(txt).not.toMatch(/\{\w+\}/);
    expect(txt).not.toMatch(FORBIDDEN);
  });
});
