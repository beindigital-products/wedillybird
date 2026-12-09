'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Feather, Music2, Image as ImageIcon } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { analytics } from '@/lib/analytics/posthog-client';
import { inViewOnce, scrollReveal, scrollRevealParent } from '@/lib/motion/presets';
import {
  AVAILABLE_CINEMATIC_IDS,
  DEFAULT_CINEMATIC,
  type CinematicId,
} from '@/components/invitation/cinematics/registry';

/**
 * Landing — chapitre 02 « Les univers » (refonte déc. 2026).
 *
 * Remplace l'ancienne enveloppe CSS 2.5D (`Cinematic2`) par les vraies plaques
 * filmées que reçoivent les invités : une vitrine avec, à gauche, un téléphone
 * qui rejoue l'univers regardé et, à droite, son nom, sa promesse, le lien
 * vers la démo réelle et la pellicule des cinq univers.
 *
 * Mêmes médias et mêmes textes que le sélecteur du couple
 * (`components/mon-mariage/cinematic-picker.tsx`, `InvitationDesign.themes`) :
 * la landing promet exactement ce que l'app livre. Un univers n'apparaît ici
 * que s'il est dans `AVAILABLE_CINEMATIC_IDS` ET a une plaque filmée.
 *
 * La vidéo ne se charge et ne joue que lorsque la section est à l'écran.
 * `prefers-reduced-motion` → image fixe de la fin de l'ouverture.
 */

/** Dossier des médias filmés (`public/cinematics/<dir>/`) par univers. */
const MEDIA_DIR: Partial<Record<CinematicId, string>> = {
  seal: 'sceau',
  floral: 'floral',
  fairepart: 'fairepart',
  royal: 'royal',
  lanternes: 'lanternes',
};

const SHOWN = AVAILABLE_CINEMATIC_IDS.filter((id) => MEDIA_DIR[id]);

const SUITE = [
  { key: 'paper', Icon: Feather },
  { key: 'music', Icon: Music2 },
  { key: 'photo', Icon: ImageIcon },
] as const;

export function LandingUniversesShowcase() {
  const t = useTranslations('Landing.universes');
  const tThemes = useTranslations('InvitationDesign.themes');
  const reduced = useReducedMotion();
  const [focus, setFocus] = useState<CinematicId>(DEFAULT_CINEMATIC);
  const [inView, setInView] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(!!entry?.isIntersecting), {
      threshold: 0.25,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Univers regardé ou retour à l'écran : la plaque repart du début.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || reduced) return;
    if (!inView) {
      v.pause();
      return;
    }
    v.currentTime = 0;
    void v.play().catch(() => {});
  }, [focus, inView, reduced]);

  const dir = MEDIA_DIR[focus] ?? 'sceau';
  const index = SHOWN.indexOf(focus);

  return (
    <section
      id="universes"
      className="relative overflow-hidden py-28 sm:py-36"
      style={{ backgroundColor: 'var(--color-ivory-50)' }}
    >
      <div aria-hidden className="paper-grain pointer-events-none absolute inset-0" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(45% 40% at 30% 40%, oklch(95% 0.025 22 / 55%) 0%, transparent 70%), radial-gradient(35% 35% at 85% 75%, oklch(93% 0.035 80 / 45%) 0%, transparent 70%)',
        }}
      />

      <div className="container-page relative">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={inViewOnce}
          variants={scrollRevealParent}
          className="flex flex-col items-center text-center"
        >
          <motion.span
            variants={scrollReveal}
            className="font-mono text-[11px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase"
          >
            {t('chapter')}
          </motion.span>
          <motion.span
            variants={scrollReveal}
            className="mt-8 text-xs font-medium tracking-[0.24em] text-[color:var(--color-gold-700)] uppercase"
          >
            {t('eyebrow')}
          </motion.span>
          <motion.h2
            variants={scrollReveal}
            className="font-display mt-4 max-w-3xl text-balance italic"
            style={{
              fontSize: 'clamp(2.25rem, 5.5vw, 4rem)',
              lineHeight: 1.02,
              letterSpacing: '-0.025em',
              color: 'var(--color-ink-900)',
            }}
          >
            {t('title')}
          </motion.h2>
          <motion.p
            variants={scrollReveal}
            className="mt-5 max-w-2xl text-base leading-relaxed text-pretty text-[color:var(--color-ink-700)] sm:text-lg"
          >
            {t('subtitle')}
          </motion.p>
        </motion.div>

        {/* Vitrine : téléphone + fiche de l'univers */}
        <div
          ref={stageRef}
          className="mt-16 grid items-center gap-12 lg:mt-20 lg:grid-cols-[auto_1fr] lg:gap-20"
        >
          <div className="flex justify-center">
            <div
              className="relative aspect-[9/16] w-[min(72vw,320px)] overflow-hidden rounded-[2.6rem] border-[10px] border-[color:var(--color-ink-900)] bg-[color:var(--color-ink-900)]"
              style={{ boxShadow: 'var(--shadow-lifted)' }}
            >
              {reduced ? (
                <span
                  aria-hidden
                  className="absolute inset-0 bg-cover bg-center"
                  style={{ backgroundImage: `url("/cinematics/${dir}/still.jpg")` }}
                />
              ) : (
                <video
                  key={focus}
                  ref={videoRef}
                  className="absolute inset-0 h-full w-full object-cover"
                  src={inView ? `/cinematics/${dir}/plate.mp4` : undefined}
                  poster={`/cinematics/${dir}/poster.jpg`}
                  muted
                  loop
                  playsInline
                  preload="none"
                  aria-hidden
                />
              )}
              <span
                aria-hidden
                className="absolute top-2 left-1/2 h-5 w-24 -translate-x-1/2 rounded-full bg-[color:var(--color-ink-900)]"
              />
            </div>
          </div>

          <div className="flex flex-col">
            <div aria-live="polite" className="min-h-[13rem] sm:min-h-[11rem]">
              <span className="font-mono text-[11px] tracking-[0.28em] text-[color:var(--color-ink-500)]">
                {t('count', { n: index + 1, total: SHOWN.length })}
              </span>
              <h3
                className="font-display mt-3 italic"
                style={{
                  fontSize: 'clamp(2rem, 4vw, 3rem)',
                  lineHeight: 1.02,
                  letterSpacing: '-0.022em',
                  color: 'var(--color-ink-900)',
                }}
              >
                {tThemes(`${focus}.name`)}
              </h3>
              <p className="mt-4 max-w-md text-base leading-relaxed text-[color:var(--color-ink-700)] sm:text-lg">
                {tThemes(`${focus}.desc`)}
              </p>
              <span className="mt-4 inline-flex items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.24em] text-[color:var(--color-ink-700)] uppercase">
                <span
                  aria-hidden
                  className="inline-block h-1 w-1 rounded-full bg-[color:var(--color-gold-500)]"
                />
                {focus === DEFAULT_CINEMATIC ? t('included') : t('premium')}
              </span>
            </div>

            <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-5">
              <Link
                href={{ pathname: '/demo', query: { cinematic: focus, replay: '1' } }}
                onClick={() =>
                  analytics.ctaClicked({
                    source: 'universes',
                    destination: `/demo?cinematic=${focus}`,
                  })
                }
                className={cn(buttonVariants({ variant: 'primary', size: 'lg' }), 'group w-fit')}
              >
                {t('try')}
                <ArrowUpRight
                  className="ml-1 h-4 w-4 transition-transform [@media(hover:hover)]:group-hover:translate-x-0.5 [@media(hover:hover)]:group-hover:-translate-y-0.5"
                  aria-hidden
                />
              </Link>
              <span className="text-sm text-[color:var(--color-ink-500)]">{t('tryHint')}</span>
            </div>

            {/* Pellicule des univers */}
            <ul
              aria-label={t('filmstripLabel')}
              className="mt-10 grid grid-cols-5 gap-2.5 sm:max-w-xl sm:gap-3"
            >
              {SHOWN.map((id) => {
                const active = id === focus;
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => setFocus(id)}
                      aria-pressed={active}
                      aria-label={tThemes(`${id}.name`)}
                      className={cn(
                        'focus-ring group relative block aspect-[9/16] w-full overflow-hidden rounded-xl border transition-[transform,box-shadow,border-color] duration-300',
                        active
                          ? 'border-[color:var(--color-gold-500)] shadow-[0_0_0_2px_var(--color-gold-500)]'
                          : 'border-[color:var(--color-border)] [@media(hover:hover)]:hover:-translate-y-1',
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          'absolute inset-0 bg-cover bg-center transition-opacity',
                          active ? 'opacity-100' : 'opacity-80 group-hover:opacity-100',
                        )}
                        style={{
                          backgroundImage: `url("/cinematics/${MEDIA_DIR[id]}/poster.jpg")`,
                        }}
                      />
                    </button>
                    <span
                      aria-hidden
                      className={cn(
                        'mt-2 block truncate text-center text-[11px] leading-tight',
                        active
                          ? 'font-medium text-[color:var(--color-ink-900)]'
                          : 'text-[color:var(--color-ink-500)]',
                      )}
                    >
                      {tThemes(`${id}.name`)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* La page qui suit : suite papeterie, musique, photo */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={inViewOnce}
          variants={scrollRevealParent}
          className="mt-24 border-t border-[color:var(--color-border)] pt-14"
        >
          <motion.span
            variants={scrollReveal}
            className="font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-blush-700)] uppercase"
          >
            {t('suite.heading')}
          </motion.span>
          <div className="mt-8 grid gap-10 sm:grid-cols-3 sm:gap-8">
            {SUITE.map(({ key, Icon }) => (
              <motion.div key={key} variants={scrollReveal} className="flex flex-col gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[color:var(--color-blush-50)] text-[color:var(--color-blush-700)]">
                  <Icon className="h-4 w-4" strokeWidth={1.6} aria-hidden />
                </span>
                <h3
                  className="font-display text-2xl italic"
                  style={{ letterSpacing: '-0.015em', color: 'var(--color-ink-900)' }}
                >
                  {t(`suite.${key}.title`)}
                </h3>
                <p className="text-base leading-relaxed text-[color:var(--color-ink-700)]">
                  {t(`suite.${key}.desc`)}
                </p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
