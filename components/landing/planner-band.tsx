'use client';

import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { analytics } from '@/lib/analytics/posthog-client';
import { inViewOnce, scrollReveal, scrollRevealParent } from '@/lib/motion/presets';

/**
 * Landing — encart « Vous avez un wedding planner ? ».
 *
 * La landing parle aux couples. Cet encart, placé après les tarifs, rassure le
 * couple qui a un planner (il ne paie pas en double, il peut suivre son mariage
 * avec lui) et sert de porte vers `/pros` pour un planner arrivé ici par
 * Google ou par une invitation reçue.
 */
export function LandingPlannerBand() {
  const t = useTranslations('Landing.plannerBand');

  return (
    <section className="bg-[color:var(--color-background)] py-20">
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={inViewOnce}
        variants={scrollRevealParent}
        className="container-page"
      >
        <div className="paper-grain grid gap-8 rounded-[var(--radius-3xl)] border border-[color:var(--color-border)] bg-[color:var(--color-ivory-100)] p-8 sm:p-12 lg:grid-cols-[1.2fr_1fr] lg:items-center lg:gap-16">
          <div className="flex flex-col gap-4">
            <motion.span
              variants={scrollReveal}
              className="font-mono text-[11px] tracking-[0.32em] text-[color:var(--color-gold-700)] uppercase"
            >
              {t('eyebrow')}
            </motion.span>
            <motion.h2
              variants={scrollReveal}
              className="font-display text-balance italic"
              style={{
                fontSize: 'clamp(1.75rem, 3.6vw, 2.75rem)',
                lineHeight: 1.05,
                letterSpacing: '-0.022em',
                color: 'var(--color-ink-900)',
              }}
            >
              {t('title')}
            </motion.h2>
            <motion.p
              variants={scrollReveal}
              className="max-w-xl text-base leading-relaxed text-[color:var(--color-ink-700)]"
            >
              {t('body')}
            </motion.p>
          </div>
          <motion.div
            variants={scrollReveal}
            className="flex flex-col gap-3 border-t border-[color:var(--color-border)] pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10"
          >
            <p className="text-sm leading-relaxed text-[color:var(--color-ink-500)]">
              {t('proQuestion')}
            </p>
            <Link
              href="/pros"
              onClick={() =>
                analytics.ctaClicked({
                  source: 'landing_planner_band',
                  destination: '/pros',
                  audience: 'pro',
                })
              }
              className="focus-ring group inline-flex items-center gap-2 text-base font-medium text-[color:var(--color-primary)] underline-offset-4 hover:underline"
            >
              {t('proLink')}
              <ArrowRight
                className="h-4 w-4 transition-transform [@media(hover:hover)]:group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
          </motion.div>
        </div>
      </motion.div>
    </section>
  );
}
