import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo/alternates';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { WedillybirdLogo } from '@/components/brand/wedillybird-logo';
import { LandingFooterRich } from '@/components/landing/footer-rich';
import { TemplatesCta } from '@/components/landing/templates-cta';
import { TemplatePreview } from '@/components/marketing/template-preview';
import { formatSampleDate } from '@/lib/invitation/sample-date';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const TEMPLATES = [
  { id: 1, key: 'tpl1', tagCount: 2 },
  { id: 2, key: 'tpl2', tagCount: 2 },
  { id: 3, key: 'tpl3', tagCount: 2 },
  { id: 4, key: 'tpl4', tagCount: 1 },
  { id: 5, key: 'tpl5', tagCount: 2 },
  { id: 6, key: 'tpl6', tagCount: 2 },
] as const;

// Couple fictif de la démo publique (cf. `/demo`) : mêmes prénoms partout.
const SAMPLE_NAMES = 'Léa & Adam';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Marketing.templates' });
  return pageMetadata({
    locale,
    path: '/templates',
    title: t('title'),
    description: t('subtitle'),
  });
}

export default async function TemplatesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('Marketing');
  const tDemo = await getTranslations('Demo');
  const sampleDate = formatSampleDate(locale);
  const venue = tDemo('venueName');

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[color:var(--color-border)] bg-[color:var(--color-ivory-50)]/85 backdrop-blur supports-[backdrop-filter]:bg-[color:var(--color-ivory-50)]/65">
        <div className="container-page flex items-center justify-between gap-6 py-4">
          <Link href="/" className="focus-ring inline-flex items-center">
            <WedillybirdLogo />
          </Link>
          <Link
            href="/"
            className="focus-ring inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.24em] text-[color:var(--color-ink-500)] uppercase transition-colors hover:text-[color:var(--color-ink-900)]"
          >
            <ArrowLeft className="rtl-flip h-3 w-3" strokeWidth={2.25} aria-hidden />
            {t('templates.back')}
          </Link>
        </div>
      </header>

      <main id="main-content" className="flex-1 py-16 lg:py-24" tabIndex={-1}>
        <div className="container-page flex flex-col gap-16">
          <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
            <div className="mb-6 inline-flex items-center justify-center rounded-2xl bg-[color:var(--color-blush-50)] p-3 text-[color:var(--color-blush-600)]">
              <Sparkles className="h-6 w-6" />
            </div>
            <h1 className="font-display text-4xl leading-tight text-[color:var(--color-ink-900)] italic lg:text-5xl">
              {t('templates.title')}
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-[color:var(--color-ink-500)]">
              {t('templates.subtitle')}
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {TEMPLATES.map((template) => {
              const name = t(`templates.${template.key}.name`);
              return (
                <Card
                  key={template.id}
                  className="overflow-hidden border-none shadow-[var(--shadow-soft)] transition-all hover:shadow-[var(--shadow-medium)]"
                >
                  <div className="bg-[color:var(--color-ivory-100)] px-6 py-8">
                    <TemplatePreview
                      themeKey={template.key}
                      names={SAMPLE_NAMES}
                      date={sampleDate}
                      venue={venue}
                      label={name}
                    />
                  </div>
                  <CardContent className="flex flex-col gap-4 p-6">
                    <div className="flex flex-wrap gap-2">
                      {Array.from({ length: template.tagCount }, (_, i) => {
                        const tag = t(`templates.${template.key}.tag${i + 1}`);
                        return (
                          <Badge
                            key={tag}
                            variant="neutral"
                            className="bg-[color:var(--color-ivory-100)] font-mono text-[10px] tracking-wider text-[color:var(--color-ink-700)] uppercase"
                          >
                            {tag}
                          </Badge>
                        );
                      })}
                    </div>
                    <h2 className="text-lg font-semibold text-[color:var(--color-ink-900)]">
                      {name}
                    </h2>
                    <p className="text-sm leading-relaxed text-[color:var(--color-ink-500)]">
                      {t(`templates.${template.key}.description`)}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="mt-8 flex justify-center">
            <TemplatesCta label={t('templates.cta')} />
          </div>
        </div>
      </main>

      <LandingFooterRich />
    </>
  );
}
