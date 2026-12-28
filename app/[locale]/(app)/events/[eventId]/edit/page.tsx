import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowLeft } from 'lucide-react';
import { Link, redirect } from '@/i18n/navigation';
import { getSession } from '@/lib/auth/session';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import { eventHasFeature } from '@/convex/lib/entitlements';
import { AppShell } from '@/components/app/app-shell';
import { coupleNavFor } from '@/lib/couple/nav';
import { EventEditForm } from '@/components/events/event-edit-form';
import { RsvpQuestionsEditor } from '@/components/events/rsvp-questions-editor';
import { MomentsEditor } from '@/components/events/moments-editor';
import { WeddingPageEditor } from '@/components/events/wedding-page-editor';
import { FaceSearchPrivacySection } from '@/components/events/face-search-privacy-section';
import { eventHasPremiumOnlyFeature, eventHasSignatureFeature } from '@/lib/payments/entitlements';
import { utcMsToZonedLocal } from '@/lib/events/zoned-time';
import { loadEventOrNotFound } from '@/lib/events/load-event';
import { pageTitle } from '@/lib/seo/page-title';
import { maxGalleryPhotos } from '@/convex/lib/invitationPlan';
import { cdnUrl } from '@/convex/lib/invitationDesign';
import { identityEditableUntil, identityLocked } from '@/convex/lib/publishLock';
import { nowMs } from '@/lib/pro/format';

export const generateMetadata = pageTitle('eventEdit');

/**
 * Page d'édition des détails d'un événement.
 * Charge l'event côté serveur, passe les valeurs initiales au form client.
 * Les modifications sont persistées via la server action `updateEventAction`.
 */
export default async function EditEventPage({
  params,
}: {
  params: Promise<{ locale: string; eventId: string }>;
}) {
  const { locale, eventId } = await params;
  setRequestLocale(locale);

  const session = await getSession();
  if (!session) {
    redirect({ href: '/sign-in', locale });
  }

  const convex = getAuthedConvexClient();
  const event = await loadEventOrNotFound(convex, eventId);

  // <input type="datetime-local"> attend « yyyy-MM-ddTHH:mm » : on le pré-remplit
  // dans le fuseau de l'événement, le même que celui utilisé à l'enregistrement.
  // Enregistrer sans rien changer ne décale donc plus l'heure (SEN-001).
  const initialIsoDate = utcMsToZonedLocal(event.eventDate, event.timezone);

  // Propriétaire (couple solo ou agence) vs couple rattaché : ce dernier ne peut
  // éditer le questionnaire que si l'agence l'a autorisé (rsvpConfig.coupleCanEdit).
  const isOwner = event.ownerId === session!.userId;

  const guests = (await convex.query(convexApi.listGuestsByEvent, { eventId })) as Array<{
    rsvpStatus?: string;
    tableId?: unknown;
  }>;
  const unplacedCount = guests.filter((g) => g.rsvpStatus === 'attending' && !g.tableId).length;
  const guestbook = (await convex.query(convexApi.listGuestbook, { eventId })) as Array<{
    _id: string;
    authorName: string;
    message: string;
    status: 'pending' | 'approved';
  }>;
  const gallery = (event.invitationGallery ?? []).flatMap((p) => {
    const url = cdnUrl(p.s3Key);
    return url ? [{ s3Key: p.s3Key, url, width: p.width, height: p.height }] : [];
  });

  const t = await getTranslations('CoupleSpace');
  const editableUntil = identityEditableUntil(event);
  const identityLock =
    editableUntil === null
      ? null
      : { locked: identityLocked(event, nowMs()), until: editableUntil };

  return (
    <AppShell coupleNav={await coupleNavFor(event)}>
      <div className="container-page flex flex-col gap-12 py-12 sm:py-16">
        <div className="flex flex-col gap-5">
          <Link
            href={`/events/${eventId}` as never}
            className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase transition-colors hover:text-[color:var(--color-ink-900)]"
          >
            <ArrowLeft className="h-3 w-3" strokeWidth={2} aria-hidden />
            {t('backToEvent')}
          </Link>
          <header className="flex flex-col gap-2">
            <span className="font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-gold-700)] uppercase">
              {t('editEyebrow')}
            </span>
            <h1
              className="font-display text-balance"
              style={{
                fontSize: 'clamp(2rem, 4.5vw, 3rem)',
                lineHeight: 1.05,
                letterSpacing: '-0.022em',
                color: 'var(--color-ink-900)',
              }}
            >
              {t('editTitle')}
            </h1>
            <p className="text-sm text-[color:var(--color-ink-500)]">{t('editSubtitle')}</p>
          </header>
        </div>

        <EventEditForm
          eventId={eventId}
          identityLock={identityLock}
          cinematicUnlocked={eventHasFeature(
            { planTier: event.planTier, organizationId: event.organizationId },
            'cinematicInvitation',
          )}
          initialValues={{
            title: event.title,
            partnerA: event.coupleNames.partnerA,
            partnerB: event.coupleNames.partnerB,
            eventDate: initialIsoDate,
            timezone: event.timezone,
            venueName: event.venue?.name ?? '',
            venueAddress: event.venue?.address ?? '',
            themePrimary: event.theme?.primaryColor ?? '#C4996C',
            themeAccent: event.theme?.accentColor ?? '#2B2B2B',
            themeFont: event.theme?.fontFamily ?? 'Playfair Display',
            invitationCinematic: event.invitationCinematic ?? 'seal',
            musicChoice:
              event.invitationMusic?.source === 'custom'
                ? 'custom'
                : (event.invitationMusic?.trackId ?? 'none'),
            musicCustomTitle: event.invitationMusic?.title ?? '',
            invitationPhotoUrl:
              event.invitationPhoto?.s3Key && process.env.CLOUDFRONT_DOMAIN
                ? `https://${process.env.CLOUDFRONT_DOMAIN}/${event.invitationPhoto.s3Key}`
                : '',
            ceremonySchedule: event.ceremonySchedule ?? [],
            rsvpDeadline: event.rsvpDeadline
              ? utcMsToZonedLocal(event.rsvpDeadline, event.timezone).slice(0, 10)
              : '',
          }}
        />

        <MomentsEditor
          eventId={eventId}
          timezone={event.timezone}
          eventDate={event.eventDate}
          initialMoments={event.moments}
          unlocked={eventHasSignatureFeature(event)}
          upgradeHref={`/events/${eventId}`}
          canEdit={isOwner || (event.rsvpConfig?.coupleCanEdit ?? false)}
        />

        <RsvpQuestionsEditor
          eventId={eventId}
          initialConfig={event.rsvpConfig}
          unlocked={eventHasSignatureFeature(event)}
          upgradeHref={`/events/${eventId}`}
          canEdit={isOwner || (event.rsvpConfig?.coupleCanEdit ?? false)}
          showDelegation={isOwner && !!event.organizationId}
        />

        <WeddingPageEditor
          eventId={eventId}
          initialSections={event.invitationSections ?? null}
          initialGallery={gallery}
          maxPhotos={maxGalleryPhotos(event)}
          guestSeating={eventHasFeature(
            { planTier: event.planTier, organizationId: event.organizationId },
            'seatingPlan',
          )}
          unplacedCount={unplacedCount}
          scheduleCount={event.ceremonySchedule?.length ?? 0}
          upgradeHref={`/events/${eventId}`}
          initialGuestbook={guestbook}
        />

        <FaceSearchPrivacySection
          eventId={eventId}
          initialWeddingState={event.weddingState}
          initialFaceSearchEnabled={event.faceSearchEnabled === true}
          consentAt={event.faceSearchConsent?.enabledAt}
          unlocked={eventHasPremiumOnlyFeature(event)}
          upgradeHref={`/events/${eventId}`}
        />
      </div>
    </AppShell>
  );
}
