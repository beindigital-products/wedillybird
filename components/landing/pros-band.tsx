'use client';

import { motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight, Check, X } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { analytics } from '@/lib/analytics/posthog-client';
import { formatHeadlineAmount, type Currency } from '@/lib/payments/plans';
import {
  PAYG_PRO_PRICE,
  PRO_CREDIT_PACKS,
  SUBSCRIPTION_TIER_ANNUAL_PRICES,
} from '@/lib/payments/subscriptions';
import { useEffectiveCurrency } from '@/stores/currency-store';
import { inViewOnce, scrollReveal, scrollRevealParent } from '@/lib/motion/presets';
import { SectionKicker } from './section-kicker';

/**
 * Landing — chapitre « wedding planners » (refonte V7, déc. 2026).
 *
 * La cible prioritaire du lancement est le wedding planner indépendant, au
 * paiement par mariage (`.context/strategie-marketing-2026-12.md`, §4.1-4.2).
 * Ce chapitre remplace l'ancien bandeau : pleine largeur, dans l'univers sombre
 * du back-office, il porte tout l'argumentaire du plan —
 *
 *  - la catégorie : les invités, de l'invitation à l'entrée de la salle ;
 *  - l'adversaire : le tableur et les relances à la main (aucun concurrent
 *    n'est nommé) ;
 *  - l'offre : le prix au mariage HT, sans abonnement, puis les packs
 *    dégressifs et le Studio annuel (grille v3).
 *
 * Prix : Pay-as-you-go pro, devise du pays (cookie `wbb_ccy`), jamais de la
 * langue (règle devise v2.4).
 */
const SWAPS = ['list', 'reminders', 'door'] as const;
const INCLUDED = ['guests', 'whatsapp', 'seating', 'checkin'] as const;

export function LandingProsBand({ defaultCurrency }: { defaultCurrency: Currency }) {
  const t = useTranslations('Landing.prosBand');
  const locale = useLocale();
  const currency = useEffectiveCurrency(defaultCurrency);
  const price = formatHeadlineAmount(PAYG_PRO_PRICE.prices[currency], currency, locale);
  const ht = (minor: number) =>
    t('packs.ht', { price: formatHeadlineAmount(minor, currency, locale) });
  const packLines = [
    { key: 'pack5', price: ht(PRO_CREDIT_PACKS.pack5.prices[currency]) },
    { key: 'pack12', price: ht(PRO_CREDIT_PACKS.pack12.prices[currency]) },
    { key: 'studio', price: ht(SUBSCRIPTION_TIER_ANNUAL_PRICES.agency.prices[currency]) },
  ] as const;

  return (
    <section
      id="pros"
      data-theme="dark"
      className="relative isolate overflow-hidden py-24 sm:py-32"
      style={{ background: 'oklch(17% 0.016 330)', color: 'oklch(95% 0.01 80)' }}
    >
      <div
        aria-hidden
        className="absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(45% 55% at 100% 0%, oklch(55% 0.08 80 / 24%) 0%, transparent 70%), radial-gradient(40% 50% at 0% 100%, oklch(60% 0.09 20 / 20%) 0%, transparent 70%)',
        }}
      />

      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={inViewOnce}
        variants={scrollRevealParent}
        className="container-wide"
      >
        <motion.div variants={scrollReveal}>
          <SectionKicker n="02" tone="dark">
            {t('kicker')}
          </SectionKicker>
        </motion.div>

        <div className="mt-8 grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-end lg:gap-20">
          <motion.h2
            variants={scrollReveal}
            className="font-display text-balance italic"
            style={{
              fontSize: 'clamp(2.4rem, 5.6vw, 4.75rem)',
              lineHeight: 0.96,
              letterSpacing: '-0.035em',
            }}
          >
            {t('title')} <span style={{ color: 'oklch(84% 0.07 22)' }}>{t('titleAccent')}</span>
          </motion.h2>
          <motion.p
            variants={scrollReveal}
            className="max-w-xl text-base leading-relaxed sm:text-lg"
            style={{ color: 'oklch(85% 0.012 80)' }}
          >
            {t('body')}
          </motion.p>
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-[1.25fr_0.75fr] lg:gap-8">
          {/* Le tableur, ligne à ligne */}
          <motion.div
            variants={scrollReveal}
            className="flex flex-col overflow-hidden rounded-[2rem] border"
            style={{ borderColor: 'oklch(100% 0 0 / 10%)', background: 'oklch(100% 0 0 / 3%)' }}
          >
            <div
              className="grid grid-cols-2 border-b font-mono text-[10px] tracking-[0.26em] uppercase"
              style={{ borderColor: 'oklch(100% 0 0 / 10%)' }}
            >
              <span className="px-6 py-4 sm:px-8" style={{ color: 'oklch(72% 0.012 80)' }}>
                {t('swaps.beforeLabel')}
              </span>
              <span
                className="border-l px-6 py-4 sm:px-8"
                style={{ borderColor: 'oklch(100% 0 0 / 10%)', color: 'oklch(82% 0.08 80)' }}
              >
                {t('swaps.afterLabel')}
              </span>
            </div>
            {SWAPS.map((key, i) => (
              <div
                key={key}
                className={cn('grid flex-1 grid-cols-2 items-stretch', i > 0 && 'border-t')}
                style={{ borderColor: 'oklch(100% 0 0 / 8%)' }}
              >
                <div className="flex items-center gap-3 px-6 py-6 sm:px-8 sm:py-7">
                  <X
                    className="h-4 w-4 shrink-0"
                    strokeWidth={2}
                    style={{ color: 'oklch(68% 0.1 25)' }}
                    aria-hidden
                  />
                  <p
                    className="text-sm leading-relaxed sm:text-base"
                    style={{ color: 'oklch(76% 0.012 80)' }}
                  >
                    {t(`swaps.${key}.before`)}
                  </p>
                </div>
                <div
                  className="flex items-center gap-3 border-l px-6 py-6 sm:px-8 sm:py-7"
                  style={{ borderColor: 'oklch(100% 0 0 / 10%)' }}
                >
                  <Check
                    className="h-4 w-4 shrink-0"
                    strokeWidth={2.4}
                    style={{ color: 'oklch(78% 0.1 150)' }}
                    aria-hidden
                  />
                  <div>
                    <h3 className="font-display text-xl italic sm:text-2xl">
                      {t(`swaps.${key}.title`)}
                    </h3>
                    <p
                      className="mt-1.5 text-sm leading-relaxed"
                      style={{ color: 'oklch(85% 0.012 80)' }}
                    >
                      {t(`swaps.${key}.after`)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </motion.div>

          {/* L'offre */}
          <motion.div variants={scrollReveal} className="flex flex-col gap-6">
            <div
              className="flex flex-1 flex-col rounded-[2rem] border p-7 sm:p-8"
              style={{
                borderColor: 'oklch(82% 0.07 80 / 35%)',
                background:
                  'linear-gradient(160deg, oklch(26% 0.03 60) 0%, oklch(21% 0.02 330) 100%)',
              }}
            >
              <span
                className="font-mono text-[10px] tracking-[0.28em] uppercase"
                style={{ color: 'oklch(82% 0.08 80)' }}
              >
                {t('eyebrow')}
              </span>
              <div className="mt-4 flex items-baseline gap-3">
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
                <span className="text-base" style={{ color: 'oklch(85% 0.012 80)' }}>
                  {t('priceLabel')}
                </span>
              </div>
              <span
                className="mt-3 font-mono text-[10px] tracking-[0.24em] uppercase"
                style={{ color: 'oklch(75% 0.012 80)' }}
              >
                {t('priceNote')}
              </span>
              <ul className="mt-6 flex flex-col gap-2.5 text-sm">
                {INCLUDED.map((key) => (
                  <li key={key} className="flex items-start gap-2.5">
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0"
                      strokeWidth={2.4}
                      style={{ color: 'oklch(82% 0.08 80)' }}
                      aria-hidden
                    />
                    <span style={{ color: 'oklch(90% 0.012 80)' }}>{t(`included.${key}`)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-col gap-3">
                <Link
                  href="/contact"
                  onClick={() =>
                    analytics.ctaClicked({
                      source: 'pros_band_demo',
                      destination: '/contact',
                      audience: 'pro',
                    })
                  }
                  className={cn(
                    buttonVariants({ variant: 'primary', size: 'lg' }),
                    'group w-full justify-center',
                  )}
                >
                  {t('ctaDemo')}
                  <ArrowRight
                    className="ml-1 h-4 w-4 transition-transform [@media(hover:hover)]:group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </Link>
                <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm">
                  <Link
                    href="/pros"
                    onClick={() =>
                      analytics.ctaClicked({
                        source: 'pros_band',
                        destination: '/pros',
                        audience: 'pro',
                      })
                    }
                    className="focus-ring py-1 underline-offset-4 hover:underline"
                    style={{ color: 'oklch(90% 0.012 80)' }}
                  >
                    {t('ctaPrimary')}
                  </Link>
                  <Link
                    href={'/#pricing-pros' as never}
                    onClick={() =>
                      analytics.ctaClicked({
                        source: 'pros_band',
                        destination: '#pricing-pros',
                        audience: 'pro',
                      })
                    }
                    className="focus-ring py-1 underline-offset-4 hover:underline"
                    style={{ color: 'oklch(80% 0.012 80)' }}
                  >
                    {t('ctaSecondary')}
                  </Link>
                </div>
              </div>
            </div>

            {/* Packs dégressifs et Studio (grille v3, HT) */}
            <div
              className="rounded-[2rem] border p-7 sm:p-8"
              style={{ borderColor: 'oklch(100% 0 0 / 10%)', background: 'oklch(100% 0 0 / 3%)' }}
            >
              <span
                className="font-mono text-[10px] tracking-[0.28em] uppercase"
                style={{ color: 'oklch(84% 0.07 22)' }}
              >
                {t('packs.eyebrow')}
              </span>
              <ul className="mt-4 flex flex-col gap-3 text-sm">
                {packLines.map((line) => (
                  <li
                    key={line.key}
                    className="flex items-baseline justify-between gap-4 border-b pb-3 last:border-b-0 last:pb-0"
                    style={{ borderColor: 'oklch(100% 0 0 / 8%)' }}
                  >
                    <span style={{ color: 'oklch(90% 0.012 80)' }}>{t(`packs.${line.key}`)}</span>
                    <span className="font-display text-lg whitespace-nowrap italic">
                      {line.price}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        </div>
      </motion.div>
    </section>
  );
}
