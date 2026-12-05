import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(p, 'utf8');

describe('FON-022 — session expirée dans la facturation pro', () => {
  it('redirige vers /sign-in avec retour, jamais vers /login (404)', () => {
    for (const file of [
      'app/[locale]/(app)/pro/billing/actions.ts',
      'app/[locale]/(app)/pro/billing/page.tsx',
    ]) {
      const src = read(file);
      expect(src).not.toContain('/login');
      expect(src).toContain('/sign-in?next=%2Fpro%2Fbilling');
    }
  });
});

describe('FON-016 — publication au quota atteint', () => {
  it('le hub désactive les deux contrôles de publication et explique pourquoi', () => {
    const hub = read('components/pro/weddings/wedding-hub.tsx');
    expect(hub).toContain("disabled={pending || status === 'archived' || quotaBlocked}");
    expect(hub).toContain('disabled={pending || quotaBlocked}');
    expect(hub).toContain("t('hub.quotaBlocked'");
    expect(hub).toContain('href="/pro/billing"');
    const page = read('app/[locale]/(app)/pro/weddings/[eventId]/page.tsx');
    expect(page).toContain('publishBlocked:');
  });
});

describe('alert() natif banni du back-office pro', () => {
  it.each([
    'components/pro/team-manager.tsx',
    'components/pro/clients/clients-board.tsx',
    'components/pro/quotes/quotes-board.tsx',
    'components/pro/weddings/wedding-hub.tsx',
  ])('%s utilise un toast', (file) => {
    const src = read(file);
    expect(src).not.toMatch(/(^|[^.\w])alert\(/m);
    expect(src).toContain("from '@/components/ui/toast'");
  });
});

describe('A11Y pro', () => {
  it('A11Y-003 : les onglets de /pro/quotes sont dans un tablist', () => {
    expect(read('components/pro/quotes/quotes-board.tsx')).toContain('role="tablist"');
  });

  it('A11Y-007 : une carte prestataire n’est plus un article role="button"', () => {
    const src = read('components/pro/vendors/vendors-board.tsx');
    expect(src).not.toContain('role="button"');
  });

  it('A11Y-012 : plus d’en-tête de tableau vide dans les tableaux pro', () => {
    for (const file of [
      'components/pro/team-manager.tsx',
      'components/pro/clients/clients-board.tsx',
      'components/pro/vendors/vendor-engagements.tsx',
      'components/pro/payments/payments-board.tsx',
      'components/pro/quotes/quotes-board.tsx',
      'components/pro/contracts/contracts-board.tsx',
    ]) {
      expect(read(file)).not.toMatch(/<th className="[^"]*" \/>/);
      expect(read(file)).toContain("tc('rowActions')");
    }
  });

  it('A11Y-008 : le sélecteur de mariage n’a plus d’aria-label qui masque le texte visible', () => {
    expect(read('components/pro/wedding-select.tsx')).not.toContain(
      "aria-label={t('weddingSelect.chooseAria')}",
    );
  });

  it('A11Y-005 : le texte danger du back-office sombre est éclairci', () => {
    for (const file of ['components/pro/pro-sidebar-shell.tsx', 'components/pro/pro-shell.tsx']) {
      expect(read(file)).toContain("'--color-danger-text'");
    }
  });
});

describe('VIS-008 — débordement horizontal mobile', () => {
  it('la colonne unique du shell est minmax(0,1fr)', () => {
    const shell = read('components/pro/pro-sidebar-shell.tsx');
    expect(shell).toContain('grid-cols-[minmax(0,1fr)]');
    expect(shell).toContain('lg:grid-cols-[256px_minmax(0,1fr)]');
  });
});
