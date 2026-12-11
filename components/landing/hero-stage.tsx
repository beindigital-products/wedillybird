'use client';

import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { analytics } from '@/lib/analytics/posthog-client';
import { formatHeadlineAmount } from '@/lib/payments/plans';
import { PAYG_PRO_PRICE } from '@/lib/payments/subscriptions';
import { useEffectiveCurrency } from '@/stores/currency-store';
import { EASE_OUT_QUINT } from '@/lib/motion/presets';
import { HeroCtas } from './hero-ctas';
import { HeroPhone } from './hero-phone';
import { HeroPlannerBoard } from './hero-planner-board';
import { MagneticCta } from './magnetic-cta';

type Audience = 'couple' | 'planner';
const AUDIENCES: readonly Audience[] = ['planner', 'couple'];

/**
 * Scène du hero : sélecteur d'audience + titre, sous-titre, boutons, garanties
 * et figure, qui changent ensemble. L'état par défaut (« couple ») est celui du
 * rendu serveur ; le planner bascule d'un clic, sans navigation, et trouve son
 * prix et sa démo sans quitter le premier écran.
 */
export function HeroStage() {
  const t = useTranslations('Landing.hero');
  const locale = useLocale();
  const reduced = useReducedMotion();
  const [audience, setAudience] = useState<Audience>('planner');
  const currency = useEffectiveCurrency('EUR');
  const price = formatHeadlineAmount(PAYG_PRO_PRICE.prices[currency], currency, locale);
  const planner = audience === 'planner';
  const copy = planner ? 'planner' : 'couple';

  const swap = {
    initial: reduced ? { opacity: 0 } : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE_OUT_QUINT } },
    exit: reduced
      ? { opacity: 0 }
      : { opacity: 0, y: -10, transition: { duration: 0.2, ease: EASE_OUT_QUINT } },
  };

  return (
    <div className="container-wide relative grid min-h-[calc(100svh-4.75rem)] items-center gap-10 py-6 lg:grid-cols-[1.08fr_0.92fr] lg:gap-6 lg:py-10">
      <div className="flex flex-col">
        {/* Sélecteur d'audience — remplace le surtitre */}
        <div
          role="tablist"
          aria-label={t('audience.label')}
          className="inline-flex w-fit items-center gap-1 rounded-full border border-[color:var(--color-border-strong)] bg-white/70 p-1 backdrop-blur"
        >
          {AUDIENCES.map((key) => {
            const on = audience === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => {
                  setAudience(key);
                  analytics.ctaClicked({
                    source: 'hero_audience_switch',
                    destination: key,
                    audience: key === 'planner' ? 'pro' : 'consumer',
                  });
                }}
                className={cn(
                  'focus-ring relative rounded-full px-4 py-2 text-[13px] font-medium transition-colors',
                  on
                    ? 'text-[color:var(--color-ivory-50)]'
                    : 'text-[color:var(--color-ink-700)] hover:text-[color:var(--color-ink-900)]',
                )}
              >
                {on ? (
                  <motion.span
                    layoutId="hero-audience-pill"
                    aria-hidden
                    className="absolute inset-0 rounded-full"
                    style={{
                      background: planner ? 'oklch(22% 0.02 330)' : 'var(--color-blush-700)',
                    }}
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  />
                ) : null}
                <span className="relative">{t(`audience.${key}`)}</span>
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={audience} {...swap} className="flex flex-col">
            <h1
              className="font-display mt-5 text-balance italic"
              style={{
                fontWeight: 400,
                // Borné pour que titre + sous-titre + CTA tiennent dans un
                // viewport laptop de 720 px de haut (cf. e2e landing).
                fontSize: planner
                  ? 'clamp(2.3rem, min(4.9vw, 7.6vh), 4.6rem)'
                  : 'clamp(2.5rem, min(5.6vw, 8.6vh), 5.25rem)',
                lineHeight: 0.94,
                letterSpacing: '-0.04em',
                color: 'var(--color-ink-900)',
              }}
            >
              {t(`${copy}.title`)}{' '}
              <span className="block" style={{ color: 'var(--color-blush-700)' }}>
                {t(`${copy}.titleAccent`)}
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-pretty text-[color:var(--color-ink-700)] sm:text-lg">
              {t(`${copy}.subtitle`)}
            </p>

            <div className="mt-7 flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              {planner ? (
                <>
                  <MagneticCta
                    href="/contact"
                    variant="primary"
                    size="xl"
                    className="w-full justify-center sm:w-auto sm:min-w-60"
                    wrapperClassName="block w-full sm:inline-block sm:w-auto"
                    onClick={() =>
                      analytics.ctaClicked({
                        source: 'hero_planner_demo',
                        destination: '/contact',
                        audience: 'pro',
                      })
                    }
                  >
                    {t('planner.ctaPrimary')}
                    <ArrowRight
                      className="ml-1 h-4 w-4 transition-transform [@media(hover:hover)]:group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </MagneticCta>
                  <MagneticCta
                    href="/demo"
                    variant="outline"
                    size="xl"
                    className="w-full justify-center border-[color:var(--color-border-strong)] bg-[color:var(--color-ivory-50)]/90 sm:w-auto sm:min-w-52"
                    wrapperClassName="block w-full sm:inline-block sm:w-auto"
                    onClick={() =>
                      analytics.ctaClicked({
                        source: 'hero_planner_invitation',
                        destination: '/demo',
                        audience: 'pro',
                      })
                    }
                  >
                    {t('planner.ctaSecondary')}
                  </MagneticCta>
                </>
              ) : (
                <HeroCtas primary={t('couple.ctaPrimary')} secondary={t('couple.ctaSecondary')} />
              )}
            </div>

            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[10px] font-semibold tracking-[0.22em] text-[color:var(--color-ink-700)] uppercase sm:mt-10">
              {(planner
                ? [
                    t('planner.trust.price', { price }),
                    t('planner.trust.noSub'),
                    t('planner.trust.packs'),
                  ]
                : [
                    t('couple.trust.freeToCreate'),
                    t('couple.trust.refund'),
                    t('couple.trust.dataEu'),
                  ]
              ).map((label) => (
                <li key={label} className="inline-flex items-center gap-2">
                  <span aria-hidden className="text-[color:var(--color-gold-500)]">
                    ✦
                  </span>
                  {label}
                </li>
              ))}
            </ul>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Figure : le téléphone de l'invité, ou le tableau du jour J du planner */}
      <div className="relative mx-auto flex w-full max-w-[560px] items-center justify-center py-6 lg:py-0">
        <AnimatePresence mode="wait" initial={false}>
          {planner ? (
            <motion.div key="planner" {...swap} className="w-full">
              <HeroPlannerBoard />
            </motion.div>
          ) : (
            <motion.div
              key="couple"
              {...swap}
              className="relative flex w-full items-center justify-center"
            >
              <PrintCard
                src="/cinematics/floral/poster.jpg"
                className="top-[8%] left-[2%] w-[38%] -rotate-[9deg] sm:left-[6%]"
              />
              <PrintCard
                src="/cinematics/lanternes/poster.jpg"
                className="right-[2%] bottom-[6%] w-[36%] rotate-[7deg] sm:right-[5%]"
              />

              <HeroPhone />

              {/* Notification : l'invitation arrive */}
              <Chip
                className="top-[14%] -right-1 sm:right-0 lg:-right-4"
                dotColor="oklch(65% 0.14 150)"
                label={t('chips.messageApp')}
                text={t('chips.message')}
                delay="0.6s"
              />
              {/* Notification : la réponse revient */}
              <Chip
                className="bottom-[16%] -left-1 sm:left-0 lg:-left-6"
                dotColor="var(--color-blush-600)"
                label={t('chips.rsvpLabel')}
                text={t('chips.rsvp')}
                delay="1.4s"
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function PrintCard({ src, className }: { src: string; className: string }) {
  return (
    <span
      aria-hidden
      className={`absolute aspect-[9/16] overflow-hidden rounded-[1.1rem] border-[6px] border-white bg-white ${className}`}
      style={{ boxShadow: '0 24px 48px -18px oklch(36% 0.07 24 / 35%)' }}
    >
      <span
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url("${src}")` }}
      />
    </span>
  );
}

function Chip({
  className,
  dotColor,
  label,
  text,
  delay,
}: {
  className: string;
  dotColor: string;
  label: string;
  text: string;
  delay: string;
}) {
  return (
    <div
      aria-hidden
      className={`animate-slide-up absolute z-10 hidden max-w-[220px] rounded-2xl border border-white/70 bg-white/85 px-4 py-3 backdrop-blur-md min-[420px]:block ${className}`}
      style={{
        boxShadow: '0 18px 40px -16px oklch(36% 0.07 24 / 30%)',
        animationDelay: delay,
        animationFillMode: 'both',
      }}
    >
      <span className="flex items-center gap-2 font-mono text-[9px] tracking-[0.18em] text-[color:var(--color-ink-500)] uppercase">
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: dotColor }} />
        {label}
      </span>
      <span className="mt-1 block text-sm leading-snug font-medium text-[color:var(--color-ink-900)]">
        {text}
      </span>
    </div>
  );
}
