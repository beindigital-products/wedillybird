import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { ArrowRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { pageMetadata } from '@/lib/seo/alternates';
import { GUIDES } from '@/lib/guides/articles';
import { GuidesHeader } from '@/components/guides/guides-header';
import { LandingFooterRich } from '@/components/landing/footer-rich';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Guides.index' });
  return pageMetadata({
    locale,
    path: '/guides',
    title: t('metaTitle'),
    description: t('description'),
  });
}

/** Liste des guides : une carte par article, mariés d'abord, planners ensuite. */
export default async function GuidesIndexPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('Guides');

  return (
    <>
      <GuidesHeader backHref="/" backLabel={t('index.home')} />

      <main id="main-content" className="flex-1 py-16 lg:py-24" tabIndex={-1}>
        <div className="container-page flex flex-col gap-14">
          <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
            <span className="mb-4 font-mono text-[11px] tracking-[0.32em] text-[color:var(--color-gold-700)] uppercase">
              {t('index.eyebrow')}
            </span>
            <h1 className="font-display text-4xl leading-tight text-balance text-[color:var(--color-ink-900)] lg:text-5xl">
              {t('index.title')}
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-[color:var(--color-ink-500)]">
              {t('index.intro')}
            </p>
          </div>

          <ul className="mx-auto grid w-full max-w-4xl gap-6 sm:grid-cols-2">
            {GUIDES.map((guide) => (
              <li key={guide.key}>
                <Link
                  href={`/guides/${guide.slug}` as never}
                  className="focus-ring group flex h-full flex-col gap-4 rounded-2xl border border-[color:var(--color-border)] bg-white p-7 shadow-[var(--shadow-soft)] transition-shadow hover:shadow-[var(--shadow-lifted)]"
                >
                  <span className="font-mono text-[10px] tracking-[0.24em] text-[color:var(--color-gold-700)] uppercase">
                    {t(`index.audience.${guide.audience}`)}
                  </span>
                  <h2 className="font-display text-2xl leading-snug text-balance text-[color:var(--color-ink-900)]">
                    {t(`articles.${guide.key}.title`)}
                  </h2>
                  <p className="flex-1 leading-relaxed text-[color:var(--color-ink-500)]">
                    {t(`articles.${guide.key}.description`)}
                  </p>
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-[color:var(--color-ink-900)]">
                    {t('index.readMore')}
                    <ArrowRight
                      className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                      aria-hidden
                    />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </main>

      <LandingFooterRich />
    </>
  );
}
