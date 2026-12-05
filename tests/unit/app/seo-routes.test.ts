import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import sitemap from '@/app/sitemap';
import robots from '@/app/robots';
import manifest from '@/app/manifest';

describe('sitemap (SEO-006)', () => {
  const entries = sitemap();
  it('contient /legal/mentions dans les 7 langues', () => {
    expect(entries.filter((e) => e.url.endsWith('/legal/mentions'))).toHaveLength(7);
  });
  it('déclare x-default vers la version française pour chaque entrée', () => {
    for (const e of entries) {
      const languages = e.alternates?.languages as Record<string, string> | undefined;
      expect(languages?.['x-default']).toBeDefined();
      expect(languages?.['x-default']).not.toMatch(/\/(en|es|it|pt|de|ar)(\/|$)/);
    }
  });
});

describe('robots (SEO-009)', () => {
  it('ne bloque pas les pages qui portent noindex', () => {
    const rules = robots().rules;
    const rule = Array.isArray(rules) ? rules[0]! : rules;
    const disallow = ([] as string[]).concat(rule.disallow ?? []);
    for (const path of ['/i/', '/sign-in', '/sign-up', '/verify', '/pay/']) {
      expect(disallow).not.toContain(path);
    }
    expect(disallow).toContain('/api/');
  });
});

describe('manifest (PERF-008)', () => {
  it('ne référence que des icônes présentes dans public/', () => {
    for (const icon of manifest().icons ?? []) {
      expect(existsSync(resolve(__dirname, '..', '..', '..', 'public', icon.src.slice(1)))).toBe(
        true,
      );
    }
  });
});
