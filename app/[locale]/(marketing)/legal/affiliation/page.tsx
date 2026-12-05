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
  const t = await getTranslations({ locale, namespace: 'Metadata.legalAffiliation' });
  return pageMetadata({
    locale,
    path: '/legal/affiliation',
    title: t('title'),
    description: t('description'),
  });
}

/**
 * Conditions du programme partenaire (affiliation).
 *
 * Page PUBLIQUE et indexable, bien que le programme soit sur invitation : une
 * créatrice doit pouvoir lire les conditions AVANT d'accepter, alors qu'elle
 * n'a pas encore de compte. L'espace partenaire y renvoie une fois admise.
 *
 * Chaque article décrit ce que le système fait RÉELLEMENT — fenêtre
 * d'attribution de 30 j (`proxy.ts`), acquisition à la date du mariage avec
 * plancher J+7 (`convex/lib/affiliate.ts:vestsAt`), plafond de cumul remise +
 * commission à 25 % (`MAX_COMBINED_BPS`), restriction du code aux forfaits
 * couple (`resolveConsumerPlanProductIds`). Toute évolution de ces règles côté
 * code doit être répercutée ici : des conditions que le système ne tient pas
 * sont pires que pas de conditions du tout.
 */
export default async function AffiliationTermsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  // Locale explicite : sans elle, `getTranslations` lit les en-têtes de la
  // requête et la page devient dynamique (PERF-005).
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'Legal.affiliation' });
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
      <EditorialSection title={t('article9Title')} body={t('article9Body')} />
      <EditorialSection title={t('article10Title')} body={t('article10Body')} />
      <EditorialSection title={t('article11Title')} body={t('article11Body')} />
    </EditorialPage>
  );
}
