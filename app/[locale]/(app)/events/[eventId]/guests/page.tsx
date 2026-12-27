import { GUEST_CAP_ESSENTIAL } from '@/convex/lib/guestCap';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowLeft, Download } from 'lucide-react';
import { Link, redirect } from '@/i18n/navigation';
import { getSession } from '@/lib/auth/session';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import { AppShell } from '@/components/app/app-shell';
import { coupleNavFor } from '@/lib/couple/nav';
import { GuestsManager } from '@/components/guests/guests-manager';
import { loadEventOrNotFound } from '@/lib/events/load-event';
import { pageTitle } from '@/lib/seo/page-title';

export const generateMetadata = pageTitle('eventGuests');

export default async function GuestsPage({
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

  const guests = await convex.query(convexApi.listGuestsByEvent, {
    eventId,
  });

  const user = await convex.query(convexApi.currentUser, {});
  const t = await getTranslations('Guests');
  const tStats = await getTranslations('EventStats');

  return (
    <AppShell userName={user?.fullName} coupleNav={await coupleNavFor(event)}>
      <div className="container-page flex flex-col gap-10 py-12 sm:py-16">
        <header className="flex flex-col gap-5">
          <Link
            href={`/events/${eventId}`}
            className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase transition-colors hover:text-[color:var(--color-ink-900)]"
          >
            <ArrowLeft className="h-3 w-3" strokeWidth={2} aria-hidden />
            {t('backToEvent')}
          </Link>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              <h1
                className="font-display text-balance"
                style={{
                  fontSize: 'clamp(2rem, 4.5vw, 3rem)',
                  lineHeight: 1.05,
                  letterSpacing: '-0.022em',
                  color: 'var(--color-ink-900)',
                }}
              >
                {t('title')}
              </h1>
              <p className="text-sm text-[color:var(--color-ink-500)] sm:text-base">
                {t('summary', { total: guests.length, max: event.maxGuests })}
              </p>
              {guests.length > event.maxGuests ? (
                <p
                  role="alert"
                  data-testid="guests-over-cap"
                  className="text-sm font-medium text-[color:var(--color-danger-text,var(--color-danger))]"
                >
                  {t('overCap', {
                    count: guests.length,
                    max: event.maxGuests,
                    excess: guests.length - event.maxGuests,
                  })}
                </p>
              ) : !event.planTier &&
                !event.organizationId &&
                guests.length > GUEST_CAP_ESSENTIAL ? (
                <p
                  role="note"
                  data-testid="guests-premium-needed"
                  className="text-sm text-[color:var(--color-ink-500)]"
                >
                  {t('premiumNeeded', { cap: GUEST_CAP_ESSENTIAL })}
                </p>
              ) : null}
            </div>
            <a
              href={`/api/events/${eventId}/guests.csv`}
              className="focus-ring inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border-strong)] bg-white px-4 py-2 text-sm font-medium text-[color:var(--color-ink-900)] transition-colors hover:bg-[color:var(--color-ivory-100)]"
              data-testid="export-csv"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
              {tStats('export')}
            </a>
          </div>
        </header>

        <GuestsManager
          eventId={eventId}
          initialGuests={guests}
          maxGuests={event.maxGuests}
          moments={event.moments ?? []}
          questions={(event.rsvpConfig?.customQuestions ?? []).map((q) => ({
            id: q.id,
            label: q.label,
          }))}
        />
      </div>
    </AppShell>
  );
}
