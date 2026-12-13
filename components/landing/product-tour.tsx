'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from 'motion/react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';
import { useLoopStep } from './product-mocks';
import { TourScene } from './tour-scenes';

const LANDING_TABS = [
  'guests',
  'replies',
  'reminders',
  'seating',
  'planning',
  'budget',
  'dayOf',
  'photos',
] as const;

/**
 * Landing — visite des outils.
 *
 * Huit onglets, un par outil, chacun avec son écran de démonstration. La visite
 * avance seule toutes les 5 s jusqu'au premier clic, puis c'est le visiteur qui
 * choisit. Remplace les « 4 piliers » : la page montre tout le produit en
 * action, l'invitation n'est qu'un outil parmi les autres.
 *
 * Sur grand écran (et sans « réduire les animations »), la visite se joue au
 * défilement : la section reste collée à l'écran, chaque tranche de défilement
 * fait passer à l'outil suivant, avec un grand numéro, une barre de
 * progression et un changement d'écran en profondeur. Un clic sur un outil
 * fait défiler jusqu'à lui.
 */
export function LandingProductTour() {
  return <ToolsTour ns="Landing.tour" tabs={LANDING_TABS} sectionId="features" />;
}

/**
 * Tour des outils partagé entre l'accueil et /pros : `ns` donne les noms et
 * descriptions des onglets, `scene` peut fournir l'écran d'un onglet propre à
 * la page (ex. « Tous vos mariages » sur /pros).
 */
export function ToolsTour({
  ns,
  tabs: TABS,
  sectionId,
  scene,
}: {
  ns: 'Landing.tour' | 'Pros.tour';
  tabs: readonly string[];
  sectionId: string;
  scene?: (tab: string, step: number) => ReactNode;
}) {
  type Tab = string;
  const t = useTranslations(ns);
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
  const [scrollIdx, setScrollIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    if (!pinned) return;
    setProgress(v);
    setScrollIdx(Math.min(TABS.length - 1, Math.max(0, Math.floor(v * TABS.length))));
  });

  const [picked, setPicked] = useState<Tab | null>(null);
  const auto = useLoopStep(TABS.length, 5000, picked === null && !pinned);
  const active: Tab = pinned ? TABS[scrollIdx]! : (picked ?? TABS[auto]!);
  const activeIdx = TABS.indexOf(active);

  function pick(tab: Tab) {
    const el = ref.current;
    if (!pinned || !el) {
      setPicked(tab);
      return;
    }
    const i = TABS.indexOf(tab);
    const top = el.getBoundingClientRect().top + window.scrollY;
    const run = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + ((i + 0.5) / TABS.length) * run, behavior: 'smooth' });
  }
  const step = useLoopStep(5, 1500);

  return (
    <section
      ref={ref}
      id={sectionId}
      className={cn(
        'paper-grain relative bg-[color:var(--color-ivory-100)]',
        pinned ? 'h-[560vh]' : 'py-32',
      )}
    >
      <div
        className={cn(pinned && 'sticky top-0 flex h-[100svh] items-center overflow-hidden pt-16')}
      >
        {/* Grand numéro de l'outil, en fond */}
        {pinned ? (
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={active}
              aria-hidden
              initial={{ opacity: 0, y: 80, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -80, filter: 'blur(8px)' }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="font-display pointer-events-none absolute right-[-2vw] bottom-[-6vh] leading-none text-[color:var(--color-gold-300)] italic select-none"
              style={{ fontSize: '42vh', letterSpacing: '-0.06em', opacity: 0.5 }}
            >
              {String(activeIdx + 1).padStart(2, '0')}
            </motion.span>
          </AnimatePresence>
        ) : null}
        <div className="container-page relative w-full">
          <span
            className={cn(
              'inline-block font-mono text-[11px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase',
              pinned ? 'mb-4' : 'mb-10',
            )}
          >
            {t.has('chapter') ? t('chapter') : null}
          </span>
          <header className={cn('flex max-w-4xl flex-col', pinned ? 'mb-8 gap-3' : 'mb-16 gap-7')}>
            <span className="text-xs font-medium tracking-[0.24em] text-[color:var(--color-gold-700)] uppercase">
              {t('eyebrow')}
            </span>
            <h2
              className="font-display text-balance italic"
              style={{
                fontSize: pinned ? 'clamp(2rem, 3.6vw, 3rem)' : 'clamp(2.25rem, 5vw, 3.75rem)',
                lineHeight: 1.02,
                letterSpacing: '-0.025em',
                color: 'var(--color-ink-900)',
              }}
            >
              {t('title')}
            </h2>
            <p
              className={cn(
                'max-w-2xl text-base leading-relaxed text-[color:var(--color-ink-700)] sm:text-lg',
                pinned && 'hidden',
              )}
            >
              {t('subtitle')}
            </p>
          </header>

          <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
            <div className="relative">
              {pinned ? (
                <span
                  aria-hidden
                  className="absolute top-0 bottom-0 -left-6 w-px bg-[color:var(--color-border)]"
                >
                  <span
                    className="absolute inset-x-0 top-0 origin-top bg-[color:var(--color-blush-600)]"
                    style={{ height: '100%', transform: `scaleY(${progress})` }}
                  />
                </span>
              ) : null}
              <div
                role="tablist"
                aria-label={t('eyebrow')}
                aria-orientation="vertical"
                className="flex snap-x gap-2 overflow-x-auto pb-2 lg:flex-col lg:gap-0 lg:overflow-visible lg:pb-0"
              >
                {TABS.map((tab, i) => {
                  const on = tab === active;
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      id={`tour-tab-${tab}`}
                      aria-selected={on}
                      aria-controls="tour-panel"
                      onClick={() => pick(tab)}
                      className={cn(
                        'focus-ring shrink-0 snap-start rounded-full border px-4 py-2 text-left transition-colors lg:rounded-none lg:border-0 lg:border-b lg:px-0',
                        pinned ? 'lg:py-3' : 'lg:py-5',
                        on
                          ? 'border-[color:var(--color-ink-900)] bg-white lg:bg-transparent'
                          : 'border-[color:var(--color-border)] lg:hover:border-[color:var(--color-gold-500)]',
                      )}
                    >
                      <span className="flex items-baseline gap-3">
                        <span className="hidden font-mono text-[10px] tracking-[0.24em] text-[color:var(--color-gold-700)] lg:inline">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <span
                          className={cn(
                            'lg:font-display text-sm whitespace-nowrap transition-[font-size,color] duration-500 lg:leading-tight lg:italic',
                            pinned
                              ? on
                                ? 'lg:text-[2.25rem]'
                                : 'lg:text-[1.35rem]'
                              : 'lg:text-[1.75rem]',
                            on
                              ? 'text-[color:var(--color-ink-900)]'
                              : 'text-[color:var(--color-ink-500)]',
                          )}
                        >
                          {t(`tabs.${tab}.name`)}
                        </span>
                      </span>
                      {on ? (
                        <span className="mt-2 hidden max-w-md pl-8 text-[15px] leading-relaxed text-[color:var(--color-ink-700)] lg:block">
                          {t(`tabs.${tab}.desc`)}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              id="tour-panel"
              role="tabpanel"
              aria-labelledby={`tour-tab-${active}`}
              className={cn(
                'relative overflow-hidden rounded-[var(--radius-3xl)] border border-[color:var(--color-border)] bg-[color:var(--color-ivory-50)] shadow-[var(--shadow-lifted)] lg:self-start',
                pinned ? 'lg:self-center' : 'lg:sticky lg:top-28',
              )}
              style={pinned ? { perspective: 1200 } : undefined}
            >
              <p className="px-5 pt-5 pb-3 text-[15px] leading-relaxed text-[color:var(--color-ink-700)] lg:hidden">
                {t(`tabs.${active}.desc`)}
              </p>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={active}
                  initial={
                    pinned
                      ? { opacity: 0, y: 40, rotateX: 10, scale: 0.97, filter: 'blur(6px)' }
                      : { opacity: 0, y: 12 }
                  }
                  animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1, filter: 'blur(0px)' }}
                  exit={
                    pinned
                      ? { opacity: 0, y: -30, rotateX: -8, scale: 0.98, filter: 'blur(6px)' }
                      : { opacity: 0, y: -8 }
                  }
                  transition={{ duration: pinned ? 0.45 : 0.3, ease: [0.22, 1, 0.36, 1] }}
                  aria-hidden
                >
                  {scene?.(active, step) ?? <TourScene tab={active} step={step} />}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
