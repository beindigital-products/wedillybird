'use client';

import { motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { Calendar, Check, ShieldCheck, Sparkles, Star } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { buttonVariants } from '@/components/ui/button';
import { analytics } from '@/lib/analytics/posthog-client';
import {
  PLANS,
  formatAmount,
  formatHeadlineAmount,
  getPlanPrice,
  getUpsellPrice,
  priceFontSizeClamp,
  PLAN_ORDER,
  type Currency,
  type PlanTier,
} from '@/lib/payments/plans';
import { useEffectiveCurrency } from '@/stores/currency-store';
import { cn } from '@/lib/cn';
import { inViewOnce, scrollReveal, scrollRevealParent } from '@/lib/motion/presets';
import { SectionKicker } from './section-kicker';

/** Features propres à chaque formule (celles de la formule précédente exclues). */
const EXTRA_KEYS: Record<PlanTier, readonly string[]> = {
  essential: PLANS.essential.featureKeys,
  signature: PLANS.signature.featureKeys.filter((k) => !PLANS.essential.featureKeys.includes(k)),
  premium: PLANS.premium.featureKeys.filter((k) => !PLANS.signature.featureKeys.includes(k)),
};

/** Libellé « Tout X, plus : » affiché en tête des formules supérieures. */
const INHERIT_KEY: Partial<Record<PlanTier, 'allEssentialIncluded' | 'allSignatureIncluded'>> = {
  signature: 'allEssentialIncluded',
  premium: 'allSignatureIncluded',
};

interface Props {
  /**
   * Devise par défaut à utiliser tant que l'utilisateur n'a pas overridé
   * via le sélecteur footer (dérivée de la locale côté server).
   */
  defaultCurrency: Currency;
}

/**
 * Landing — Pricing 3 cartes (grille v3 : Essentiel, Signature, Prestige).
 *
 * EUR est la source de vérité. Le composant affiche les montants convertis
 * dans la devise effective (override utilisateur via le store, sinon devise
 * par défaut de la locale).
 */
export function LandingPricingCards({ defaultCurrency }: Props) {
  const currency = useEffectiveCurrency(defaultCurrency);
  const locale = useLocale();
  // getPlanPrice/getUpsellPrice appliquent l'override USD marché (cf. plans.ts)
  // avant de retomber sur la conversion EUR pour les autres devises.
  const priceOf = (tier: PlanTier) =>
    formatHeadlineAmount(getPlanPrice(tier, currency), currency, locale);
  const upsellPriceLabel = formatAmount(getUpsellPrice(currency), currency, locale);

  const t = useTranslations('Landing');
  const tPlans = useTranslations('Plans');
  const tCommon = useTranslations('Common');

  const tiers = PLAN_ORDER.map((tier) => ({
    tier,
    price: priceOf(tier),
    recommended: tier === 'signature',
  }));

  return (
    <section
      id="pricing"
      className="paper-grain relative bg-[color:var(--color-ivory-100)] py-28 sm:py-36"
    >
      <div className="container-page">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={inViewOnce}
          variants={scrollRevealParent}
          className="mx-auto mb-14 flex max-w-3xl flex-col items-center gap-3 text-center"
        >
          <motion.div variants={scrollReveal} className="mb-3">
            <SectionKicker n="08" align="center">
              {t('pricing.kicker')}
            </SectionKicker>
          </motion.div>
          <motion.h2
            variants={scrollReveal}
            className="font-display text-balance italic"
            style={{
              fontSize: 'clamp(2.25rem, 5vw, 4rem)',
              lineHeight: 0.98,
              letterSpacing: '-0.03em',
            }}
          >
            {t('pricing.title')}
          </motion.h2>
          <motion.p
            variants={scrollReveal}
            className="max-w-xl text-base text-[color:var(--color-ink-500)]"
          >
            {t('pricing.subtitle')}
          </motion.p>
        </motion.div>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={inViewOnce}
          variants={scrollRevealParent}
          className="mx-auto grid max-w-6xl gap-6 md:grid-cols-3"
        >
          {tiers.map(({ tier, price, recommended }) => {
            return (
              <motion.article
                key={tier}
                variants={scrollReveal}
                className={cn(
                  // Pas d'overflow-hidden ici : sinon le badge "Recommandé"
                  // qui déborde en -top-3.5 est coupé. L'overflow-hidden est
                  // déplacé sur le wrapper interne du sparkle.
                  'relative flex flex-col gap-6 rounded-3xl p-8 transition-[transform,box-shadow,border-color] duration-300',
                  recommended
                    ? 'group border-2 border-[color:var(--color-blush-400)] bg-white shadow-[var(--shadow-blush)] [@media(hover:hover)]:hover:-translate-y-2'
                    : 'border border-[color:var(--color-border)] bg-white shadow-[var(--shadow-soft)] [@media(hover:hover)]:hover:-translate-y-1 [@media(hover:hover)]:hover:border-[color:var(--color-border-strong)]',
                )}
              >
                {/* Sparkle gold qui traverse au hover (formule recommandée).
                    Wrapper dédié avec overflow-hidden + rounded-3xl pour
                    contenir le sparkle SANS couper le badge externe. */}
                {recommended && (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl"
                  >
                    <span
                      className="absolute inset-0 -translate-x-full opacity-0 transition-all duration-700 [@media(hover:hover)]:group-hover:translate-x-full [@media(hover:hover)]:group-hover:opacity-100"
                      style={{
                        background:
                          'linear-gradient(115deg, transparent 30%, oklch(88% 0.05 80 / 35%) 48%, oklch(78% 0.075 78 / 50%) 50%, oklch(88% 0.05 80 / 35%) 52%, transparent 70%)',
                      }}
                    />
                  </div>
                )}
                {recommended && (
                  <span
                    className="absolute -top-3.5 right-7 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tracking-wide text-white shadow-[var(--shadow-soft)]"
                    style={{
                      background:
                        'linear-gradient(135deg, oklch(72% 0.09 20) 0%, oklch(58% 0.075 80) 100%)',
                    }}
                  >
                    <Star className="h-3 w-3 fill-white" strokeWidth={2} aria-hidden />
                    {t('pricing.recommended')}
                  </span>
                )}

                <div className="flex flex-col gap-1.5">
                  <h3
                    className="font-display text-3xl italic sm:text-4xl"
                    style={{ letterSpacing: '-0.022em', lineHeight: 1.05 }}
                  >
                    {t(`pricing.${tier}.name`)}
                  </h3>
                  <p className="text-sm text-[color:var(--color-ink-500)]">
                    {t(`pricing.${tier}.description`)}
                  </p>
                </div>

                <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span
                    data-testid={`price-${tier}`}
                    className="font-display tabular-nums"
                    style={{
                      fontSize: priceFontSizeClamp(price, 'card'),
                      fontStyle: 'italic',
                      fontWeight: 300,
                      letterSpacing: '-0.025em',
                      lineHeight: 1,
                      color: 'var(--color-ink-900)',
                    }}
                  >
                    {price}
                  </span>
                  <span className="text-sm text-[color:var(--color-ink-500)]">
                    {t('pricing.perEvent')}
                  </span>
                </div>

                <ul className="flex flex-col gap-2.5 text-sm">
                  {INHERIT_KEY[tier] ? (
                    <li className="-mx-1 rounded-lg border border-dashed border-[color:var(--color-gold-300)] bg-[color:var(--color-blush-50)] px-3 py-2">
                      <span
                        aria-hidden
                        className="font-display mr-2 text-[color:var(--color-gold-700)] italic"
                      >
                        +
                      </span>
                      <span className="font-medium text-[color:var(--color-ink-900)]">
                        {tPlans(INHERIT_KEY[tier])}
                      </span>
                    </li>
                  ) : null}
                  {EXTRA_KEYS[tier].map((key) => (
                    <li key={key} className="flex items-start gap-2.5">
                      <Check
                        aria-hidden
                        className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-[color:var(--color-gold-700)]"
                        strokeWidth={2}
                      />
                      <span className="leading-relaxed text-[color:var(--color-ink-700)]">
                        {tPlans(`features.${key}` as never)}
                      </span>
                    </li>
                  ))}
                </ul>

                <Link
                  // Le forfait choisi suit le visiteur jusqu'au tunnel
                  // (`/sign-up?plan=…` → event signup_started enrichi).
                  href={{ pathname: '/sign-up', query: { plan: tier } }}
                  // Tracking : sélection de forfait particulier + clic CTA.
                  onClick={() => {
                    analytics.pricingPlanSelected({ tier, audience: 'consumer' });
                    analytics.ctaClicked({
                      source: `pricing_${tier}`,
                      plan: tier,
                      audience: 'consumer',
                      destination: '/sign-up',
                    });
                  }}
                  className={cn(
                    buttonVariants({
                      variant: recommended ? 'primary' : 'outline',
                      size: 'lg',
                    }),
                    'mt-auto w-full',
                  )}
                >
                  {tCommon('continue')}
                </Link>
              </motion.article>
            );
          })}
        </motion.div>

        {/* Upsell post-event */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0, transition: { duration: 0.55, delay: 0.15 } }}
          viewport={inViewOnce}
          className="mx-auto mt-10 max-w-3xl"
        >
          <div
            data-testid="upsell-note"
            className="relative overflow-hidden rounded-3xl border border-[color:var(--color-blush-200)] p-7"
            style={{
              background:
                'linear-gradient(135deg, oklch(98% 0.012 25) 0%, oklch(95% 0.022 85) 100%)',
            }}
          >
            <div className="flex items-start gap-5">
              <span
                aria-hidden
                className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl"
                style={{ background: 'oklch(91% 0.045 22)', color: 'var(--color-blush-700)' }}
              >
                <Sparkles className="h-5 w-5" strokeWidth={1.5} aria-hidden />
              </span>
              <div className="flex flex-col gap-1.5">
                <p
                  className="font-display text-xl text-[color:var(--color-ink-900)] italic sm:text-2xl"
                  style={{ letterSpacing: '-0.018em' }}
                >
                  {t('pricing.upsellTitle')}
                </p>
                <p className="text-sm leading-relaxed text-[color:var(--color-ink-500)]">
                  {t('pricing.upsellNote', { price: upsellPriceLabel })}
                </p>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Trust line */}
        <motion.ul
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1, transition: { duration: 0.6, delay: 0.25 } }}
          viewport={inViewOnce}
          className="mx-auto mt-10 flex max-w-3xl flex-wrap items-center justify-center gap-x-7 gap-y-2 text-xs text-[color:var(--color-ink-500)]"
        >
          <li className="inline-flex items-center gap-1.5">
            <ShieldCheck
              className="h-3.5 w-3.5 text-[color:var(--color-sage-700)]"
              strokeWidth={2.25}
              aria-hidden
            />
            {t('pricing.trust.refund')}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <ShieldCheck
              className="h-3.5 w-3.5 text-[color:var(--color-sage-700)]"
              strokeWidth={2.25}
              aria-hidden
            />
            {t('pricing.trust.noSubscription')}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Calendar
              className="h-3.5 w-3.5 text-[color:var(--color-champagne-700)]"
              strokeWidth={2.25}
              aria-hidden
            />
            {t('pricing.trust.freePostpone')}
          </li>
        </motion.ul>

        {/* Mention fiscale — uniquement en USD (marché US : prix affichés HT,
            la sales tax locale s'ajoute à la caisse). */}
        {currency === 'USD' && (
          <p className="mx-auto mt-4 max-w-3xl text-center text-xs text-[color:var(--color-ink-500)]">
            {tPlans('usTaxNote')}
          </p>
        )}
      </div>
    </section>
  );
}
