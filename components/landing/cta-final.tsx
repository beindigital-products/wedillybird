'use client';

import { useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { analytics } from '@/lib/analytics/posthog-client';

/**
 * Landing — épilogue (refonte V6, déc. 2026).
 *
 * Grand panneau charbon : à gauche la phrase de clôture et les deux CTA, à
 * droite la carte du Sceau sortie de son enveloppe, dans un cadre en arche
 * (fenêtre de papeterie). La création gratuite est rappelée juste sous le
 * titre : c'est le dernier frein levé avant le clic.
 */
export function LandingCtaFinal() {
  const t = useTranslations('Landing.ctaFinal');

  return (
    <section className="container-wide pb-24">
      <div
        className="relative isolate grid overflow-hidden rounded-[2.5rem] lg:grid-cols-[1.15fr_0.85fr]"
        style={{ background: 'oklch(19% 0.018 330)', color: 'oklch(95% 0.01 80)' }}
      >
        <div
          aria-hidden
          className="absolute inset-0 -z-10"
          style={{
            background:
              'radial-gradient(50% 70% at 0% 0%, oklch(60% 0.09 20 / 30%) 0%, transparent 70%), radial-gradient(45% 60% at 100% 100%, oklch(60% 0.08 80 / 22%) 0%, transparent 70%)',
          }}
        />

        <div className="flex flex-col justify-center px-8 py-16 sm:px-14 sm:py-20 lg:py-24">
          <span
            className="font-mono text-[10px] tracking-[0.32em] uppercase"
            style={{ color: 'oklch(80% 0.08 80)' }}
          >
            {t('eyebrow')}
          </span>
          <h2
            className="font-display mt-6 max-w-xl text-balance italic"
            style={{
              fontWeight: 400,
              fontSize: 'clamp(2.5rem, 5.6vw, 4.75rem)',
              lineHeight: 0.96,
              letterSpacing: '-0.035em',
            }}
          >
            {t('title')}
          </h2>
          <p
            className="mt-6 max-w-lg text-base leading-relaxed sm:text-lg"
            style={{ color: 'oklch(85% 0.012 80)' }}
          >
            {t('subtitle')}
          </p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/sign-up"
              onClick={() => analytics.ctaClicked({ source: 'cta_final', destination: '/sign-up' })}
              className={cn(
                buttonVariants({ variant: 'primary', size: 'xl' }),
                'group w-full justify-center sm:w-auto sm:min-w-60',
              )}
            >
              {t('cta')}
              <ArrowRight
                className="ml-1 h-4 w-4 transition-transform [@media(hover:hover)]:group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
            <Link
              href="/demo"
              onClick={() =>
                analytics.ctaClicked({ source: 'cta_final_demo', destination: '/demo' })
              }
              className="focus-ring inline-flex justify-center px-3 py-3 text-sm font-medium underline-offset-4 hover:underline"
              style={{ color: 'oklch(90% 0.012 80)' }}
            >
              {t('ctaSecondary')}
            </Link>
          </div>
          <p
            className="mt-8 font-mono text-[10px] tracking-[0.2em] uppercase"
            style={{ color: 'oklch(72% 0.012 80)' }}
          >
            {t('trust')}
          </p>
        </div>

        <div className="relative hidden items-end justify-center px-10 pt-16 lg:flex">
          <div
            className="relative aspect-[3/4] w-full max-w-[380px] overflow-hidden rounded-t-[999px] border-[6px] border-b-0"
            style={{ borderColor: 'oklch(78% 0.075 78 / 55%)' }}
          >
            <span
              aria-hidden
              className="absolute inset-0 bg-cover"
              style={{
                backgroundImage: 'url("/cinematics/sceau/still.jpg")',
                backgroundPosition: '50% 30%',
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
