import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import { cache } from 'react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { invitationPreviewMetadata } from '@/lib/seo/alternates';
import { notFound } from 'next/navigation';
import { convexApi, getConvexServerClient } from '@/lib/auth/convex-server';
import { InvitationShell } from '@/components/invitation/invitation-shell';
import { resolveInvitationMusic } from '@/lib/invitation/music';
import { InvitationContent } from '@/components/invitation/invitation-content';
import { TrackOnMount } from '@/components/analytics/track-on-mount';

// T2-5 : cache court plutôt que `force-dynamic` (qui retapait Convex à chaque
// vue — coûteux sous pic viral, F6 audit archi 2026-07-19). 30 s reste
// imperceptible pour un invité, et l'invalidation ciblée au submit RSVP
// (`revalidatePath('/i/${token}')`, cf. `actions.ts`) garde le statut RSVP à
// jour immédiatement sans attendre l'expiration du cache.
export const revalidate = 30;

// Une seule lecture Convex par rendu, partagée entre `generateMetadata` et la page.
const loadInvitation = cache(async (token: string) =>
  getConvexServerClient().query(convexApi.getGuestByToken, { token }),
);

/**
 * Metadata invitation personnelle — `noindex` strict, mais un aperçu de lien
 * lisible (WhatsApp, iMessage) : titre avec les prénoms du couple + image
 * Open Graph (SEO-004). La page n'a pas de canonical : c'est un jeton personnel.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}): Promise<Metadata> {
  const { locale, token } = await params;
  const data = await loadInvitation(token);
  const t = await getTranslations({ locale, namespace: 'Invitation' });
  if (!data) return { robots: { index: false, follow: false, nocache: true } };
  const { partnerA, partnerB } = data.event.coupleNames;
  return invitationPreviewMetadata({
    locale,
    partnerA,
    partnerB,
    title: t('previewTitle', { partnerA, partnerB }),
    description: t('previewDescription'),
  });
}

/**
 * Page invitation publique V4 — l'épée signature de Wedillybird.
 *
 * Architecture :
 *  - Server component : lit Convex (token → guest + event), injecte la couleur
 *    d'accent du couple en CSS custom property `--invitation-accent`
 *  - InvitationShell (client) : orchestre la cinématique d'ouverture auto-play
 *  - InvitationContent (partagé) : header couple + countdown + détails + RSVP +
 *    galerie, entièrement localisé (même corps que la version marque blanche)
 *
 * Personnalisation theme : si event.theme.primaryColor est défini, on l'utilise
 * comme accent (sceau, filets, bordures actives du RSVP). Fallback blush sinon.
 */
export default async function InvitationPage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { locale, token } = await params;
  setRequestLocale(locale);

  const data = await loadInvitation(token);
  if (!data) notFound();

  const { guest, event } = data;

  // Couleur d'accent — theme.primaryColor du couple si défini, sinon le
  // blush V4 par défaut. Injectée comme CSS custom prop `--invitation-accent`.
  const accentColor = event.theme?.primaryColor ?? 'oklch(72% 0.09 20)';

  // Formatage compact pour la cinématique (DD MMM YYYY en mono caps).
  const eventDateCompact = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: event.timezone,
  })
    .format(new Date(event.eventDate))
    .toUpperCase();

  const themeStyle = {
    '--invitation-accent': accentColor,
  } as CSSProperties;

  return (
    <main
      className="paper-grain relative flex min-h-screen flex-col bg-[color:var(--color-ivory-50)]"
      style={themeStyle}
    >
      {/* Vue invitation publique (haut de la boucle virale) — hors marque blanche. */}
      <TrackOnMount event="invitation_viewed" properties={{ white_label: data.hideBranding }} />
      <InvitationShell
        token={token}
        partnerA={event.coupleNames.partnerA}
        partnerB={event.coupleNames.partnerB}
        formattedDate={eventDateCompact}
        venueName={event.venue?.name}
        accentColor={accentColor}
        eventDate={event.eventDate}
        photoUrl={event.invitationPhoto?.url}
        guestName={guest.fullName}
        cinematic={event.invitationCinematic ?? null}
        music={resolveInvitationMusic(event.invitationMusic)}
        stationery={event.invitationStationery}
      >
        <InvitationContent
          token={token}
          locale={locale}
          accentColor={accentColor}
          showFooter={!data.hideBranding}
          guest={guest}
          seating={data.seating}
          guestbook={data.guestbook}
          event={event}
        />
      </InvitationShell>
    </main>
  );
}
