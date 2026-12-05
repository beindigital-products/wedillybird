import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

describe('câblage SEO des pages marketing et invitation', () => {
  it.each(['pros', 'forfaits-pros', 'legal/terms'])('/%s utilise pageMetadata', (page) => {
    expect(read(`app/[locale]/(marketing)/${page}/page.tsx`)).toMatch(/pageMetadata\(/);
  });

  it('/legal/terms passe la locale à getTranslations (page statique)', () => {
    const src = read('app/[locale]/(marketing)/legal/terms/page.tsx');
    expect(src).toMatch(/setRequestLocale\(locale\)/);
    expect(src).not.toMatch(/getTranslations\('/);
  });

  it('/pros monte le menu mobile pros', () => {
    expect(read('app/[locale]/(marketing)/pros/page.tsx')).toMatch(/<MobileMenu variant="pros"/);
  });

  it.each([
    'app/[locale]/i/[token]/page.tsx',
    'app/[locale]/(public-org)/orgs/[slug]/i/[token]/page.tsx',
  ])('%s expose un aperçu de lien avec les prénoms (SEO-004)', (file) => {
    expect(read(file)).toMatch(/invitationPreviewMetadata\(/);
  });

  it('la page événement n’affiche l’upsell HD que pour un event Premium', () => {
    const src = read('app/[locale]/(app)/events/[eventId]/page.tsx');
    expect(src).toMatch(/event\.planTier === 'premium'/);
    expect(src).toMatch(/getRequestBillingCurrency\(\)/);
    expect(src).not.toMatch(/routePayment\(undefined\)/);
  });

  it('l’accueil ne dérive pas la devise de la langue et reste statique', () => {
    const src = read('app/[locale]/(marketing)/page.tsx');
    expect(src).not.toMatch(/defaultCurrencyForLocale/);
    expect(src).not.toMatch(/getRequestBillingCurrency|headers\(\)|cookies\(\)/);
  });

  it('le sélecteur de langue ne remet plus la devise à zéro', () => {
    expect(read('components/layout/locale-switcher.tsx')).not.toMatch(/clearCurrency/);
  });

  it('/events/new lit ?plan= et /pro/onboarding lit ?plan= et ?billing=', () => {
    expect(read('app/[locale]/(app)/events/new/page.tsx')).toMatch(/parsePlanIntent\(plan/);
    expect(read('app/[locale]/(app)/pro/onboarding/page.tsx')).toMatch(
      /parsePlanIntent\(plan, billing\)/,
    );
  });
});
