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
  const t = await getTranslations({ locale, namespace: 'Metadata.legalPrivacy' });
  return pageMetadata({
    locale,
    path: '/legal/privacy',
    title: t('title'),
    description: t('description'),
  });
}

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  // Locale explicite : sans elle, `getTranslations` lit les en-têtes de la
  // requête et la page devient dynamique (PERF-005).
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'Legal.privacy' });
  const tm = await getTranslations({ locale, namespace: 'Marketing.legal' });
  return (
    <EditorialPage eyebrow={tm('eyebrow')} title={t('title')} lastUpdated={t('lastUpdated')}>
      <EditorialSection title={t('controllerTitle')} body={t('controllerBody')} />
      <EditorialSection title={t('dataCollectedTitle')} body={t('dataCollectedBody')} />
      <EditorialSection title={t('purposesTitle')} body={t('purposesBody')} />
      <EditorialSection title={t('legalBasisTitle')} body={t('legalBasisBody')} />
      <EditorialSection title={t('retentionTitle')} body={t('retentionBody')} />
      <EditorialSection title={t('subprocessorsTitle')} body={t('subprocessorsBody')} />
      <EditorialSection title={t('biometricsTitle')} body={t('biometricsBody')} />
      <EditorialSection title={t('rightsTitle')} body={t('rightsBody')} />
      <EditorialSection title={t('contactTitle')} body={t('contactBody')} />
    </EditorialPage>
  );
}
