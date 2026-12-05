import { describe, expect, it } from 'vitest';
import {
  localizedPath,
  pageAlternates,
  pageMetadata,
  stripBrandSuffix,
  invitationPreviewMetadata,
} from '@/lib/seo/alternates';

describe('localizedPath', () => {
  it('omet le préfixe pour la locale par défaut', () => {
    expect(localizedPath('fr', '/pros')).toBe('/pros');
    expect(localizedPath('fr', '/')).toBe('/');
  });
  it('préfixe les autres locales', () => {
    expect(localizedPath('en', '/pros')).toBe('/en/pros');
    expect(localizedPath('ar', '/')).toBe('/ar');
  });
});

describe('pageAlternates (SEO-001 / SEO-002)', () => {
  it('canonical = URL de la langue courante, pas la version française', () => {
    expect(pageAlternates('en', '/pros').canonical).toBe('/en/pros');
    expect(pageAlternates('fr', '/pros').canonical).toBe('/pros');
  });
  it('hreflang pour les 7 langues + x-default vers le français', () => {
    const { languages } = pageAlternates('de', '/faq');
    expect(Object.keys(languages).sort()).toEqual(
      ['ar', 'de', 'en', 'es', 'fr', 'it', 'pt', 'x-default'].sort(),
    );
    expect(languages['x-default']).toBe('/faq');
    expect(languages.ar).toBe('/ar/faq');
    expect(languages.fr).toBe('/faq');
  });
  it('accueil : fr = « / », autres = /<locale>', () => {
    const { languages } = pageAlternates('fr', '/');
    expect(languages.en).toBe('/en');
    expect(languages['x-default']).toBe('/');
  });
});

describe('stripBrandSuffix (SEO-005)', () => {
  it('retire le suffixe de marque déjà présent dans le titre', () => {
    expect(stripBrandSuffix('FAQ — Wedillybird')).toBe('FAQ');
    expect(stripBrandSuffix('FAQ - Wedillybird')).toBe('FAQ');
    expect(stripBrandSuffix('FAQ · Wedillybird')).toBe('FAQ');
  });
  it('laisse les autres titres intacts', () => {
    expect(stripBrandSuffix('Contact')).toBe('Contact');
    expect(stripBrandSuffix('Wedillybird — Invitations mariage')).toBe(
      'Wedillybird — Invitations mariage',
    );
  });
});

describe('pageMetadata', () => {
  it('assemble title sans doublon de marque, canonical, og:url localisée, images', () => {
    const m = pageMetadata({
      locale: 'en',
      path: '/guide',
      title: 'Guide — Wedillybird',
      description: 'desc',
    });
    expect(m.title).toBe('Guide');
    expect(m.alternates?.canonical).toBe('/en/guide');
    expect(m.openGraph?.url).toContain('/en/guide');
    expect((m.openGraph as { images?: unknown[] }).images?.length).toBeGreaterThan(0);
    expect(m.robots).toBeUndefined();
  });
  it('noindex quand demandé', () => {
    const m = pageMetadata({
      locale: 'fr',
      path: '/pay/merci',
      title: 'Merci',
      description: 'd',
      noindex: true,
    });
    expect(m.robots).toMatchObject({ index: false });
  });
});

describe('invitationPreviewMetadata (SEO-004)', () => {
  it('og:title avec les prénoms du couple, noindex conservé', () => {
    const m = invitationPreviewMetadata({
      locale: 'fr',
      partnerA: 'Sarah',
      partnerB: 'Marc',
      title: 'Sarah & Marc vous invitent',
      description: 'Découvrez leur invitation.',
    });
    expect(m.title).toBe('Sarah & Marc vous invitent');
    expect((m.openGraph as { title?: string }).title).toBe('Sarah & Marc vous invitent');
    expect(m.robots).toMatchObject({ index: false });
    expect((m.openGraph as { images?: unknown[] }).images?.length).toBeGreaterThan(0);
  });
});
