import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { ArrowRight, Check } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { pageMetadata } from '@/lib/seo/alternates';
import {
  GUIDES,
  fillValues,
  guideByKey,
  guideBySlug,
  guidePriceValues,
} from '@/lib/guides/articles';
import {
  absoluteUrl,
  articleJsonLd,
  breadcrumbJsonLd,
  faqPageJsonLd,
  jsonLdString,
} from '@/lib/seo/structured-data';
import { toIntlTag } from '@/lib/i18n/locale-tags';
import { buttonVariants } from '@/components/ui/button';
import { GuidesHeader } from '@/components/guides/guides-header';
import { LandingFooterRich } from '@/components/landing/footer-rich';

type Params = Promise<{ locale: string; slug: string }>;

// Seuls les guides connus existent : tout autre slug répond 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => GUIDES.map((g) => ({ locale, slug: g.slug })));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  const guide = guideBySlug(slug);
  if (!guide) return {};
  const t = await getTranslations({ locale, namespace: `Guides.articles.${guide.key}` });
  const base = pageMetadata({
    locale,
    path: `/guides/${guide.slug}`,
    title: t('metaTitle'),
    description: t('description'),
  });
  return {
    ...base,
    openGraph: {
      ...base.openGraph,
      type: 'article',
      publishedTime: guide.updated,
      modifiedTime: guide.updated,
    },
  };
}

/**
 * Article de guide : titre, chapô, sections, FAQ, appel à l'action et guides
 * liés. JSON-LD Article + FAQPage + BreadcrumbList, rendu serveur et statique.
 */
export default async function GuidePage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  const guide = guideBySlug(slug);
  if (!guide) notFound();
  setRequestLocale(locale);

  const t = await getTranslations('Guides');
  const prefix = `articles.${guide.key}` as const;
  const values = guidePriceValues(locale);
  const text = (key: string) => fillValues(t.raw(`${prefix}.${key}`) as string, values);
  const list = (key: string) =>
    (t.raw(`${prefix}.${key}`) as string[]).map((s) => fillValues(s, values));

  const path = `/guides/${guide.slug}`;
  const url = absoluteUrl(locale, path);
  const updated = new Intl.DateTimeFormat(toIntlTag(locale), { dateStyle: 'long' }).format(
    new Date(`${guide.updated}T12:00:00Z`),
  );
  const faq = guide.faq.map((q) => ({
    question: text(`faq.${q}.q`),
    answer: text(`faq.${q}.a`),
  }));

  const pageLd = [
    articleJsonLd({
      url,
      headline: text('title'),
      description: text('description'),
      datePublished: guide.updated,
      dateModified: guide.updated,
      inLanguage: locale,
    }),
    faqPageJsonLd(faq),
    breadcrumbJsonLd([
      { name: t('index.home'), url: absoluteUrl(locale, '/') },
      { name: t('index.eyebrow'), url: absoluteUrl(locale, '/guides') },
      { name: text('title'), url },
    ]),
  ];

  const ctaHref = guide.audience === 'pros' ? '/pros' : '/sign-up';

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(pageLd) }}
      />
      <GuidesHeader backHref="/guides" backLabel={t('index.back')} />

      <main id="main-content" className="flex-1 py-14 lg:py-20" tabIndex={-1}>
        <article className="container-page mx-auto flex max-w-2xl flex-col gap-12">
          <header className="flex flex-col gap-5">
            <nav aria-label="Breadcrumb">
              <ol className="flex flex-wrap items-center gap-2 font-mono text-[10px] tracking-[0.24em] text-[color:var(--color-ink-500)] uppercase">
                <li>
                  <Link href="/guides" className="hover:text-[color:var(--color-ink-900)]">
                    {t('index.eyebrow')}
                  </Link>
                </li>
                <li aria-hidden>·</li>
                <li className="text-[color:var(--color-gold-700)]">
                  {t(`index.audience.${guide.audience}`)}
                </li>
              </ol>
            </nav>
            <h1 className="font-display text-4xl leading-tight text-balance text-[color:var(--color-ink-900)] lg:text-5xl">
              {text('title')}
            </h1>
            <p className="text-lg leading-relaxed text-[color:var(--color-ink-700)]">
              {text('lede')}
            </p>
            <p className="text-sm text-[color:var(--color-ink-500)]">
              {t('index.updatedOn', { date: updated })} ·{' '}
              {t('index.readingTime', { minutes: guide.readingMinutes })}
            </p>
          </header>

          {guide.sections.map((s) => (
            <section key={s} className="flex flex-col gap-4">
              <h2 className="font-display text-2xl leading-snug text-[color:var(--color-ink-900)] lg:text-3xl">
                {text(`sections.${s}.title`)}
              </h2>
              {list(`sections.${s}.paragraphs`).map((p, i) => (
                <p key={i} className="leading-relaxed text-[color:var(--color-ink-700)]">
                  {p}
                </p>
              ))}
              {guide.sectionsWithItems.includes(s) ? (
                <ul className="flex flex-col gap-3">
                  {list(`sections.${s}.items`).map((item, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <Check
                        className="mt-1 h-4 w-4 shrink-0 text-[color:var(--color-blush-500)]"
                        strokeWidth={2.5}
                        aria-hidden
                      />
                      <span className="leading-relaxed text-[color:var(--color-ink-700)]">
                        {item}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}

          <section className="flex flex-col gap-5">
            <h2 className="font-display text-2xl leading-snug text-[color:var(--color-ink-900)] lg:text-3xl">
              {t('index.faqTitle')}
            </h2>
            <dl className="flex flex-col divide-y divide-[color:var(--color-border)] rounded-2xl border border-[color:var(--color-border)] bg-white">
              {faq.map((item) => (
                <div key={item.question} className="flex flex-col gap-2 p-6">
                  <dt className="font-medium text-[color:var(--color-ink-900)]">{item.question}</dt>
                  <dd className="leading-relaxed text-[color:var(--color-ink-700)]">
                    {item.answer}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <aside className="flex flex-col items-start gap-4 rounded-2xl bg-[color:var(--color-ivory-100)] p-8">
            <h2 className="font-display text-2xl leading-snug text-[color:var(--color-ink-900)]">
              {text('ctaTitle')}
            </h2>
            <p className="leading-relaxed text-[color:var(--color-ink-700)]">{text('ctaBody')}</p>
            <Link href={ctaHref} className={cn(buttonVariants({ variant: 'primary', size: 'lg' }))}>
              {text('ctaButton')}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </aside>

          <nav aria-labelledby="related-guides" className="flex flex-col gap-4">
            <h2
              id="related-guides"
              className="font-mono text-[11px] tracking-[0.32em] text-[color:var(--color-gold-700)] uppercase"
            >
              {t('index.related')}
            </h2>
            <ul className="flex flex-col gap-3">
              {guide.related.map((key) => {
                const related = guideByKey(key);
                return (
                  <li key={key}>
                    <Link
                      href={`/guides/${related.slug}` as never}
                      className="focus-ring font-display text-xl text-[color:var(--color-ink-900)] underline decoration-[color:var(--color-border-strong)] underline-offset-4 hover:decoration-[color:var(--color-blush-500)]"
                    >
                      {t(`articles.${key}.title`)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </article>
      </main>

      <LandingFooterRich />
    </>
  );
}
