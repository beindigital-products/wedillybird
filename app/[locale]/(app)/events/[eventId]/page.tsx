import { getTranslations, setRequestLocale } from 'next-intl/server';
import {
  ArrowLeft,
  Camera,
  MessageCircle,
  QrCode,
  Users,
  Eye,
  Sparkles,
  Archive,
  Armchair,
} from 'lucide-react';
import { Link, redirect } from '@/i18n/navigation';
import { getSession } from '@/lib/auth/session';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import { Button, buttonVariants } from '@/components/ui/button';
import { AppShell } from '@/components/app/app-shell';
import { BroadcastInvitationsCard } from '@/components/events/broadcast-invitations-card';
import { LiveGuestStats } from '@/components/events/live-guest-stats';
import { NotificationsPanel } from '@/components/notifications/notifications-panel';
import { UpgradeCard } from '@/components/payments/upgrade-card';
import { PostEventUpsellCard } from '@/components/payments/post-event-upsell-card';
import { getRequestBillingCurrency } from '@/lib/payments/billing-currency-server';
import { eventNeedsConsumerPlan } from '@/lib/payments/entitlements';
import { isCompActive } from '@/lib/payments/comped-trial';
import { togglePublishAction } from '@/app/[locale]/(app)/events/actions';
import { cn } from '@/lib/cn';
import { loadEventOrNotFound } from '@/lib/events/load-event';
import { pageTitle } from '@/lib/seo/page-title';
import { computeJourney, daysUntil } from '@/lib/couple/journey';
import { coupleNavFor } from '@/lib/couple/nav';
import { JourneyTrack } from '@/components/events/couple-home/journey-track';
import { CountdownHero } from '@/components/events/couple-home/countdown-hero';
import { ToolTiles, type ToolTile } from '@/components/events/couple-home/tool-tiles';

export const generateMetadata = pageTitle('eventDashboard');

type EventStatus = 'draft' | 'active' | 'archived' | 'cancelled';

const STATUS_CONFIG: Record<
  EventStatus,
  { labelKey: string; bg: string; fg: string; dot: string }
> = {
  draft: {
    labelKey: 'draftBadge',
    bg: 'oklch(94% 0.022 78)',
    fg: 'var(--color-ink-700)',
    dot: 'oklch(78% 0.075 78)',
  },
  active: {
    labelKey: 'activeBadge',
    bg: 'oklch(96% 0.018 145)',
    fg: 'oklch(50% 0.08 145)',
    dot: 'oklch(50% 0.08 145)',
  },
  archived: {
    labelKey: 'archivedBadge',
    bg: 'oklch(94% 0.012 78)',
    fg: 'var(--color-ink-500)',
    dot: 'var(--color-ink-500)',
  },
  cancelled: {
    labelKey: 'cancelledBadge',
    bg: 'oklch(96% 0.025 25)',
    fg: 'var(--color-blush-700)',
    dot: 'var(--color-blush-700)',
  },
};

export default async function EventDetailPage({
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

  // Un couple rattaché à une agence (collaborateur, pas propriétaire) ne doit pas voir
  // cette page « propriétaire » B2C (upgrade, publication…) : on l'envoie sur son espace.
  if (event.ownerId !== session!.userId) {
    redirect({ href: `/espace-couple/${eventId}`, locale });
  }

  const counts = await convex.query(convexApi.countGuestsByEvent, {
    eventId,
  });

  // Livraison SMS RÉELLE (délivrés / en attente / non délivrés) — remplace le
  // compteur trompeur « X envoyés » (F4). Rafraîchi au router.refresh() après un
  // broadcast, mis à jour par le webhook StatusCallback + le cron de secours.
  const delivery = await convex.query(convexApi.deliveryForEvent, {
    eventId,
  });

  const user = await convex.query(convexApi.currentUser, {});
  // Commande de livre photo : seulement pertinente une fois l'upsell HD acheté.
  const photoBookOrder = event.hdUpsellPurchasedAt
    ? await convex.query(convexApi.getPhotoBookOrder, {
        eventId,
      })
    : null;
  const t = await getTranslations('EventDetail');
  const tDash = await getTranslations('Dashboard');
  const tHome = await getTranslations('CoupleHome');
  const statusCfg = STATUS_CONFIG[event.status];

  const dateFormatted = new Intl.DateTimeFormat(locale, {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: event.timezone,
  }).format(new Date(event.eventDate));

  const isDraft = event.status === 'draft';

  // Pour les events pro (rattachés à une organisation), le bouton Publier
  // dépend des crédits PAYG ou d'une subscription active de l'orga, pas du
  // `planTier` particulier (qui reste undefined). On précharge l'état pour
  // pouvoir afficher un message clair "achetez un crédit" plutôt que la
  // simple disable.
  const orgId = event.organizationId;
  let proPublishState:
    | { kind: 'particulier' }
    | { kind: 'pro_with_sub' }
    | { kind: 'pro_with_credits'; credits: number }
    | { kind: 'pro_at_quota'; quota: number }
    | { kind: 'pro_no_credits' } = { kind: 'particulier' };
  if (orgId) {
    const credits = await convex
      .query(convexApi.getPaygCreditsByOrganization, {
        organizationId: orgId,
      })
      .catch(() => null);
    const orgRole = await convex.query(convexApi.myOrganization, {}).catch(() => null);
    // Miroir de `decidePublishGate` : un **compte offert** vaut abonnement tant
    // qu'il court. Sans cette branche, une partenaire à qui l'on vient d'ouvrir
    // six mois voyait « achetez un crédit » et un bouton Publier grisé, alors
    // que le serveur l'aurait laissée publier.
    const hasActiveSub =
      orgRole?.subscriptionStatus === 'active' ||
      orgRole?.subscriptionStatus === 'trialing' ||
      isCompActive(orgRole?.compedSubscription);
    if (hasActiveSub) {
      // Sub active : publication OK… sauf si l'orga a déjà atteint son quota
      // d'events actifs simultanés (Starter 5 / Business 20 / Agency 50). Dans
      // ce cas on désactive le bouton + hint clair plutôt que de laisser la
      // mutation throw EVENT_QUOTA_EXCEEDED en silence.
      const quotaStatus = await convex
        .query(convexApi.orgPublishQuotaStatus, {
          eventId,
        })
        .catch(() => null);
      if (quotaStatus?.applicable && quotaStatus.atQuota) {
        proPublishState = { kind: 'pro_at_quota', quota: quotaStatus.quota };
      } else {
        proPublishState = { kind: 'pro_with_sub' };
      }
    } else if ((credits?.credits ?? 0) > 0) {
      proPublishState = { kind: 'pro_with_credits', credits: credits!.credits };
    } else {
      proPublishState = { kind: 'pro_no_credits' };
    }
  }

  // Indicateur d'abonnement. `planTier` est `undefined` tant qu'aucun paiement
  // n'a été enregistré (= aucune galerie ouverte). On distingue 4 états :
  // pas de plan / pending (forfait choisi mais pas payé) / Essentiel payé /
  // Premium payé. Un suffix "Rétention 5 ans" est ajouté si l'upsell post-
  // mariage a étendu `galleryExpiresAt` au-delà de la durée standard du tier.
  const planTier = event.planTier;
  const pendingPlanTier = event.pendingPlanTier;
  const isPaid = !!planTier;
  const PAID_LABEL_KEY = {
    essential: 'planEssential',
    signature: 'planSignature',
    premium: 'planPremium',
  } as const;
  const PENDING_LABEL_KEY = {
    essential: 'planEssentialPending',
    signature: 'planSignaturePending',
    premium: 'planPremiumPending',
  } as const;
  const planLabel = planTier
    ? t(PAID_LABEL_KEY[planTier])
    : pendingPlanTier
      ? t(PENDING_LABEL_KEY[pendingPlanTier])
      : t('planNone');
  const STANDARD_RETENTION_MS: Record<'essential' | 'signature' | 'premium', number> = {
    essential: 30 * 24 * 60 * 60 * 1000,
    signature: 30 * 24 * 60 * 60 * 1000,
    premium: 365 * 24 * 60 * 60 * 1000,
  };
  const hasUpsell =
    !!planTier &&
    typeof event.galleryExpiresAt === 'number' &&
    event.galleryExpiresAt - event.eventDate >
      STANDARD_RETENTION_MS[planTier] + 24 * 60 * 60 * 1000;

  const headerSection = (
    <div className="flex flex-col gap-5">
      {user?.role !== 'couple' ? (
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase transition-colors hover:text-[color:var(--color-ink-900)]"
        >
          <ArrowLeft className="h-3 w-3" strokeWidth={2} aria-hidden />
          {t('backToDashboard')}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-4">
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
            {event.coupleNames.partnerA}{' '}
            <span style={{ color: 'var(--color-gold-500)' }}>&amp;</span>{' '}
            {event.coupleNames.partnerB}
          </h1>
          <p className="text-sm text-[color:var(--color-ink-500)]">{event.title}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PlanBadge
            tier={planTier}
            // Event d'agence : le forfait n'est pas une décision de cet écran.
            coveredByOrganization={!eventNeedsConsumerPlan(event)}
            label={eventNeedsConsumerPlan(event) ? planLabel : t('planByOrganization')}
            upsellSuffix={hasUpsell ? t('planUpsellSuffix') : null}
            activateLabel={t('activatePlan')}
          />
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[10px] tracking-[0.18em] uppercase"
            style={{ background: statusCfg.bg, color: statusCfg.fg }}
          >
            <span
              aria-hidden
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ background: statusCfg.dot }}
            />
            {tDash(statusCfg.labelKey)}
          </span>
        </div>
      </div>
    </div>
  );

  const pilotSection = (
    <section
      id="publier"
      className="flex scroll-mt-24 flex-col gap-5 rounded-3xl border border-[color:var(--color-border)] bg-white p-7 shadow-[var(--shadow-soft)]"
    >
      <div className="flex flex-col gap-2">
        <span className="font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-gold-700)] uppercase">
          {t('pilotEyebrow')}
        </span>
        <h2
          className="font-display"
          style={{
            fontSize: 'clamp(1.5rem, 2.4vw, 2rem)',
            lineHeight: 1.15,
            letterSpacing: '-0.018em',
            color: 'var(--color-ink-900)',
          }}
        >
          {t('pilotTitle')}
        </h2>
        {(() => {
          // Hint à afficher en haut de la section "Pilotez votre mariage".
          // - Pro avec sub OU credits → message standard `draftHint`
          // - Pro sans sub ni credits → message PAYG dédié
          // - Particulier payé → `draftHint`
          // - Particulier sans plan → `publishLockedHint`
          if (!isDraft) return null;
          if (proPublishState.kind === 'pro_no_credits') {
            return (
              <p className="text-sm leading-relaxed text-[color:var(--color-ink-500)] sm:text-base">
                {t('publishLockedHintPayg')}
              </p>
            );
          }
          if (proPublishState.kind === 'pro_at_quota') {
            return (
              <p className="text-sm leading-relaxed text-[color:var(--color-ink-500)] sm:text-base">
                {t('publishLockedHintQuota', { quota: proPublishState.quota })}
              </p>
            );
          }
          if (
            proPublishState.kind === 'pro_with_sub' ||
            proPublishState.kind === 'pro_with_credits' ||
            isPaid
          ) {
            return (
              <p className="text-sm leading-relaxed text-[color:var(--color-ink-500)] sm:text-base">
                {t('draftHint')}
              </p>
            );
          }
          return (
            <p className="text-sm leading-relaxed text-[color:var(--color-ink-500)] sm:text-base">
              {t('publishLockedHint')}
            </p>
          );
        })()}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3">
        <form action={togglePublishAction} className="w-full">
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="action" value={isDraft ? 'publish' : 'unpublish'} />
          <Button
            type="submit"
            variant={isDraft ? 'primary' : 'outline'}
            size="md"
            className="w-full"
            disabled={
              isDraft &&
              !isPaid &&
              proPublishState.kind !== 'pro_with_sub' &&
              proPublishState.kind !== 'pro_with_credits'
            }
            title={
              isDraft && proPublishState.kind === 'pro_no_credits'
                ? t('publishLockedHintPayg')
                : isDraft && proPublishState.kind === 'pro_at_quota'
                  ? t('publishLockedHintQuota', { quota: proPublishState.quota })
                  : isDraft && !isPaid && proPublishState.kind === 'particulier'
                    ? t('publishLockedHint')
                    : undefined
            }
          >
            {isDraft ? (
              <>
                <Sparkles className="h-4 w-4" strokeWidth={2} aria-hidden />
                {t('publish')}
              </>
            ) : (
              <>
                <Archive className="h-4 w-4" strokeWidth={2} aria-hidden />
                {t('unpublish')}
              </>
            )}
          </Button>
        </form>
        <Link
          href={`/events/${eventId}/preview` as never}
          className={cn(buttonVariants({ variant: 'outline', size: 'md' }), 'w-full')}
        >
          <Eye className="h-4 w-4" strokeWidth={2} aria-hidden />
          {t('previewInvitation')}
        </Link>
      </div>
    </section>
  );

  const broadcastSection = (
    <div id="envoyer" className="scroll-mt-24">
      <BroadcastInvitationsCard
        eventId={eventId}
        eventStatus={event.status}
        counts={{
          total: counts.total,
          invited: counts.invited,
          withPhone: counts.withPhone,
        }}
        delivery={{
          total: delivery.total,
          delivered: delivery.delivered,
          pending: delivery.queued + delivery.sent,
          undelivered: delivery.undelivered,
          failed: delivery.failed,
          undeliveredRate: delivery.undeliveredRate,
        }}
      />
    </div>
  );

  const statsSection = (
    <LiveGuestStats eventId={eventId} initialCounts={counts} maxGuests={event.maxGuests} />
  );

  // Un mariage porté par une agence est couvert par l'abonnement (ou le compte
  // offert) de l'organisation : lui proposer un forfait particulier ferait dire
  // à l'écran l'inverse de ce que fait `decidePublishGate`.
  const billingCurrency = await getRequestBillingCurrency();
  const upgradeSection = !eventNeedsConsumerPlan(event) ? null : (
    <div id="upgrade" className="flex scroll-mt-24 flex-col gap-4">
      <UpgradeCard
        eventId={eventId}
        currentTier={event.planTier}
        currency={billingCurrency}
        guestCount={event.guestCount}
      />
      {/* Upsell HD post-event : réservé à un event Premium (l'Essentiel n'a pas
          de galerie à conserver ; le serveur le refuse aussi). */}
      {event.planTier === 'premium' ? (
        <PostEventUpsellCard
          eventId={eventId}
          currency={billingCurrency}
          purchased={event.hdUpsellPurchasedAt !== undefined}
          photoBook={photoBookOrder ? { status: photoBookOrder.status } : null}
        />
      ) : null}
    </div>
  );

  // ---------- Accueil ludique : phrase, compte à rebours, parcours, outils ----------
  // Server Component : horloge lue une fois au rendu (même dérogation que
  // events/[eventId]/gallery/page.tsx).
  // eslint-disable-next-line react-hooks/purity -- Server Component, no re-render concern
  const nowMs = Date.now();
  const days = daysUntil(event.eventDate, nowMs);
  const firstName = user?.fullName?.trim().split(/\s+/)[0];

  const planCovered =
    isPaid ||
    !eventNeedsConsumerPlan(event) ||
    proPublishState.kind === 'pro_with_sub' ||
    proPublishState.kind === 'pro_with_credits';
  const journey = computeJourney({
    hasVenue: Boolean(event.venue?.name?.trim()),
    guestCount: counts.total,
    invitedCount: counts.invited,
    planCovered,
    status: event.status,
  });
  const NEXT_HREF = {
    details: `/events/${eventId}/edit`,
    guests: `/events/${eventId}/guests`,
    plan: '#upgrade',
    publish: '#publier',
    send: '#envoyer',
  } as const;
  const nextCopy = journey.next
    ? {
        eyebrow: tHome('nextEyebrow'),
        title: tHome(`steps.${journey.next}.title`),
        body: tHome(`steps.${journey.next}.body`),
        cta: tHome(`steps.${journey.next}.cta`),
        href: NEXT_HREF[journey.next],
      }
    : {
        eyebrow: tHome('doneEyebrow'),
        title: tHome('allDone.title'),
        body: tHome('allDone.body'),
        cta: tHome('allDone.cta'),
        href: `/events/${eventId}/seating`,
      };

  const summary =
    days < 0
      ? tHome('past')
      : `${tHome('daysLeft', { days })} ${
          counts.total > 0
            ? tHome('repliesSummary', { attending: counts.attending, pending: counts.pending })
            : tHome('noGuestsYet')
        }`.trim();

  const dateLong = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: event.timezone,
  }).format(new Date(event.eventDate));

  const heroSection = (
    <CountdownHero
      greeting={firstName ? tHome('greeting', { name: firstName }) : tHome('greetingNoName')}
      summary={summary}
      countdownLabel={tHome('countdownLabel')}
      countdownValue={
        days > 0
          ? tHome('countdownValue', { days })
          : days === 0
            ? tHome('countdownToday')
            : tHome('countdownPast')
      }
      dateLine={dateLong}
      venueLine={event.venue?.name?.trim() || tHome('venueTbd')}
    />
  );

  const journeySection = (
    <JourneyTrack
      journey={journey}
      copy={{
        title: tHome('journeyTitle'),
        progress: tHome('journeyProgress', { done: journey.doneCount, total: journey.total }),
        labels: {
          details: tHome('steps.details.label'),
          guests: tHome('steps.guests.label'),
          plan: tHome('steps.plan.label'),
          publish: tHome('steps.publish.label'),
          send: tHome('steps.send.label'),
        },
        next: nextCopy,
      }}
    />
  );

  const tiles: ToolTile[] = [
    {
      key: 'guests',
      href: `/events/${eventId}/guests`,
      Icon: Users,
      title: tHome('tools.guests.title'),
      line: tHome('tools.guests.line', { total: counts.total }),
      figure: String(counts.total),
    },
    {
      key: 'seating',
      href: `/events/${eventId}/seating`,
      Icon: Armchair,
      title: tHome('tools.seating.title'),
      line: tHome('tools.seating.line'),
    },
    {
      key: 'preview',
      href: `/events/${eventId}/preview`,
      Icon: Eye,
      title: tHome('tools.preview.title'),
      line: tHome('tools.preview.line'),
    },
    {
      key: 'message',
      href: `/events/${eventId}/messaging`,
      Icon: MessageCircle,
      title: tHome('tools.message.title'),
      line: tHome('tools.message.line'),
    },
    {
      key: 'gallery',
      href: `/events/${eventId}/gallery`,
      Icon: Camera,
      title: tHome('tools.gallery.title'),
      line: tHome('tools.gallery.line'),
    },
    {
      key: 'checkin',
      href: `/events/${eventId}/check-in`,
      Icon: QrCode,
      title: tHome('tools.checkin.title'),
      line: tHome('tools.checkin.line'),
    },
  ];
  const toolsSection = <ToolTiles title={tHome('toolsTitle')} tiles={tiles} />;

  return (
    <AppShell userName={user?.fullName} coupleNav={await coupleNavFor(event)}>
      <div className="container-page flex flex-col gap-10 py-10 sm:py-14">
        {/* Pour un compte particulier (couple) cette page EST le dashboard
            (redirect depuis /dashboard). Lecture de haut en bas : où j'en
            suis (phrase + compte à rebours), quoi faire maintenant (parcours,
            une seule prochaine action), puis les outils. Brouillon : la
            publication remonte ; publié : les réponses et l'envoi remontent. */}
        {headerSection}
        {heroSection}
        {journeySection}
        {isDraft ? (
          <>
            {toolsSection}
            {pilotSection}
            {broadcastSection}
            {upgradeSection}
          </>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
              {statsSection}
              {broadcastSection}
            </div>
            {toolsSection}
            {pilotSection}
            {upgradeSection}
          </>
        )}
        <NotificationsPanel hideWhenEmpty />
      </div>
    </AppShell>
  );
}

/**
 * Indicateur d'abonnement à côté du badge de statut. Sans plan, sert aussi
 * de point d'entrée vers la section UpgradeCard plus bas dans la page (ancre
 * `#upgrade`). Avec plan, affiche le tier et un suffix optionnel si l'upsell
 * post-mariage a été activé.
 *
 * `coveredByOrganization` coupe le lien : sur un mariage d'agence, la section
 * `#upgrade` n'existe pas et il n'y a pas de forfait à activer. Le badge ne
 * doit pas non plus rester muet — « Aucun forfait » laisserait croire qu'il
 * manque quelque chose à payer.
 */
function PlanBadge({
  tier,
  label,
  upsellSuffix,
  activateLabel,
  coveredByOrganization = false,
}: {
  tier: 'essential' | 'signature' | 'premium' | undefined;
  label: string;
  upsellSuffix: string | null;
  activateLabel: string;
  coveredByOrganization?: boolean;
}) {
  const colors = tier
    ? {
        bg: 'oklch(95% 0.04 78)',
        fg: 'var(--color-gold-700)',
        dot: 'var(--color-gold-500)',
      }
    : {
        bg: 'oklch(96% 0.012 78)',
        fg: 'var(--color-ink-500)',
        dot: 'var(--color-ink-300)',
      };

  const content = (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[10px] tracking-[0.18em] uppercase"
      style={{ background: colors.bg, color: colors.fg }}
    >
      <span
        aria-hidden
        className="inline-block h-1.5 w-1.5 rounded-full"
        style={{ background: colors.dot }}
      />
      {label}
      {upsellSuffix ? <span className="font-sans normal-case">{upsellSuffix}</span> : null}
    </span>
  );

  if (!tier && !coveredByOrganization) {
    return (
      <a
        href="#upgrade"
        aria-label={activateLabel}
        className="focus-ring rounded-full transition-opacity hover:opacity-80"
      >
        {content}
      </a>
    );
  }
  return content;
}
