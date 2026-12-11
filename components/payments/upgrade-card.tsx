'use client';

import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { PLANS, formatAmount, type Currency, type PlanTier } from '@/lib/payments/plans';
import { checkoutAmountMinor } from '@/lib/payments/upgrade-pricing';
import { GUEST_CAP_ESSENTIAL, GUEST_CAP_SIGNATURE } from '@/convex/lib/guestCap';
import { useEffectiveCurrency } from '@/stores/currency-store';

/** Codes d'erreur de `/api/checkout` qui ont un message traduit ; le reste → `unknown`. */
const KNOWN_ERRORS = new Set([
  'invalid_input',
  'invalid_plan_price',
  'forbidden',
  'payment_record_failed',
  'stripe_driver_not_configured',
  'plan_not_an_upgrade',
  'guest_limit_exceeded',
  'event_not_found',
  'mock_payments_disabled',
  'network',
]);

function errorKey(code: string): string {
  const key = code.toLowerCase();
  return KNOWN_ERRORS.has(key) ? key : 'unknown';
}

interface Props {
  eventId: string;
  /** Current event plan. Undefined = unpaid draft (must purchase before publishing). */
  currentTier: PlanTier | undefined;
  /**
   * Devise par défaut du rendu serveur. Côté client, la devise effective suit le
   * pays de facturation (cookie `wbb_ccy`) ou le choix explicite du visiteur —
   * jamais la langue (FON-006).
   */
  currency: Currency;
  /** Nombre d'invités déjà saisis : l'Essentiel (120) et Signature (250) sont bloqués au-delà de leur plafond (FON2-001). */
  guestCount?: number;
}

const UPGRADE_TARGETS: Record<'unpaid' | 'essential' | 'signature', PlanTier[]> = {
  unpaid: ['essential', 'signature', 'premium'],
  essential: ['signature', 'premium'],
  signature: ['premium'],
};

const PLAN_CAP: Partial<Record<PlanTier, number>> = {
  essential: GUEST_CAP_ESSENTIAL,
  signature: GUEST_CAP_SIGNATURE,
};

export function UpgradeCard({
  eventId,
  currentTier,
  currency: serverCurrency,
  guestCount = 0,
}: Props) {
  const currency = useEffectiveCurrency(serverCurrency);
  const locale = useLocale();
  const t = useTranslations('Upgrade');
  const tPlans = useTranslations('Plans');
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [selecting, setSelecting] = useState<PlanTier | null>(null);

  if (currentTier === 'premium') {
    return (
      <p className="rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5 text-sm text-[color:var(--color-muted)]">
        {t('alreadyPremium')}
      </p>
    );
  }

  const upgrades = UPGRADE_TARGETS[currentTier ?? 'unpaid'];

  function handleSelect(plan: PlanTier) {
    setError(null);
    setSelecting(plan);
    startTransition(async () => {
      try {
        const res = await fetch('/api/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ eventId, plan, currency }),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          setError(body.error ?? 'UNKNOWN');
          setSelecting(null);
          return;
        }
        const body = (await res.json()) as { redirectUrl: string };
        window.location.assign(body.redirectUrl);
      } catch {
        setError('NETWORK');
        setSelecting(null);
      }
    });
  }

  return (
    <section
      className="flex flex-col gap-4 rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5"
      data-testid="upgrade-card"
    >
      <header className="flex flex-col gap-1">
        <h2 className="font-display text-xl font-semibold">{t('title')}</h2>
        <p className="text-sm text-[color:var(--color-muted)]">{t('subtitle')}</p>
      </header>
      <ul
        className={cn(
          'grid grid-cols-1 gap-3',
          // Une seule carte à proposer (Essentiel → Premium) : pleine largeur,
          // pas une colonne vide à côté (VIS-018).
          upgrades.length === 2 && 'sm:grid-cols-2',
          upgrades.length > 2 && 'sm:grid-cols-3',
        )}
      >
        {upgrades.map((plan) => {
          // Un SEUL montant : ce qu'il reste à payer (le prix plein pour un forfait
          // neuf, la différence pour Essentiel → Premium, FON-009).
          const price = checkoutAmountMinor(plan, currentTier, currency);
          if (!price) return null;
          const planCap = PLAN_CAP[plan];
          const overCap = planCap !== undefined && guestCount > planCap;
          return (
            <li
              key={plan}
              className="flex flex-col gap-3 rounded-lg border border-[color:var(--color-border)] p-4"
              data-testid={`upgrade-plan-${plan}`}
            >
              <div className="flex items-baseline justify-between">
                <span className="font-display text-lg font-semibold">{t(`plans.${plan}`)}</span>
                <span className="font-display text-lg" data-testid={`upgrade-price-${plan}`}>
                  {formatAmount(price.amountMinor, currency, locale)}
                </span>
              </div>
              {price.credit > 0 ? (
                <p className="text-sm font-medium" data-testid="upgrade-remaining">
                  {t('upgradeRemaining', {
                    paid: formatAmount(price.credit, currency, locale),
                    amount: formatAmount(price.amountMinor, currency, locale),
                    total: formatAmount(price.fullMinor, currency, locale),
                  })}
                </p>
              ) : null}
              {PLANS[plan].galleryRetentionDays > 0 ? (
                <p className="text-sm font-medium">
                  {t('galleryRetention', { days: PLANS[plan].galleryRetentionDays })}
                </p>
              ) : (
                <p className="text-sm font-medium">{tPlans('retentionShort', { days: 0 })}</p>
              )}
              <ul className="flex flex-col gap-1.5 text-xs">
                {PLANS[plan].featureKeys.map((key) => (
                  <li key={key} className="flex items-start gap-1.5">
                    <span aria-hidden className="mt-0.5 text-[color:var(--color-accent)]">
                      ✓
                    </span>
                    <span>{tPlans(`features.${key}` as const)}</span>
                  </li>
                ))}
              </ul>
              {overCap ? (
                <p
                  role="alert"
                  data-testid={`${plan}-over-cap`}
                  className="text-sm text-[color:var(--color-danger-text,var(--color-danger))]"
                >
                  {t('essentialOverCap', {
                    count: guestCount,
                    cap: planCap,
                    excess: guestCount - (planCap ?? 0),
                  })}
                </p>
              ) : null}
              <Button
                onClick={() => handleSelect(plan)}
                disabled={pending || overCap}
                data-testid={`upgrade-cta-${plan}`}
              >
                {selecting === plan && pending ? t('redirecting') : t('selectPlan')}
              </Button>
            </li>
          );
        })}
      </ul>
      {error ? (
        <p
          role="alert"
          className="text-sm text-[color:var(--color-danger-text,var(--color-danger))]"
        >
          {t(`errors.${errorKey(error)}` as const)}
        </p>
      ) : null}
    </section>
  );
}
