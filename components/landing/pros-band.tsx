'use client';

import { motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { analytics } from '@/lib/analytics/posthog-client';
import { formatAmount, type Currency } from '@/lib/payments/plans';
import { PAYG_PRO_PRICE } from '@/lib/payments/subscriptions';
import { useEffectiveCurrency } from '@/stores/currency-store';
import { inViewOnce, scrollReveal, scrollRevealParent } from '@/lib/motion/presets';
import { SectionKicker } from './section-kicker';

/**
 * Landing — bandeau « wedding planners » (refonte déc. 2026).
 *
 * La landing reste adressée aux couples, mais la cible prioritaire du
 * lancement est le wedding planner indépendant au paiement par mariage
 * (`.context/strategie-marketing-2026-12.md`, §4.1). Un planner qui arrive
 * sur l'accueil doit trouver sa porte d'entrée sans fouiller le pied de page :
 * un seul bandeau, la phrase de positionnement, le prix au mariage et le lien
 * vers `/pros`.
 *
 * Habillé dans l'univers sombre du back-office agence (charbon brun-violet,
 * accents gold) pour signaler qu'on change d'audience.
 *
 * Prix : Pay-as-you-go pro, devise du pays (cookie `wbb_ccy`), jamais de la
 * langue (règle devise v2.4).
 */
export function LandingProsBand({ defaultCurrency }: { defaultCurrency: Currency }) {
  const t = useTranslations('Landing.prosBand');
  const locale = useLocale();
  const currency = useEffectiveCurrency(defaultCurrency);
  const price = formatAmount(PAYG_PRO_PRICE.prices[currency], currency, locale);

  return (
    <section id="pros" className="container-wide py-20 sm:py-24">
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={inViewOnce}
        variants={scrollRevealParent}
        data-theme="dark"
        className="relative isolate grid gap-12 overflow-hidden rounded-[2.5rem] px-8 py-14 sm:px-14 sm:py-16 lg:grid-cols-[1.35fr_0.65fr] lg:items-end lg:gap-16"
        style={{ background: 'oklch(19% 0.018 330)', color: 'oklch(95% 0.01 80)' }}
      >
        <div
          aria-hidden
          className="absolute inset-0 -z-10"
          style={{
            background:
              'radial-gradient(55% 70% at 100% 0%, oklch(55% 0.08 80 / 28%) 0%, transparent 70%), radial-gradient(40% 60% at 0% 100%, oklch(60% 0.09 20 / 22%) 0%, transparent 70%)',
          }}
        />

        <div className="flex flex-col">
          <motion.div variants={scrollReveal}>
            <SectionKicker n="06" tone="dark">
              {t('kicker')}
            </SectionKicker>
            <span
              className="mt-6 block font-mono text-[10px] tracking-[0.28em] uppercase"
              style={{ color: 'oklch(80% 0.08 80)' }}
            >
              {t('eyebrow')}
            </span>
          </motion.div>
          <motion.h2
            variants={scrollReveal}
            className="font-display mt-5 max-w-2xl text-balance italic"
            style={{
              fontSize: 'clamp(2.25rem, 5vw, 4rem)',
              lineHeight: 0.98,
              letterSpacing: '-0.03em',
            }}
          >
            {t('title')}
          </motion.h2>
          <motion.p
            variants={scrollReveal}
            className="mt-6 max-w-2xl text-base leading-relaxed sm:text-lg"
            style={{ color: 'oklch(85% 0.012 80)' }}
          >
            {t('body')}
          </motion.p>
          <motion.div
            variants={scrollReveal}
            className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <Link
              href="/pros"
              onClick={() =>
                analytics.ctaClicked({ source: 'pros_band', destination: '/pros', audience: 'pro' })
              }
              className={cn(
                buttonVariants({ variant: 'primary', size: 'lg' }),
                'group w-full justify-center sm:w-auto',
              )}
            >
              {t('ctaPrimary')}
              <ArrowRight
                className="ml-1 h-4 w-4 transition-transform [@media(hover:hover)]:group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
            <Link
              href="/forfaits-pros"
              onClick={() =>
                analytics.ctaClicked({
                  source: 'pros_band',
                  destination: '/forfaits-pros',
                  audience: 'pro',
                })
              }
              className="focus-ring inline-flex justify-center px-2 py-2 text-sm underline-offset-4 hover:underline"
              style={{ color: 'oklch(88% 0.012 80)' }}
            >
              {t('ctaSecondary')}
            </Link>
          </motion.div>
        </div>

        <motion.div
          variants={scrollReveal}
          className="flex flex-col border-t pt-8 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-12"
          style={{ borderColor: 'oklch(100% 0 0 / 12%)' }}
        >
          <span
            className="font-display italic"
            style={{
              fontSize: 'clamp(3rem, 6vw, 4.5rem)',
              lineHeight: 1,
              letterSpacing: '-0.03em',
            }}
          >
            {price}
          </span>
          <span className="mt-2 text-base" style={{ color: 'oklch(85% 0.012 80)' }}>
            {t('priceLabel')}
          </span>
          <span
            className="mt-5 font-mono text-[10px] tracking-[0.24em] uppercase"
            style={{ color: 'oklch(75% 0.012 80)' }}
          >
            {t('priceNote')}
          </span>
        </motion.div>
      </motion.div>
    </section>
  );
}
