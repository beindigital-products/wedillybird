import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo/alternates';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { EditorialPage, EditorialSection } from '@/components/marketing/editorial-page';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Metadata.legalCookies' });
  return pageMetadata({
    locale,
    path: '/legal/cookies',
    title: t('title'),
    description: t('description'),
  });
}

export default async function CookiesPage({ params }: { params: Promise<{ locale: string }> }) {
  // Locale explicite : sans elle, `getTranslations` lit les en-têtes de la
  // requête et la page devient dynamique (PERF-005).
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'Legal.cookies' });
  const tm = await getTranslations({ locale, namespace: 'Marketing.legal' });
  return (
    <EditorialPage eyebrow={tm('eyebrow')} title={t('title')} lastUpdated={t('lastUpdated')}>
      <EditorialSection title={t('whatTitle')} body={t('whatBody')} />
      <EditorialSection title={t('typesTitle')} body={t('typesBody')} />
      <EditorialSection title={t('controlTitle')} body={t('controlBody')} />
      <EditorialSection title={t('thirdPartiesTitle')} body={t('thirdPartiesBody')} />
    </EditorialPage>
  );
}
