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

export const dynamic = 'force-dynamic';

const loadInvitation = cache(async (token: string) =>
  getConvexServerClient().query(convexApi.getGuestByToken, { token }),
);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string; token: string }>;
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
 * Page invitation guest sous le sous-domaine de l'orga :
 * `<orgSlug>.wedillybird.com/i/<token>`. Strictement la même lecture du guest
 * que `app/[locale]/i/[token]/page.tsx`, rendue dans le wrapper `(public-org)`
 * qui applique le branding orga.
 *
 * Le token reste globalement unique (pas scopé à l'orga) — un invité d'une
 * autre orga arrivant ici verra son invitation, simplement encadrée du branding
 * orga courant. C'est volontaire : le sous-domaine est une vitrine, le token
 * reste universel. Le corps de page est mutualisé (`InvitationContent`), donc
 * entièrement localisé — le footer marque Wedillybird est masqué (marque blanche).
 */
export default async function PublicOrgInvitationPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string; token: string }>;
}) {
  const { locale, token } = await params;
  setRequestLocale(locale);

  const data = await loadInvitation(token);
  if (!data) notFound();

  const { guest, event } = data;

  const accentColor = event.theme?.primaryColor ?? 'var(--brand-primary, oklch(72% 0.09 20))';

  const eventDateCompact = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: event.timezone,
  })
    .format(new Date(event.eventDate))
    .toUpperCase();

  const themeStyle = { '--invitation-accent': accentColor } as CSSProperties;

  return (
    <main
      className="paper-grain relative flex min-h-screen flex-col bg-[color:var(--color-ivory-50)]"
      style={themeStyle}
    >
      {/* Vue invitation publique sous marque blanche (sous-domaine orga). */}
      <TrackOnMount event="invitation_viewed" properties={{ white_label: true }} />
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
          guest={guest}
          seating={data.seating}
          guestbook={data.guestbook}
          event={event}
        />
      </InvitationShell>
    </main>
  );
}
