import { redirect } from 'next/navigation';
import { cookies, headers } from 'next/headers';
import { getLocale, getTranslations } from 'next-intl/server';
import {
  Zap,
  RefreshCw,
  Calendar,
  CreditCard,
  ShieldCheck,
  ArrowRight,
  Download,
  Receipt,
  type LucideIcon,
} from 'lucide-react';
import { parsePlanIntent } from '@/lib/auth/plan-intent';
import { getSession } from '@/lib/auth/session';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import {
  PRO_CREDIT_PACKS,
  PRO_CREDIT_PACK_ORDER,
  STUDIO_FAIR_USE_WEDDINGS_PER_YEAR,
  SUBSCRIPTION_TIER_PRICES,
  SUBSCRIPTION_TIER_ANNUAL_PRICES,
} from '@/lib/payments/subscriptions';
import { formatAmount, formatHeadlineAmount, type Currency } from '@/lib/payments/plans';
import { GEO_CURRENCY_COOKIE, resolveBillingCurrency } from '@/lib/payments/billing-currency';
import { detectCountryFromHeaders } from '@/lib/payments/country';
import { Button } from '@/components/ui/button';
import { ProSidebarShell } from '@/components/pro/pro-sidebar-shell';
import { QuotaGauges } from '@/components/pro/quota-gauges';
import { OfferUsage } from '@/components/pro/offer-usage';
import { proPlanKind, seatLimitForOrg } from '@/lib/payments/entitlements';
import { ProOfferCards, type ProOfferPack } from '@/components/pro/pro-offer-cards';
import { CancelSubscriptionButton } from '@/components/pro/billing-dialogs';
import { AccountingExport } from '@/components/pro/accounting-export';
import { listSubscriptionInvoices, type SubscriptionInvoice } from '@/lib/payments/drivers/stripe';
import {
  recentMonths,
  BILLING_INVOICE_STATUS,
  type BillingInvoiceStatus,
} from '@/lib/pro/billing-export';
import { nowMs } from '@/lib/pro/format';
import { subscribeAction, openBillingPortalAction, payAsYouGoAction } from './actions';
import { pageTitle } from '@/lib/seo/page-title';

export const generateMetadata = pageTitle('proBilling');

const BILLING_ERROR_CODES = [
  'forbidden',
  'payments_not_configured',
  'checkout_failed',
  'invalid_tier',
  'email_required',
  'no_customer',
] as const;

/** Clé i18n (`Billing.errors.*`) d'un code d'erreur d'action de facturation. */
function billingErrorKey(code: string | undefined) {
  const known = (BILLING_ERROR_CODES as readonly string[]).includes(code ?? '');
  return `errors.${known ? code : 'checkout_failed'}` as 'errors.checkout_failed';
}

const STATUS_COLOR: Record<string, { bg: string; fg: string; dot: string }> = {
  trialing: {
    bg: 'oklch(28% 0.022 78)',
    fg: 'oklch(85% 0.04 78)',
    dot: 'oklch(78% 0.075 78)',
  },
  active: {
    bg: 'oklch(26% 0.04 145)',
    fg: 'oklch(82% 0.07 145)',
    dot: 'oklch(72% 0.08 145)',
  },
  past_due: {
    bg: 'oklch(28% 0.04 25)',
    fg: 'oklch(82% 0.07 22)',
    dot: 'oklch(72% 0.09 20)',
  },
  canceled: {
    bg: 'oklch(28% 0.012 78)',
    fg: 'oklch(72% 0.018 65)',
    dot: 'oklch(72% 0.018 65)',
  },
  unpaid: {
    bg: 'oklch(28% 0.04 25)',
    fg: 'oklch(82% 0.07 22)',
    dot: 'oklch(72% 0.09 20)',
  },
};

function formatPrice(amountMinor: number, locale: string): string {
  return `${(amountMinor / 100).toLocaleString(locale, { minimumFractionDigits: 0 })} €`;
}

function formatPaygAmount(amountMinor: number, currency: string, locale: string): string {
  const amount = amountMinor / 100;
  if (currency === 'EUR') return `${amount.toLocaleString(locale, { minimumFractionDigits: 2 })} €`;
  if (currency === 'XOF') return `${amount.toLocaleString(locale)} FCFA`;
  return `${amount.toLocaleString(locale)} ${currency}`;
}

function formatPaygDate(timestamp: number, locale: string): string {
  return new Date(timestamp).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function truncateSessionId(value: string): string {
  if (value.length <= 18) return value;
  return `${value.slice(0, 8)}…${value.slice(-6)}`;
}

function formatPeriodEnd(timestamp: number | undefined, locale: string): string | null {
  if (!timestamp) return null;
  return new Date(timestamp).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

const INV_TONE: Record<'ok' | 'warn' | 'muted' | 'danger', string> = {
  ok: 'bg-[oklch(26%_0.04_145)] text-[oklch(82%_0.07_145)]',
  warn: 'bg-[oklch(28%_0.022_78)] text-[oklch(85%_0.04_78)]',
  muted: 'bg-[color:var(--color-surface-elevated)] text-[color:var(--color-muted-foreground)]',
  danger: 'bg-[oklch(28%_0.04_25)] text-[oklch(82%_0.07_22)]',
};

function formatInvDate(ts: number, locale: string): string {
  return new Date(ts).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatInvPeriod(
  start: number | undefined,
  end: number | undefined,
  locale: string,
): string {
  if (!start || !end) return '—';
  const s = new Date(start).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  const e = new Date(end).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return `${s} → ${e}`;
}

/** Cellule clé/valeur de la carte « Abonnement actuel » (design Facturation). */
function BillingCell({ Icon, k, v }: { Icon: LucideIcon; k: string; v: string }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface-elevated)] px-3.5 py-3">
      <span className="font-mono text-[9px] tracking-[0.14em] text-[color:var(--color-muted-foreground)] uppercase">
        {k}
      </span>
      <span className="inline-flex items-center gap-1.5 text-sm text-[color:var(--color-foreground)]">
        <Icon
          className="h-3.5 w-3.5 flex-shrink-0 text-[color:var(--color-blush-300)]"
          strokeWidth={1.9}
          aria-hidden
        />
        {v}
      </span>
    </div>
  );
}

export default async function ProBillingPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    kind?: string;
    code?: string;
    plan?: string;
    billing?: string;
  }>;
}) {
  const session = await getSession();
  if (!session) redirect('/sign-in?next=%2Fpro%2Fbilling' as never);

  const locale = await getLocale();
  const tBilling = await getTranslations('Billing');
  const tp = await getTranslations('ProPages');
  const tMain = await getTranslations('Pro.main');

  const convex = getAuthedConvexClient();
  const org = await convex.query(convexApi.myOrganization, {});
  if (!org) redirect('/pro/onboarding');

  const user = await convex.query(convexApi.currentUser, {});
  const params = await searchParams;
  // SEC2-001 : abonnement, PAYG, portail et export réservés owner/admin.
  const canManageBilling = org.myRole === 'owner' || org.myRole === 'admin';
  const intent = parsePlanIntent(params.plan, params.billing);
  const suggested = intent?.kind === 'pro' ? intent : null;
  const banner =
    params.status === 'success' && params.kind === 'payg'
      ? { kind: 'success' as const, text: tBilling('paygSuccessBanner') }
      : params.status === 'success'
        ? { kind: 'success' as const, text: tBilling('subscribeSuccessBanner') }
        : params.status === 'cancel'
          ? { kind: 'info' as const, text: tBilling('cancelledBanner') }
          : params.status === 'error'
            ? { kind: 'error' as const, text: tBilling(billingErrorKey(params.code)) }
            : null;

  const paygCredits = (await convex.query(convexApi.getPaygCreditsByOrganization, {
    organizationId: org._id,
  })) ?? { credits: 0, nextExpiry: null };

  const paygHistory = await convex.query(convexApi.listPaygPurchasesByOrganization, {
    organizationId: org._id,
  });

  // Factures d'abonnement Stripe (vide si Stripe non configuré / pas de client).
  let subscriptionInvoices: SubscriptionInvoice[] = [];
  if (org.stripeCustomerId) {
    try {
      subscriptionInvoices = await listSubscriptionInvoices(org.stripeCustomerId);
    } catch {
      subscriptionInvoices = [];
    }
  }
  const exportMonths = recentMonths(nowMs(), 6);

  const currentTier = org.subscriptionTier;
  // Offre v3 affichée HT, dans la devise du pays de facturation (EUR ou USD).
  const offerCurrency: Currency =
    resolveBillingCurrency({
      cookie: (await cookies()).get(GEO_CURRENCY_COOKIE)?.value,
      country: detectCountryFromHeaders(await headers()),
    }) === 'USD'
      ? 'USD'
      : 'EUR';
  const ht = (minor: number) =>
    tBilling('offer.priceHt', { price: formatHeadlineAmount(minor, offerCurrency, locale) });
  const offerPacks: ProOfferPack[] = PRO_CREDIT_PACK_ORDER.map((pack) => {
    const def = PRO_CREDIT_PACKS[pack];
    const minor = def.prices[offerCurrency];
    return {
      pack,
      credits: def.credits,
      priceLabel: ht(minor),
      perWeddingLabel: formatAmount(Math.round(minor / def.credits), offerCurrency, locale),
    };
  });
  const suggestedOffer =
    suggested?.plan === 'agency'
      ? ('studio' as const)
      : suggested?.plan === 'pack5' || suggested?.plan === 'pack12'
        ? suggested.plan
        : suggested?.plan === 'payg'
          ? ('single' as const)
          : undefined;

  // Consommation réelle (réutilise l'agrégat du cockpit) pour les jauges de quotas.
  const cockpit = await convex.query(convexApi.proCockpit, {});
  const usage = cockpit?.usage ?? null;
  const planKind = cockpit ? proPlanKind(cockpit.org) : 'none';
  const nowForUsage = nowMs();
  const periodEndLabel = formatPeriodEnd(org.subscriptionPeriodEnd, locale);
  const hasActive =
    org.subscriptionStatus === 'active' ||
    org.subscriptionStatus === 'trialing' ||
    org.subscriptionStatus === 'past_due';
  const statusCfg = org.subscriptionStatus ? STATUS_COLOR[org.subscriptionStatus] : undefined;

  return (
    <ProSidebarShell
      current="billing"
      org={{
        name: org.name,
        primaryColor: org.primaryColor,
        tier: org.subscriptionTier ?? null,
        plan: planKind,
        role: org.myRole,
      }}
      user={{ name: user?.fullName }}
      eventsUsed={undefined}
    >
      <div className="container-page mx-auto flex max-w-5xl flex-col gap-10 py-12 sm:py-16">
        <header className="flex flex-col gap-3">
          <span className="font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-muted-foreground)] uppercase">
            {tBilling('eyebrow')}
          </span>
          <h1
            className="font-display text-balance"
            style={{
              fontSize: 'clamp(2rem, 4.5vw, 3rem)',
              lineHeight: 1.05,
              letterSpacing: '-0.022em',
              color: 'var(--color-foreground)',
            }}
          >
            {tBilling('title')}
          </h1>
          <p className="text-base leading-relaxed text-[color:var(--color-muted-foreground)] sm:text-lg">
            {tBilling.rich('subtitle', {
              name: org.name,
              strong: (chunks) => <strong>{chunks}</strong>,
            })}
          </p>
        </header>

        {banner ? (
          <div
            role={banner.kind === 'error' ? 'alert' : 'status'}
            data-testid="billing-banner"
            className={`rounded-2xl border px-5 py-4 text-sm ${
              banner.kind === 'success'
                ? 'border-[color:var(--color-sage-700)] bg-[oklch(26%_0.04_145)] text-[oklch(82%_0.07_145)]'
                : banner.kind === 'error'
                  ? 'border-[color:var(--color-danger)] text-[color:var(--color-danger-text,var(--color-danger))]'
                  : 'border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-foreground)]'
            }`}
          >
            {banner.text}
          </div>
        ) : null}

        {/* Abonnement actuel — carte détaillée (design Facturation) */}
        {currentTier && org.subscriptionStatus ? (
          <section
            className="flex flex-col gap-5 rounded-3xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-6 sm:p-7"
            data-testid="current-subscription"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="font-display text-2xl text-[color:var(--color-foreground)]">
                    {SUBSCRIPTION_TIER_PRICES[currentTier].label}
                  </h3>
                  {statusCfg ? (
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[9px] tracking-[0.18em] uppercase"
                      style={{ background: statusCfg.bg, color: statusCfg.fg }}
                    >
                      <span
                        aria-hidden
                        className="inline-block h-1.5 w-1.5 rounded-full"
                        style={{ background: statusCfg.dot }}
                      />
                      {tBilling(
                        `status.${org.subscriptionStatus}` as Parameters<typeof tBilling>[0],
                      ) ?? org.subscriptionStatus}
                    </span>
                  ) : null}
                </div>
                <span className="flex items-baseline gap-1.5">
                  <span className="font-display text-3xl text-[color:var(--color-foreground)] tabular-nums">
                    {formatPrice(SUBSCRIPTION_TIER_PRICES[currentTier].amountMinor, locale)}
                  </span>
                  <span className="text-sm text-[color:var(--color-muted-foreground)]">
                    {tp('billingPerMonth')}
                  </span>
                </span>
              </div>
              <span className="font-mono text-[10px] tracking-[0.18em] text-[color:var(--color-muted-foreground)] uppercase">
                {tp('billingAgencySubscription')}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <BillingCell
                Icon={RefreshCw}
                k={tp('billingCellBillingCycle')}
                v={tp('billingCellMonthly')}
              />
              <BillingCell
                Icon={Calendar}
                k={tp('billingCellNextRenewal')}
                v={hasActive && periodEndLabel ? periodEndLabel : '—'}
              />
              <BillingCell
                Icon={CreditCard}
                k={tp('billingCellPaymentMethod')}
                v={org.stripeCustomerId ? tp('billingCellCardViaStripe') : tp('billingCellNone')}
              />
              <BillingCell
                Icon={ShieldCheck}
                k={tp('billingCellPlan')}
                v={`${SUBSCRIPTION_TIER_PRICES[currentTier].label}`}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canManageBilling && org.stripeCustomerId ? (
                <form action={openBillingPortalAction}>
                  <Button type="submit" variant="primary" size="md" data-testid="open-portal">
                    {tBilling('manageSubscription')}
                  </Button>
                </form>
              ) : null}
              {canManageBilling ? (
                <a
                  href="#plans"
                  className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--color-border-strong)] px-4 py-2 text-sm text-[color:var(--color-foreground)] transition-colors hover:border-[color:var(--color-blush-400)]"
                >
                  <RefreshCw className="h-4 w-4" strokeWidth={1.9} aria-hidden />
                  {tp('billingChangePlan')}
                </a>
              ) : null}
              <span className="flex-1" />
              {canManageBilling && org.stripeCustomerId && hasActive && org.myRole === 'owner' ? (
                <CancelSubscriptionButton
                  planLabel={SUBSCRIPTION_TIER_PRICES[currentTier].label}
                  renewalLabel={periodEndLabel ?? tp('billingEndOfPeriod')}
                  action={openBillingPortalAction}
                />
              ) : null}
            </div>
          </section>
        ) : (
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-7">
            <span className="font-display text-xl text-[color:var(--color-foreground)]">
              {tBilling('noSubscription')}
            </span>
            {canManageBilling ? (
              <a
                href="#plans"
                className="inline-flex items-center gap-1.5 text-sm text-[color:var(--color-blush-300)] hover:underline"
              >
                {tp('billingChoosePlan')}{' '}
                <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden />
              </a>
            ) : null}
          </section>
        )}

        {/* Consommation / quotas */}
        {usage && cockpit && currentTier && planKind === 'legacy' ? (
          <QuotaGauges tier={currentTier} usage={usage} />
        ) : null}
        {usage && cockpit && (planKind === 'credits' || planKind === 'studio') ? (
          <OfferUsage
            kind={planKind}
            heading={tMain(
              planKind === 'studio' ? 'offerUsage.studioHeading' : 'offerUsage.creditsHeading',
            )}
            activeWeddings={usage.activeEvents}
            seatsUsed={usage.seatsUsed}
            seatLimit={seatLimitForOrg(cockpit.org, nowForUsage)}
            credits={cockpit.org.paygCredits}
            creditAccessUntil={cockpit.org.creditAccessUntil}
            studioWeddingsThisYear={usage.studioWeddingsThisYear}
            studioFairUse={STUDIO_FAIR_USE_WEDDINGS_PER_YEAR}
            now={nowForUsage}
            t={tMain}
            locale={locale}
          />
        ) : null}

        {!canManageBilling ? (
          <p
            role="note"
            data-testid="billing-manager-only"
            className="rounded-2xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-5 py-4 text-sm text-[color:var(--color-muted-foreground)]"
          >
            {tBilling('managerOnlyNote')}
          </p>
        ) : (
          <>
            <div id="plans" className="scroll-mt-6">
              <ProOfferCards
                packs={offerPacks}
                studioPriceLabel={tBilling('offer.perYear', {
                  price: ht(SUBSCRIPTION_TIER_ANNUAL_PRICES.agency.prices[offerCurrency]),
                })}
                studioFairUse={STUDIO_FAIR_USE_WEDDINGS_PER_YEAR}
                isStudio={currentTier === 'agency' && hasActive}
                suggested={suggestedOffer}
                buyPackAction={payAsYouGoAction}
                subscribeAction={subscribeAction}
              />
            </div>
          </>
        )}

        {paygCredits.credits > 0 ? (
          <p
            className="flex items-center gap-2 text-sm text-[color:var(--color-muted-foreground)]"
            data-testid="payg-credits-badge"
          >
            <Zap
              className="h-4 w-4 text-[color:var(--color-gold-500)]"
              strokeWidth={2}
              aria-hidden
            />
            {tBilling('paygCreditsAvailable', { count: paygCredits.credits })}
            {paygCredits.nextExpiry ? (
              <span data-testid="payg-credits-expiry">
                {' · '}
                {tBilling('paygCreditsExpiry', {
                  count: paygCredits.nextExpiry.credits,
                  date: new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(
                    new Date(paygCredits.nextExpiry.at),
                  ),
                })}
              </span>
            ) : null}
          </p>
        ) : null}

        {/* Historique des achats Pay-as-you-go (50 derniers, MVP sans pagination) */}
        <section
          className="rounded-2xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-6"
          data-testid="payg-history"
        >
          <header className="mb-4 flex flex-col gap-1">
            <span className="font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-muted-foreground)] uppercase">
              Pay-as-you-go
            </span>
            <h3
              className="font-display"
              style={{
                fontSize: 'clamp(1.125rem, 1.6vw, 1.375rem)',
                letterSpacing: '-0.018em',
                color: 'var(--color-foreground)',
              }}
            >
              {tBilling('paygHistoryTitle')}
            </h3>
          </header>

          {paygHistory.length === 0 ? (
            <p
              className="text-sm text-[color:var(--color-muted-foreground)]"
              data-testid="payg-history-empty"
            >
              {tBilling('paygHistoryEmpty')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm" data-testid="payg-history-table">
                <thead>
                  <tr className="border-b border-[color:var(--color-border)] text-left">
                    <th className="py-2 pr-4 font-mono text-[10px] tracking-[0.18em] text-[color:var(--color-muted-foreground)] uppercase">
                      {tBilling('paygHistoryDate')}
                    </th>
                    <th className="py-2 pr-4 font-mono text-[10px] tracking-[0.18em] text-[color:var(--color-muted-foreground)] uppercase">
                      {tBilling('paygHistoryAmount')}
                    </th>
                    <th className="py-2 font-mono text-[10px] tracking-[0.18em] text-[color:var(--color-muted-foreground)] uppercase">
                      {tBilling('paygHistoryReference')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paygHistory.map((purchase) => (
                    <tr
                      key={purchase._id}
                      className="border-b border-[color:var(--color-border)]/60 last:border-b-0"
                      data-testid="payg-history-row"
                    >
                      <td className="py-3 pr-4 text-[color:var(--color-foreground)]">
                        {formatPaygDate(purchase.createdAt, locale)}
                      </td>
                      <td className="py-3 pr-4 text-[color:var(--color-foreground)] tabular-nums">
                        {formatPaygAmount(purchase.amountMinor, purchase.currency, locale)}
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-[color:var(--color-muted-foreground)]">
                        <a
                          href={`https://dashboard.stripe.com/payments/${purchase.stripeSessionId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline-offset-2 hover:underline"
                          title={purchase.stripeSessionId}
                        >
                          {truncateSessionId(purchase.stripeSessionId)}
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Factures d'abonnement (Stripe) */}
        <section
          className="rounded-2xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-6"
          data-testid="subscription-invoices"
        >
          <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-muted-foreground)] uppercase">
                {tp('billingSubscriptionEyebrow')}
              </span>
              <h3
                className="font-display"
                style={{
                  fontSize: 'clamp(1.125rem, 1.6vw, 1.375rem)',
                  letterSpacing: '-0.018em',
                  color: 'var(--color-foreground)',
                }}
              >
                {tp('billingInvoicesHeading')}
              </h3>
            </div>
            {subscriptionInvoices.length > 0 ? (
              <span className="font-mono text-[11px] text-[color:var(--color-muted-foreground)]">
                {tp('billingTotalPaid')}{' '}
                <b className="text-[color:var(--color-foreground)]">
                  {formatPrice(
                    subscriptionInvoices
                      .filter((i) => i.status === 'paid')
                      .reduce((s, i) => s + i.amountMinor, 0),
                    locale,
                  )}
                </b>
              </span>
            ) : null}
          </header>

          {subscriptionInvoices.length === 0 ? (
            <div
              className="flex items-center gap-3 rounded-xl border border-dashed border-[color:var(--color-border-strong)] bg-[color:var(--color-surface)]/40 px-5 py-6 text-sm text-[color:var(--color-muted-foreground)]"
              data-testid="invoices-empty"
            >
              <Receipt className="h-5 w-5 flex-shrink-0" strokeWidth={1.6} aria-hidden />
              {tp('billingInvoicesEmpty')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[color:var(--color-border)] text-left font-mono text-[9px] tracking-[0.18em] text-[color:var(--color-muted-foreground)] uppercase">
                    <th className="px-3 py-2.5 font-medium">{tp('billingInvoiceNumber')}</th>
                    <th className="px-3 py-2.5 font-medium">{tp('billingInvoiceDate')}</th>
                    <th className="px-3 py-2.5 font-medium">{tp('billingInvoicePeriod')}</th>
                    <th className="px-3 py-2.5 text-right font-medium">
                      {tp('billingInvoiceAmount')}
                    </th>
                    <th className="px-3 py-2.5 font-medium">{tp('billingInvoiceStatus')}</th>
                    <th className="px-3 py-2.5 text-right font-medium">
                      {tp('billingInvoiceDocument')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {subscriptionInvoices.map((inv) => {
                    const meta = BILLING_INVOICE_STATUS[inv.status as BillingInvoiceStatus] ?? {
                      label: inv.status,
                      tone: 'muted' as const,
                    };
                    return (
                      <tr
                        key={inv.id}
                        className="border-b border-[color:var(--color-border)]/60 last:border-0"
                      >
                        <td className="px-3 py-3 font-mono text-xs font-medium text-[color:var(--color-foreground)]">
                          {inv.id}
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-[color:var(--color-muted-foreground)]">
                          {formatInvDate(inv.date, locale)}
                        </td>
                        <td className="px-3 py-3 text-xs text-[color:var(--color-ink-700)]">
                          {formatInvPeriod(inv.periodStart, inv.periodEnd, locale)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs text-[color:var(--color-foreground)] tabular-nums">
                          {formatPrice(inv.amountMinor, locale)}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${INV_TONE[meta.tone]}`}
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-current opacity-80"
                              aria-hidden
                            />
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right">
                          {inv.pdfUrl || inv.hostedUrl ? (
                            <a
                              href={inv.pdfUrl ?? inv.hostedUrl ?? '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--color-border)] px-2.5 py-1.5 text-xs text-[color:var(--color-muted-foreground)] hover:border-[color:var(--color-blush-400)] hover:text-[color:var(--color-foreground)]"
                            >
                              <Download className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden />
                              PDF
                            </a>
                          ) : (
                            <span className="text-xs text-[color:var(--color-muted-foreground)]">
                              —
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Export comptable mensuel */}
        {canManageBilling ? <AccountingExport months={exportMonths} /> : null}

        <footer className="text-center font-mono text-[10px] tracking-[0.24em] text-[color:var(--color-muted-foreground)] uppercase">
          {tBilling('securePaymentFooter')}
        </footer>
      </div>
    </ProSidebarShell>
  );
}
