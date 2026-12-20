import { describe, expect, it } from 'vitest';
import fr from '@/messages/fr.json';
import en from '@/messages/en.json';
import { GUIDES, fillValues, guideBySlug, guidePriceValues } from '@/lib/guides/articles';
import { buildLlmsTxt } from '@/lib/seo/llms-txt';
import sitemap from '@/app/sitemap';

type Article = {
  title: string;
  sections: Record<string, { title: string; paragraphs: string[]; items?: string[] }>;
  faq: Record<string, { q: string; a: string }>;
};

const locales = { fr, en } as const;

describe('guides — contenu', () => {
  for (const [locale, messages] of Object.entries(locales)) {
    const articles = (messages as unknown as { Guides: { articles: Record<string, Article> } })
      .Guides.articles;
    for (const guide of GUIDES) {
      it(`${locale} ${guide.key} : sections, listes et FAQ présentes`, () => {
        const a = articles[guide.key]!;
        expect(a).toBeDefined();
        expect(Object.keys(a.sections)).toEqual([...guide.sections]);
        expect(Object.keys(a.faq)).toEqual([...guide.faq]);
        for (const s of guide.sections) {
          expect(a.sections[s]!.paragraphs.length).toBeGreaterThan(0);
          expect(Boolean(a.sections[s]!.items)).toBe(guide.sectionsWithItems.includes(s));
        }
      });
      it(`${locale} ${guide.key} : aucun montant écrit en dur, tous les {prix} remplis`, () => {
        const values = guidePriceValues(locale);
        const all = JSON.stringify(articles[guide.key]);
        expect(all).not.toMatch(/\d+\s?€|\$\d/);
        expect(fillValues(all, values)).not.toMatch(/\{\w+\}/);
      });
    }
  }
});

describe('guides — prix du catalogue', () => {
  it('formate les prix v3 en euros', () => {
    const v = guidePriceValues('fr');
    expect(v.essential).toMatch(/^49\s€$/u);
    expect(v.single).toMatch(/^79\s€$/u);
    expect(v.studio).toMatch(/^1\s190\s€$/u);
  });
});

describe('guides — référencement', () => {
  it('slugs uniques et résolus', () => {
    const slugs = GUIDES.map((g) => g.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(guideBySlug(s)?.slug).toBe(s);
  });
  it('chaque guide est dans le sitemap, en fr et en en', () => {
    const urls = sitemap().map((e) => e.url);
    for (const g of GUIDES) {
      expect(urls.filter((u) => u.endsWith(`/guides/${g.slug}`))).toHaveLength(2);
    }
  });
  it('llms.txt liste chaque guide avec son titre français', () => {
    const txt = buildLlmsTxt('https://wedillybird.com');
    for (const g of GUIDES) {
      const title = (fr.Guides.articles as Record<string, { title: string }>)[g.key]!.title;
      expect(txt).toContain(`[${title}](https://wedillybird.com/guides/${g.slug})`);
    }
  });
});
