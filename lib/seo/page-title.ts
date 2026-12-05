import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

/**
 * Titre d'onglet court et explicite pour les pages sans metadata propre
 * (INT-027). La clé pointe vers `PageTitles.*` ; le layout de locale ajoute le
 * suffixe « · Wedillybird ». Les pages privées restent `noindex` via leurs
 * layouts / en-têtes, ce helper ne pose que le titre.
 */
export type PageTitleKey =
  | 'adminHome'
  | 'adminAffiliates'
  | 'adminNewsletter'
  | 'adminEvents'
  | 'adminAnalytics'
  | 'adminModeration'
  | 'adminPayments'
  | 'adminInvoices'
  | 'adminAcquisition'
  | 'adminPhotoBooks'
  | 'adminAuditLog'
  | 'adminSubscriptions'
  | 'adminPromotions'
  | 'adminBugReports'
  | 'adminUsers'
  | 'coupleSpace'
  | 'guestGallery'
  | 'publicOrg'
  | 'eventDashboard'
  | 'eventSeating'
  | 'eventSeatingPrint'
  | 'eventMessaging'
  | 'eventInvoice'
  | 'eventGuests'
  | 'eventCheckIn'
  | 'eventGallery'
  | 'eventEdit'
  | 'eventPreview'
  | 'upgradeSuccess'
  | 'upgradeCancelled'
  | 'upsellSuccess'
  | 'proTeam'
  | 'proBilling'
  | 'proInvite';

export function pageTitle(key: PageTitleKey) {
  return async function generateMetadata({
    params,
  }: {
    params: Promise<{ locale: string }>;
  }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'PageTitles' });
    return { title: t(key) };
  };
}
