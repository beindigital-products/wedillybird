import { describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server.js';

// Le middleware next-intl n'est pas chargeable sous vitest : on le remplace par
// un passe-plat, seul le rewrite d'agence est sous test.
vi.mock('next-intl/middleware', () => ({
  default: () => () => NextResponse.next(),
}));

import proxy from '@/proxy';
import { orgRewritePathname } from '@/lib/subdomain/rewrite-path';

const LOCALES = ['fr', 'en', 'es', 'it', 'pt', 'de', 'ar'];

describe('orgRewritePathname (FON-007)', () => {
  it('ajoute la langue par défaut quand le chemin n’en porte pas', () => {
    expect(orgRewritePathname('/event/mon-mariage', 'agence', LOCALES, 'fr')).toBe(
      '/fr/orgs/agence/event/mon-mariage',
    );
  });

  it('la racine du sous-domaine devient la page d’accueil de l’agence', () => {
    expect(orgRewritePathname('/', 'agence', LOCALES, 'fr')).toBe('/fr/orgs/agence');
  });

  it('conserve une langue explicite', () => {
    expect(orgRewritePathname('/en/event/x', 'agence', LOCALES, 'fr')).toBe(
      '/en/orgs/agence/event/x',
    );
    expect(orgRewritePathname('/de', 'agence', LOCALES, 'fr')).toBe('/de/orgs/agence');
  });

  it('ne prend pas un segment de deux lettres inconnu pour une langue', () => {
    expect(orgRewritePathname('/ab/event/x', 'agence', LOCALES, 'fr')).toBe(
      '/fr/orgs/agence/ab/event/x',
    );
  });
});

function reqFor(url: string, host?: string): NextRequest {
  return new NextRequest(url, host ? { headers: { host } } : undefined);
}

describe('proxy — réécriture marque blanche', () => {
  it('sous-domaine d’agence : réécrit vers /fr/orgs/<slug>/…', () => {
    const res = proxy(reqFor('https://tuum.wedillybird.com/event/foo', 'tuum.wedillybird.com'));
    expect(res.headers.get('x-middleware-rewrite')).toContain('/fr/orgs/tuum/event/foo');
    expect(res.headers.get('x-org-slug')).toBe('tuum');
  });

  it('racine du sous-domaine : /fr/orgs/<slug> (une page existe)', () => {
    const res = proxy(reqFor('https://tuum.wedillybird.com/', 'tuum.wedillybird.com'));
    expect(res.headers.get('x-middleware-rewrite')).toMatch(/\/fr\/orgs\/tuum$/);
  });

  it('?orgPreview=<slug> en local : langue par défaut incluse', () => {
    const res = proxy(
      reqFor('http://localhost:3000/event/foo?orgPreview=gating-pro-org', 'localhost:3000'),
    );
    expect(res.headers.get('x-middleware-rewrite')).toContain('/fr/orgs/gating-pro-org/event/foo');
  });

  it('?orgPreview est ignoré hors localhost', () => {
    const res = proxy(reqFor('https://wedillybird.com/event/foo?orgPreview=x', 'wedillybird.com'));
    expect(res.headers.get('x-middleware-rewrite') ?? '').not.toContain('/orgs/x');
  });

  it('sous-domaines système et *.vercel.app : jamais réécrits vers une agence', () => {
    for (const host of ['www.wedillybird.com', 'api.wedillybird.com', 'foo-bar.vercel.app']) {
      const res = proxy(reqFor(`https://${host}/`, host));
      expect(res.headers.get('x-org-slug')).toBeNull();
    }
  });
});
