'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';
import { JOURNEY_STEPS } from './content';

/** Photo de situation pour chaque étape (crédits : `public/landing/tour/CREDITS.md`). */
const PHOTOS: Record<(typeof JOURNEY_STEPS)[number], string> = {
  '01': 'reminders',
  '02': 'planning',
  '03': 'budget',
  '04': 'replies',
  '05': 'dayof',
  '06': 'party-7',
};

const CARD_VW = 36;
const GAP_VW = 2;

/**
 * Pros — un mariage du début à la fin, en 6 photos. Sur grand écran, la
 * section reste collée à l'écran et les 6 étapes défilent de droite à gauche
 * pendant qu'on descend. Sur mobile ou en mouvement réduit : une rangée qui
 * se fait défiler au doigt.
 */
export function ProsJourney() {
  const t = useTranslations('Pros.journey');
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px) and (min-height: 700px)');
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  const pinned = wide && !reduced;

  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  // Largeur de la piste moins la partie visible : ce qu'il faut faire glisser.
  const shift = JOURNEY_STEPS.length * (CARD_VW + GAP_VW) - 100 + 8;
  const x = useTransform(scrollYProgress, [0.05, 0.95], ['0vw', `-${shift}vw`]);
  const bar = useTransform(scrollYProgress, [0.05, 0.95], [0, 1]);

  return (
    <section
      ref={ref}
      className={cn('relative bg-[color:var(--color-background)]', pinned ? 'h-[300vh]' : 'py-24')}
    >
      <div
        className={cn(
          pinned && 'sticky top-0 flex h-[100svh] flex-col justify-center overflow-hidden pt-16',
        )}
      >
        <div className="container-page mb-8 flex items-end justify-between gap-8">
          <div className="flex max-w-2xl flex-col gap-3">
            <span className="font-mono text-[11px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase">
              {t('eyebrow')}
            </span>
            <h2
              className="font-display text-balance italic"
              style={{
                fontSize: 'clamp(2rem, 4vw, 3.25rem)',
                lineHeight: 1.03,
                letterSpacing: '-0.025em',
                color: 'var(--color-ink-900)',
              }}
            >
              {t('title')}
            </h2>
          </div>
          {pinned ? (
            <div
              aria-hidden
              className="mb-3 hidden h-px w-40 bg-[color:var(--color-border)] lg:block"
            >
              <motion.div
                className="h-full origin-left bg-[color:var(--color-blush-600)]"
                style={{ scaleX: bar }}
              />
            </div>
          ) : null}
        </div>

        <div className={cn(!pinned && 'overflow-x-auto pb-4 [scrollbar-width:none]')}>
          <motion.ol
            style={pinned ? { x } : undefined}
            className={cn(
              'flex pl-[max(1.25rem,calc((100vw-80rem)/2+2rem))]',
              !pinned && 'snap-x snap-mandatory gap-4 pr-5',
            )}
          >
            {JOURNEY_STEPS.map((step) => (
              <li
                key={step}
                className={cn(
                  'relative shrink-0 snap-start overflow-hidden rounded-[var(--radius-3xl)]',
                  pinned ? 'h-[58vh]' : 'aspect-[3/4] w-[78vw] sm:w-[46vw]',
                )}
                style={pinned ? { width: `${CARD_VW}vw`, marginRight: `${GAP_VW}vw` } : undefined}
              >
                <Image
                  src={`/landing/tour/${PHOTOS[step]}.jpg`}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 36vw, 80vw"
                  className="object-cover"
                />
                <div
                  aria-hidden
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, oklch(18% 0.02 30 / 0%) 35%, oklch(18% 0.02 30 / 80%) 100%)',
                  }}
                />
                <span
                  aria-hidden
                  className="font-display absolute top-4 left-5 text-6xl leading-none text-white/90 italic"
                  style={{ letterSpacing: '-0.04em' }}
                >
                  {step}
                </span>
                <div className="absolute inset-x-5 bottom-5 text-white">
                  <h3 className="font-display text-2xl leading-tight italic sm:text-3xl">
                    {t(`steps.${step}.title`)}
                  </h3>
                  <p className="mt-1.5 text-sm text-white/80">{t(`steps.${step}.detail`)}</p>
                </div>
              </li>
            ))}
          </motion.ol>
        </div>
      </div>
    </section>
  );
}
