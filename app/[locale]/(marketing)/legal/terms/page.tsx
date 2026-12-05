import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { pageMetadata } from '@/lib/seo/alternates';
import { EditorialPage, EditorialSection } from '@/components/marketing/editorial-page';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Metadata.legalTerms' });
  return pageMetadata({
    locale,
    path: '/legal/terms',
    title: t('title'),
    description: t('description'),
  });
}

export default async function TermsPage({ params }: { params: Promise<{ locale: string }> }) {
  // Locale explicite : sans elle, `getTranslations` lit les en-têtes de la
  // requête et la page devient dynamique.
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'Legal.terms' });
  const tm = await getTranslations({ locale, namespace: 'Marketing.legal' });
  return (
    <EditorialPage eyebrow={tm('eyebrow')} title={t('title')} lastUpdated={t('lastUpdated')}>
      <EditorialSection title={t('article1Title')} body={t('article1Body')} />
      <EditorialSection title={t('article2Title')} body={t('article2Body')} />
      <EditorialSection title={t('article3Title')} body={t('article3Body')} />
      <EditorialSection title={t('article4Title')} body={t('article4Body')} />
      <EditorialSection title={t('article5Title')} body={t('article5Body')} />
      <EditorialSection title={t('article6Title')} body={t('article6Body')} />
      <EditorialSection title={t('article7Title')} body={t('article7Body')} />
      <EditorialSection title={t('article8Title')} body={t('article8Body')} />
    </EditorialPage>
  );
}
