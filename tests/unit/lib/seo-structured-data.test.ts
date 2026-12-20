import { describe, expect, it } from 'vitest';
import {
  coupleSoftwareJsonLd,
  faqPageJsonLd,
  jsonLdString,
  organizationJsonLd,
  proSoftwareJsonLd,
  schemaPrice,
  websiteJsonLd,
} from '@/lib/seo/structured-data';
import { buildLlmsTxt } from '@/lib/seo/llms-txt';
import robots, { AI_CRAWLERS, DISALLOWED_PATHS } from '@/app/robots';

describe('schemaPrice', () => {
  it('convertit les unités mineures en décimal schema.org', () => {
    expect(schemaPrice(4900)).toBe('49.00');
    expect(schemaPrice(119000)).toBe('1190.00');
  });
});

describe('offre couples', () => {
  const ld = coupleSoftwareJsonLd('fr', {
    name: 'n',
    description: 'd',
    planName: (t) => t,
    planDescription: (t, g) => `${t}:${g}`,
  });
  it('reprend les prix TTC v3 du catalogue', () => {
    expect(ld.offers.offers.map((o) => o.price)).toEqual(['49.00', '89.00', '149.00']);
    expect(ld.offers.lowPrice).toBe('49.00');
    expect(ld.offers.highPrice).toBe('149.00');
    expect(ld.offers.offers.every((o) => o.priceSpecification.valueAddedTaxIncluded)).toBe(true);
  });
  it('porte les plafonds d’invités', () => {
    expect(ld.offers.offers.map((o) => o.description)).toEqual([
      'essential:120',
      'signature:250',
      'premium:400',
    ]);
  });
});

describe('offre wedding planners', () => {
  const ld = proSoftwareJsonLd('en', {
    name: 'n',
    description: 'd',
    packName: (_p, c) => `${c}`,
    packDescription: () => 'x',
    studioName: 'Studio',
    studioDescription: (w) => `${w}`,
  });
  it('reprend les prix HT v3 (crédits + Studio annuel)', () => {
    expect(ld.offers.offers.map((o) => o.price)).toEqual(['79.00', '349.00', '749.00', '1190.00']);
    expect(ld.offers.offers.every((o) => !o.priceSpecification.valueAddedTaxIncluded)).toBe(true);
    expect(ld.url).toBe('https://wedillybird.com/en/pros');
  });
});

describe('entités et FAQ', () => {
  it('relie le site à l’organisation', () => {
    expect(websiteJsonLd('fr', 'd').publisher['@id']).toBe(organizationJsonLd('d')['@id']);
  });
  it('construit une FAQPage', () => {
    const ld = faqPageJsonLd([{ question: 'Q', answer: 'A' }]);
    expect(ld.mainEntity[0]).toEqual({
      '@type': 'Question',
      name: 'Q',
      acceptedAnswer: { '@type': 'Answer', text: 'A' },
    });
  });
  it('échappe `<` pour ne pas fermer la balise script', () => {
    expect(jsonLdString({ a: '</script>' })).not.toContain('</script>');
  });
});

describe('llms.txt', () => {
  const txt = buildLlmsTxt('https://wedillybird.com');
  it('donne les prix v3 tirés du catalogue', () => {
    for (const s of [
      '49 € TTC',
      '89 € TTC',
      '149 € TTC',
      '79 € HT',
      '349 € HT',
      '749 € HT',
      '1 190 € HT',
    ]) {
      expect(txt).toContain(s);
    }
  });
  it('ne mentionne ni les anciennes formules ni le programme fondateurs', () => {
    expect(txt).not.toMatch(/Starter|Business|fondateur/i);
  });
});

describe('robots — moteurs IA', () => {
  it('autorise les robots IA avec les mêmes interdictions que `*`', () => {
    const rules = robots().rules;
    const list = Array.isArray(rules) ? rules : [rules];
    const ai = list.find((r) => Array.isArray(r.userAgent) && r.userAgent.includes('GPTBot'));
    expect(ai?.allow).toBe('/');
    expect(ai?.disallow).toEqual([...DISALLOWED_PATHS]);
    expect(AI_CRAWLERS).toContain('OAI-SearchBot');
    expect(AI_CRAWLERS).toContain('PerplexityBot');
    expect(AI_CRAWLERS).toContain('Claude-SearchBot');
  });
});
