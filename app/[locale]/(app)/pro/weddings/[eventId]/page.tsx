import type { Metadata } from 'next';
import type { ComponentProps } from 'react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ClipboardList, ArrowUpRight } from 'lucide-react';
import { Link, redirect } from '@/i18n/navigation';
import { requireProContext } from '@/lib/pro/require-pro-context';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import { ProSidebarShell } from '@/components/pro/pro-sidebar-shell';
import { WeddingHubClient } from '@/components/pro/weddings/wedding-hub';
import { CoupleLinkCard } from '@/components/pro/couple-link-card';
import { PRO_TIER_LIMITS, effectiveProTier, proPlanKind } from '@/lib/payments/entitlements';
import { loadEventOrNotFound } from '@/lib/events/load-event';
import { subscribedTier } from '@/convex/lib/proOffer';
import { cookies, headers } from 'next/headers';
import { GEO_CURRENCY_COOKIE, resolveBillingCurrency } from '@/lib/payments/billing-currency';
import { detectCountryFromHeaders } from '@/lib/payments/country';
import { formatAmount } from '@/lib/payments/plans';
import { PRO_EXTRA_GUEST_BLOCK_PRICES } from '@/lib/payments/subscriptions';
import { nowMs } from '@/lib/pro/format';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('ProPages');
  return { title: t('weddingHubMetaTitle') };
}

const DAY = 86_400_000;
const TIER_LABEL: Record<'starter' | 'business' | 'agency', string> = {
  starter: 'Starter',
  business: 'Business',
  agency: 'Agency',
};

export default async function ProWeddingHubPage({
  params,
}: {
  params: Promise<{ locale: string; eventId: string }>;
}) {
  const { locale, eventId } = await params;
  setRequestLocale(locale);
  const { org, user } = await requireProContext(locale);
  const convex = getAuthedConvexClient();

  // Id mal formé → 404 (INT-012), pas un 500.
  const event = await loadEventOrNotFound(convex, eventId);
  if (event.organizationId !== org._id) {
    redirect({ href: '/pro/weddings', locale });
  }

  const [counts, budget, planning, orgEvents, guests, cockpit, seatingPlan, coupleLinks] =
    await Promise.all([
      convex.query(convexApi.countGuestsByEvent, { eventId }),
      convex.query(convexApi.budgetListByEvent, { eventId }),
      convex.query(convexApi.planningListByEvent, { eventId }),
      convex.query(convexApi.listOrgEvents, {
        organizationId: org._id,
      }),
      convex.query(convexApi.listGuestsByEvent, { eventId }),
      convex.query(convexApi.proCockpit, {}),
      // Le plan de table requiert l'entitlement seatingPlan ; on dégrade en null sinon.
      convex.query(convexApi.getSeatingPlan, { eventId }).catch(() => null),
      convex.query(convexApi.coupleLinks, { eventId }).catch(() => []),
    ]);

  const tier = effectiveProTier(org);
  const now = nowMs();
  const quotaTier = subscribedTier(org, now);
  // Prix du bloc de 50 invités, dans la devise du pays de facturation (HT).
  const guestCurrency =
    resolveBillingCurrency({
      cookie: (await cookies()).get(GEO_CURRENCY_COOKIE)?.value,
      country: detectCountryFromHeaders(await headers()),
    }) === 'USD'
      ? 'USD'
      : 'EUR';
  const extraGuestsBlockPrice = formatAmount(
    PRO_EXTRA_GUEST_BLOCK_PRICES[guestCurrency],
    guestCurrency,
    locale,
  );
  // Quota mensuel de messages : n'existe que pour l'ancien abonnement.
  const messageQuota: [number, number] | undefined =
    tier && proPlanKind(org) === 'legacy'
      ? [
          cockpit?.usage.whatsappMessagesThisMonth ?? 0,
          PRO_TIER_LIMITS[tier].whatsappMessagesPerMonth,
        ]
      : undefined;
  const plannedMinor = (budget?.lines ?? []).reduce((s, l) => s + l.plannedMinor, 0);
  const paidMinor = (budget?.lines ?? []).reduce((s, l) => s + l.paidMinor, 0);
  const tasksDue = (planning?.tasks ?? []).filter(
    (t) => !t.done && t.dueDate != null && t.dueDate <= now + 7 * DAY,
  ).length;
  const activeCount = orgEvents.filter((e) => e.status === 'active').length;

  const dateLabel = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: event!.timezone || 'UTC',
  }).format(new Date(event!.eventDate));

  const tRsvp = await getTranslations('RsvpEditor');

  return (
    <ProSidebarShell
      current="weddings"
      org={{
        name: org.name,
        primaryColor: org.primaryColor,
        tier,
        plan: proPlanKind(org),
        role: org.myRole,
      }}
      user={{ name: user?.fullName }}
      eventsUsed={activeCount}
    >
      <WeddingHubClient
        initialStatus={event!.status}
        data={{
          eventId: event!._id,
          coupleA: event!.coupleNames.partnerA,
          coupleB: event!.coupleNames.partnerB,
          dateLabel,
          jminus: Math.max(0, Math.ceil((event!.eventDate - now) / DAY)),
          venue: event!.venue?.name,
          plan: tier ? TIER_LABEL[tier] : '—',
          eventNo: activeCount,
          // Quota simultané : seulement sous abonnement (le serveur ne l'applique
          // pas aux crédits, chaque mariage y est payé à l'unité).
          eventCap: quotaTier ? PRO_TIER_LIMITS[quotaTier].activeEvents : null,
          publishBlocked:
            event!.status !== 'active' &&
            quotaTier !== null &&
            activeCount >= PRO_TIER_LIMITS[quotaTier].activeEvents,
          // Plafond réel du serveur : 200 + invités achetés en dépassement.
          guestCap: event!.maxGuests,
          canBuyGuests: org.myRole === 'owner' || org.myRole === 'admin',
          extraGuestsBlockPrice,
          guestTotal: counts.total,
          rsvp: { confirmed: counts.attending, declined: counts.declined, pending: counts.pending },
          budgetTotalMinor: plannedMinor,
          budgetEngagedPct: plannedMinor > 0 ? Math.round((paidMinor / plannedMinor) * 100) : 0,
          tasksDue,
          guests: guests.map((g) => ({
            _id: g._id,
            fullName: g.fullName,
            phone: g.phone,
            category: g.category,
            plusOnesAllowed: g.plusOnesAllowed,
            rsvpStatus: g.rsvpStatus,
          })),
          messageQuota,
          // `tables.shape` du schéma partage 7 formes avec le seating
          // /mon-mariage ; le hub agence ne gère que round/rect. Cast sûr
          // (typé, pas d'any) : un event agence n'a jamais de forme exotique.
          seatingPlan: seatingPlan as ComponentProps<
            typeof WeddingHubClient
          >['data']['seatingPlan'],
        }}
      />
      <div className="container-page flex flex-col gap-4 pb-12">
        <Link
          href={`/pro/weddings/${event!._id}/rsvp` as never}
          className="focus-ring group flex items-center justify-between gap-4 rounded-2xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-6 py-5 transition-colors hover:border-[color:var(--color-border-strong)]"
        >
          <span className="flex items-center gap-3">
            <span
              aria-hidden
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-[color:var(--color-primary-soft)] text-[color:var(--color-primary)]"
            >
              <ClipboardList className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-medium text-[color:var(--color-foreground)]">
                {tRsvp('title')}
              </span>
              <span className="text-xs text-[color:var(--color-muted-foreground)]">
                {tRsvp('subtitle')}
              </span>
            </span>
          </span>
          <ArrowUpRight
            className="h-4 w-4 flex-shrink-0 text-[color:var(--color-muted-foreground)] transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
        <CoupleLinkCard eventId={event!._id} initialLinks={coupleLinks} />
      </div>
    </ProSidebarShell>
  );
}
