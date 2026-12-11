import { getTranslations, setRequestLocale } from 'next-intl/server';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  MapPin,
  Camera,
  MessageCircle,
  QrCode,
  Users,
  UserPlus,
  Eye,
  Send,
  Sparkles,
  Archive,
  Settings,
  Armchair,
} from 'lucide-react';
import { Link, redirect } from '@/i18n/navigation';
import { getSession } from '@/lib/auth/session';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import { Button, buttonVariants } from '@/components/ui/button';
import { AppShell } from '@/components/app/app-shell';
import { coupleNavFor, daysUntil } from '@/lib/couple/nav';
import { JOURNEY_STEPS, resolveJourney } from '@/lib/couple/journey';
import { CoupleJourney } from '@/components/couple/journey';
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

  // --- Où en est ce mariage ? ------------------------------------------------
  // eslint-disable-next-line react-hooks/purity -- Server Component, horloge lue une fois
  const days = daysUntil(event.eventDate, Date.now());
  const journey = resolveJourney({ status: event.status, daysUntil: days, counts });
  const tj = await getTranslations('CoupleHome');
  const canPublish =
    isPaid ||
    proPublishState.kind === 'pro_with_sub' ||
    proPublishState.kind === 'pro_with_credits';
  const publishBlockedHint =
    proPublishState.kind === 'pro_no_credits'
      ? t('publishLockedHintPayg')
      : proPublishState.kind === 'pro_at_quota'
        ? t('publishLockedHintQuota', { quota: proPublishState.quota })
        : t('publishLockedHint');
  const remaining = Math.max(0, counts.withPhone - counts.invited);

  // Un seul bouton « Publier » par page : dans « Votre prochaine étape » quand
  // c'est le moment, sinon dans les réglages de l'invitation.
  const publishForm = (
    <form action={togglePublishAction} className="w-full sm:w-auto">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="action" value={isDraft ? 'publish' : 'unpublish'} />
      <Button
        type="submit"
        variant={isDraft ? 'primary' : 'outline'}
        size={isDraft ? 'lg' : 'md'}
        className="w-full"
        disabled={isDraft && !canPublish}
        title={isDraft && !canPublish ? publishBlockedHint : undefined}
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
  );
  const publishInJourney = journey.moment === 'publish';

  const primaryCta = (href: string, label: string, Icon: typeof Users) => (
    <Link
      href={href as never}
      className={cn(buttonVariants({ variant: 'primary', size: 'lg' }), 'group')}
    >
      <Icon className="h-4 w-4" strokeWidth={2} aria-hidden />
      {label}
      <ArrowRight
        className="h-4 w-4 transition-transform [@media(hover:hover)]:group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
  const secondaryCta = (href: string, label: string) => (
    <Link href={href as never} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }))}>
      {label}
    </Link>
  );
  const e = `/events/${eventId}`;

  const journeyCopy: { title: string; body: string; actions: React.ReactNode } | null = (() => {
    switch (journey.moment) {
      case 'guests':
        return {
          title: tj('guests.title'),
          body: tj('guests.body'),
          actions: (
            <>
              {primaryCta(`${e}/guests`, tj('guests.cta'), UserPlus)}
              {secondaryCta(`${e}/preview`, tj('seeInvitation'))}
            </>
          ),
        };
      case 'publish':
        return canPublish
          ? {
              title: tj('publish.title'),
              body: tj('publish.body'),
              actions: (
                <>
                  {publishForm}
                  {secondaryCta(`${e}/preview`, tj('seeInvitation'))}
                </>
              ),
            }
          : {
              title:
                proPublishState.kind === 'particulier'
                  ? tj('plan.title')
                  : tj('publish.blockedTitle'),
              body: proPublishState.kind === 'particulier' ? tj('plan.body') : publishBlockedHint,
              actions: (
                <>
                  {publishForm}
                  {proPublishState.kind === 'particulier' ? (
                    <a
                      href="#upgrade"
                      className={cn(buttonVariants({ variant: 'outline', size: 'lg' }))}
                    >
                      {tj('plan.cta')}
                    </a>
                  ) : (
                    secondaryCta('/pro/billing', tj('publish.billingCta'))
                  )}
                </>
              ),
            };
      case 'send':
        return {
          title: tj('send.title'),
          body: tj('send.body', { count: remaining }),
          actions: (
            <>
              <a
                href="#envoi"
                className={cn(buttonVariants({ variant: 'primary', size: 'lg' }), 'group')}
              >
                <Send className="h-4 w-4" strokeWidth={2} aria-hidden />
                {tj('send.cta')}
              </a>
              {secondaryCta(`${e}/messaging`, tj('send.secondary'))}
            </>
          ),
        };
      case 'numbers':
        return {
          title: tj('numbers.title'),
          body: tj('numbers.body'),
          actions: primaryCta(`${e}/guests`, tj('numbers.cta'), UserPlus),
        };
      case 'replies':
        return {
          title: tj('replies.title'),
          body: tj('replies.body', { count: counts.pending }),
          actions: (
            <>
              {primaryCta(`${e}/guests`, tj('replies.cta'), Users)}
              {secondaryCta(`${e}/seating`, tj('replies.secondary'))}
            </>
          ),
        };
      case 'seating':
        return {
          title: tj('seating.title'),
          body: tj('seating.body'),
          actions: (
            <>
              {primaryCta(`${e}/seating`, tj('seating.cta'), Armchair)}
              {secondaryCta(`${e}/guests`, tj('seating.secondary'))}
            </>
          ),
        };
      case 'day':
        return {
          title: tj('day.title'),
          body: tj('day.body'),
          actions: (
            <>
              {primaryCta(`${e}/check-in`, tj('day.cta'), QrCode)}
              {secondaryCta(`${e}/seating`, tj('day.secondary'))}
            </>
          ),
        };
      case 'after':
        return {
          title: tj('after.title'),
          body: tj('after.body'),
          actions: primaryCta(`${e}/gallery`, tj('after.cta'), Camera),
        };
      default:
        return null;
    }
  })();

  const countdownLabel =
    days === 0 ? tj('countdown.today') : days > 0 ? tj('countdown.before') : tj('countdown.after');

  const headerSection = (
    <header className="flex flex-col gap-5">
      {user?.role !== 'couple' ? (
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase transition-colors hover:text-[color:var(--color-ink-900)]"
        >
          <ArrowLeft className="h-3 w-3" strokeWidth={2} aria-hidden />
          {t('backToDashboard')}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="flex min-w-0 flex-col gap-3">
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
          <h1
            className="font-display text-balance italic"
            style={{
              fontSize: 'clamp(2.4rem, 5.5vw, 4rem)',
              lineHeight: 0.98,
              letterSpacing: '-0.03em',
              color: 'var(--color-ink-900)',
            }}
          >
            {event.coupleNames.partnerA}{' '}
            <span style={{ color: 'var(--color-gold-500)' }}>&amp;</span>{' '}
            {event.coupleNames.partnerB}
          </h1>
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-[color:var(--color-ink-700)]">
            <li className="inline-flex items-center gap-2">
              <Calendar
                className="h-4 w-4 text-[color:var(--color-blush-700)]"
                strokeWidth={1.75}
                aria-hidden
              />
              <span>
                <span className="sr-only">{t('dateSection')} : </span>
                {dateFormatted}
              </span>
            </li>
            <li className="inline-flex items-center gap-2">
              <MapPin
                className="h-4 w-4 text-[color:var(--color-blush-700)]"
                strokeWidth={1.75}
                aria-hidden
              />
              {event.venue?.name ? (
                <span>
                  <span className="sr-only">{t('venueSection')} : </span>
                  {event.venue.name}
                </span>
              ) : (
                <Link
                  href={`${e}/edit` as never}
                  className="underline decoration-[color:var(--color-border-strong)] underline-offset-4 hover:text-[color:var(--color-ink-900)]"
                >
                  {tj('addVenue')}
                </Link>
              )}
            </li>
          </ul>
          {event.title ? (
            <p className="text-xs text-[color:var(--color-ink-500)]">{event.title}</p>
          ) : null}
        </div>
      </div>
    </header>
  );

  const countdownAside =
    journey.moment === 'closed' ? null : (
      <div className="flex h-40 w-40 flex-col items-center justify-center rounded-full border border-[color:var(--color-blush-200)] bg-white/80 text-center shadow-[var(--shadow-soft)]">
        <span
          className="font-display text-[color:var(--color-blush-700)] italic"
          style={{ fontSize: '3.25rem', lineHeight: 1, letterSpacing: '-0.03em' }}
        >
          {Math.abs(days)}
        </span>
        <span className="mt-1.5 max-w-[7.5rem] font-mono text-[9px] leading-snug tracking-[0.2em] text-[color:var(--color-ink-500)] uppercase">
          {countdownLabel}
        </span>
      </div>
    );

  const journeySection = journeyCopy ? (
    <CoupleJourney
      eyebrow={tj('eyebrow')}
      title={journeyCopy.title}
      body={journeyCopy.body}
      steps={JOURNEY_STEPS.map((key) => ({ key, label: tj(`steps.${key}`) }))}
      currentIndex={journey.index}
      actions={journeyCopy.actions}
      aside={countdownAside}
    />
  ) : null;

  const quickLinks: { href: string; label: string; hint: string; Icon: typeof Users }[] = [
    { href: `${e}/guests`, label: t('manageGuests'), hint: tj('quick.guests'), Icon: Users },
    { href: `${e}/seating`, label: t('openSeating'), hint: tj('quick.seating'), Icon: Armchair },
    { href: `${e}/check-in`, label: t('openCheckIn'), hint: tj('quick.checkin'), Icon: QrCode },
    { href: `${e}/gallery`, label: t('openGallery'), hint: tj('quick.gallery'), Icon: Camera },
  ];

  const guestsSection = (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <span className="font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-blush-700)] uppercase">
          {t('guestsEyebrow')}
        </span>
        <h2 className="font-display text-2xl text-[color:var(--color-ink-900)] italic">
          {t('guestsTitle')}
        </h2>
        <p className="text-sm leading-relaxed text-[color:var(--color-ink-500)]">
          {t('guestsSummary', {
            total: counts.total,
            attending: counts.attending,
            max: event.maxGuests,
          })}
        </p>
      </div>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {quickLinks.map(({ href, label, hint, Icon }) => (
          <li key={href}>
            <Link
              href={href as never}
              className="focus-ring group flex h-full flex-col gap-3 rounded-2xl border border-[color:var(--color-border)] bg-white p-5 shadow-[var(--shadow-soft)] transition-all hover:-translate-y-0.5 hover:border-[color:var(--color-blush-300)] hover:shadow-[var(--shadow-lifted)]"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[color:var(--color-blush-50)] text-[color:var(--color-blush-700)]">
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
              </span>
              <span className="flex flex-col gap-1">
                <span className="text-sm font-medium text-[color:var(--color-ink-900)]">
                  {label}
                </span>
                <span className="text-xs leading-relaxed text-[color:var(--color-ink-500)]">
                  {hint}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );

  const invitationLinks: { href: string; label: string; Icon: typeof Users }[] = [
    { href: `${e}/preview`, label: t('previewInvitation'), Icon: Eye },
    { href: `${e}/messaging`, label: t('customizeMessage'), Icon: MessageCircle },
    { href: `${e}/edit`, label: t('editDetails'), Icon: Settings },
  ];

  const pilotSection = (
    <section className="flex flex-col gap-4 rounded-3xl border border-[color:var(--color-border)] bg-white p-6 shadow-[var(--shadow-soft)]">
      <div className="flex flex-col gap-1">
        <span className="font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-gold-700)] uppercase">
          {t('pilotEyebrow')}
        </span>
        <h2 className="font-display text-2xl text-[color:var(--color-ink-900)] italic">
          {t('pilotTitle')}
        </h2>
        {isDraft && !publishInJourney ? (
          <p className="text-sm leading-relaxed text-[color:var(--color-ink-500)]">
            {canPublish ? t('draftHint') : publishBlockedHint}
          </p>
        ) : null}
      </div>
      <ul className="flex flex-col">
        {invitationLinks.map(({ href, label, Icon }) => (
          <li key={href} className="border-t border-[color:var(--color-border)] first:border-t-0">
            <Link
              href={href as never}
              className="focus-ring group flex items-center gap-3 rounded-lg py-3 text-sm text-[color:var(--color-ink-900)] transition-colors hover:text-[color:var(--color-blush-700)]"
            >
              <Icon
                className="h-4 w-4 text-[color:var(--color-ink-500)] group-hover:text-[color:var(--color-blush-700)]"
                strokeWidth={1.75}
                aria-hidden
              />
              <span className="flex-1">{label}</span>
              <ArrowRight
                className="h-3.5 w-3.5 text-[color:var(--color-ink-300)] transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
          </li>
        ))}
      </ul>
      {publishInJourney ? null : publishForm}
    </section>
  );

  const broadcastSection = (
    <div id="envoi" className="scroll-mt-24">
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

  return (
    <AppShell userName={user?.fullName} coupleNav={await coupleNavFor(event)}>
      {/* Pour un compte particulier (couple) cette page EST l'accueil (redirect
          depuis /dashboard). Lecture de haut en bas :
            1. qui, quand, où ;
            2. « Votre prochaine étape » — une seule action mise en avant ;
            3. le pouls du mariage (réponses, envoi) à gauche, les réglages de
               l'invitation à droite ;
            4. les accès du quotidien, puis le forfait. */}
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-5 py-10 sm:px-8 sm:py-12">
        {headerSection}
        {journeySection}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start">
          <div className="flex min-w-0 flex-col gap-6">
            {statsSection}
            {broadcastSection}
          </div>
          <div className="flex min-w-0 flex-col gap-6">
            {pilotSection}
            <NotificationsPanel />
          </div>
        </div>
        {guestsSection}
        {upgradeSection}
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
