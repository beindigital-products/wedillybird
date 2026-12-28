import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import proxy from '@/proxy';

function req(path: string, headers: Record<string, string> = {}) {
  return new NextRequest(`https://wedillybird.com${path}`, {
    headers: { host: 'wedillybird.com', ...headers },
  });
}

function redirectPath(res: Response): string | null {
  const loc = res.headers.get('location');
  return loc ? new URL(loc).pathname : null;
}

describe('proxy — langue automatique', () => {
  it('navigateur anglais sur URL sans préfixe → /en', () => {
    const res = proxy(req('/pricing', { 'accept-language': 'en-US,en;q=0.9' }));
    expect(redirectPath(res)).toBe('/en/pricing');
  });

  it('navigateur français → reste en français (pas de redirection)', () => {
    const res = proxy(req('/pricing', { 'accept-language': 'fr-FR,fr;q=0.9,en;q=0.5' }));
    expect(res.headers.get('location')).toBeNull();
  });

  it('langue non gérée → français par défaut', () => {
    const res = proxy(req('/pricing', { 'accept-language': 'de-DE,de;q=0.9' }));
    expect(res.headers.get('location')).toBeNull();
  });

  it('sans Accept-Language (bots) → français', () => {
    const res = proxy(req('/pricing'));
    expect(res.headers.get('location')).toBeNull();
  });

  it('choix manuel (cookie NEXT_LOCALE=fr) prioritaire sur un navigateur anglais', () => {
    const res = proxy(
      req('/pricing', { 'accept-language': 'en-US,en;q=0.9', cookie: 'NEXT_LOCALE=fr' }),
    );
    expect(res.headers.get('location')).toBeNull();
  });

  it('choix manuel (cookie NEXT_LOCALE=en) prioritaire sur un navigateur français', () => {
    const res = proxy(
      req('/pricing', { 'accept-language': 'fr-FR,fr;q=0.9', cookie: 'NEXT_LOCALE=en' }),
    );
    expect(redirectPath(res)).toBe('/en/pricing');
  });

  it('URL déjà préfixée /en jamais redirigée, même navigateur français', () => {
    const res = proxy(req('/en/pricing', { 'accept-language': 'fr-FR,fr;q=0.9' }));
    expect(res.headers.get('location')).toBeNull();
  });
});
