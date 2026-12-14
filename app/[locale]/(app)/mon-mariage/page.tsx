import { setRequestLocale } from 'next-intl/server';
import { getSession } from '@/lib/auth/session';
import { redirect } from '@/i18n/navigation';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import { MonMariageApp } from '@/components/mon-mariage/app';
import { ORGANISE_KEYS, type OrganiseKey } from '@/lib/couple/nav-keys';

export const metadata = {
  title: 'Mon mariage — Espace couple',
  robots: { index: false, follow: false },
};

/**
 * Espace couple self-serve — le couple gère SON mariage en direct (forfait one-shot,
 * sans agence). Distinct du portail couple géré par une agence (`/espace-couple`).
 * Câblé Convex : un seul snapshot (`coupleSpace.bundle`) hydrate le store client ;
 * les écrans mutent ensuite en optimiste via les server actions. Le rétroplanning
 * par défaut est semé ici (idempotent) pour que la première visite soit complète.
 */
export default async function MonMariagePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ s?: string }>;
}) {
  const { locale } = await params;
  const { s } = await searchParams;
  setRequestLocale(locale);

  const session = await getSession();
  if (!session) redirect({ href: '/sign-in', locale });

  const convex = getAuthedConvexClient();
  // Server Component : horloge lue une fois côté serveur puis passée en prop
  // (hydration-safe). Même dérogation que events/[eventId]/gallery/page.tsx.
  // eslint-disable-next-line react-hooks/purity -- Server Component, no re-render concern
  const nowMs = Date.now();
  const [user, initialBundle] = await Promise.all([
    convex.query(convexApi.currentUser, {}),
    convex.query(convexApi.coupleSpaceBundle, {}),
  ]);

  // Première visite : sème le rétroplanning par défaut puis relit le snapshot
  // (mutation idempotente — no-op dès qu'une phase existe).
  let bundle = initialBundle;
  if (bundle && bundle.phases.length === 0) {
    await convex.mutation(convexApi.coupleEnsureDefaultPlanning, {
      eventId: bundle.event.id,
    });
    bundle = await convex.query(convexApi.coupleSpaceBundle, {});
  }

  // L'accueil du mariage vit sur `/events/<id>` (publication, envoi, réponses).
  // `/mon-mariage` n'en est plus un second : sans écran demandé, on y renvoie.
  const screen = (ORGANISE_KEYS as readonly string[]).includes(s ?? '') ? (s as OrganiseKey) : null;
  if (bundle && !screen) {
    redirect({ href: `/events/${bundle.event.id}` as never, locale });
  }

  return (
    <MonMariageApp
      bundle={bundle}
      now={nowMs}
      userName={user?.fullName ?? undefined}
      initialScreen={screen ?? 'home'}
      unified
    />
  );
}
