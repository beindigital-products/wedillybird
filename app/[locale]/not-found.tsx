import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { WedillybirdLogo } from '@/components/brand/wedillybird-logo';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';

/**
 * Page 404 de marque (VIS-007 / INT-013 / SEO-007).
 *
 * Rendue dans le layout de locale : `<html lang dir>`, polices, thème clair
 * « mariage éditorial » et bandeaux sont donc hérités, et le texte suit la
 * langue de l'URL. Remplace la 404 brute de Next.js (anglais, noire en mode
 * sombre OS, sans navigation). Next injecte `noindex` et répond en 404.
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('NotFound');
  return { title: t('title') };
}

export default async function LocaleNotFound() {
  const t = await getTranslations('NotFound');
  const tCommon = await getTranslations('Common');

  return (
    <>
      <header className="border-b border-[color:var(--color-border)] bg-[color:var(--color-ivory-50)]">
        <div className="container-page flex items-center py-4">
          <Link
            href="/"
            className="focus-ring inline-flex items-center"
            aria-label={tCommon('appName')}
          >
            <WedillybirdLogo />
          </Link>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="paper-grain container-page flex flex-1 flex-col items-center justify-center gap-6 py-24 text-center"
      >
        <span className="font-mono text-[11px] tracking-[0.32em] text-[color:var(--color-gold-700)] uppercase">
          {t('eyebrow')}
        </span>
        <h1
          className="font-display max-w-xl text-balance italic"
          style={{
            fontSize: 'clamp(2.25rem, 6vw, 4rem)',
            lineHeight: 1,
            letterSpacing: '-0.025em',
            color: 'var(--color-ink-900)',
          }}
        >
          {t('title')}
        </h1>
        <p className="max-w-md text-base leading-relaxed text-[color:var(--color-ink-700)]">
          {t('body')}
        </p>
        <div className="mt-2 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
          <Link href="/" className={cn(buttonVariants({ variant: 'primary', size: 'lg' }))}>
            {t('home')}
          </Link>
          <Link href="/demo" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }))}>
            {t('demo')}
          </Link>
        </div>
        <Link
          href="/contact"
          className="focus-ring text-sm text-[color:var(--color-ink-700)] underline underline-offset-4 hover:text-[color:var(--color-blush-700)]"
        >
          {t('contact')}
        </Link>
      </main>
    </>
  );
}
