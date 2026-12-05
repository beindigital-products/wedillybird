import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import type { McScreenKey } from '@/components/mon-mariage/app';
import { getMessages } from '@/lib/i18n/server-translator';
import { CaptureClient } from './client';

/**
 * Route de CAPTURE (développement et preview uniquement) — rend l'app « Mon mariage » sans auth
 * ni Convex, pour produire screenshots / enregistrements (simulateur iOS) destinés au
 * design de la vidéo de lancement. 404 hors développement et preview. Supprimable sans risque.
 *
 *   /fr/capture-mm?screen=home|dashboard|planning|vendors|budget|seating|forfait
 *   /fr/capture-mm?screen=forfait&view=choix   (page tarifs avant achat)
 */
export const metadata = {
  title: 'Capture — Mon mariage',
  robots: { index: false, follow: false },
};

const SCREENS = [
  'home',
  'dashboard',
  'planning',
  'vendors',
  'budget',
  'seating',
  'forfait',
] as const satisfies readonly McScreenKey[];

export default async function CaptureMonMariagePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ screen?: string; view?: string }>;
}) {
  // Liste blanche (INT-032) : développement local et déploiements **preview**
  // Vercel (captures vidéo, protégés par la preview protection). Tout le reste
  // (production, `next start` en local, autre hébergeur) répond 404 : l'espace
  // de démonstration « Camille & Hugo » n'est plus public.
  const allowed = process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'preview';
  if (!allowed) notFound();

  const { locale } = await params;
  setRequestLocale(locale);

  const sp = await searchParams;
  const initialScreen: McScreenKey = (SCREENS as readonly string[]).includes(sp.screen ?? '')
    ? (sp.screen as McScreenKey)
    : 'home';
  const forfaitView = sp.view === 'choix' ? 'choix' : 'actif';

  // Le composant est rendu client-only (ssr:false) : aucune chaîne n'est lue côté
  // serveur, donc le provider du layout ne forwarde aucun message en prod (build
  // optimisé). On fournit explicitement les messages complets à cette route de
  // capture pour que les libellés s'affichent (sinon clés brutes type
  // « MonMariage.budget.title » sur la preview).
  const messages = getMessages(locale);

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <CaptureClient initialScreen={initialScreen} forfaitView={forfaitView} />
    </NextIntlClientProvider>
  );
}
