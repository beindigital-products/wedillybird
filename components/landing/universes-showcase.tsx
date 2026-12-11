'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useReducedMotion } from 'motion/react';
import { ArrowUpRight, Feather, Image as ImageIcon, Music2 } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { analytics } from '@/lib/analytics/posthog-client';
import {
  AVAILABLE_CINEMATIC_IDS,
  DEFAULT_CINEMATIC,
  type CinematicId,
} from '@/components/invitation/cinematics/registry';
import { SectionKicker, SectionTitle } from './section-kicker';

/**
 * Landing — chapitre « Les univers » (refonte V6, déc. 2026).
 *
 * Une galerie de cinq tirages verticaux, un par univers filmé. Chaque carte
 * montre le poster de la plaque ; au survol (ou quand la carte est au centre
 * de l'écran, sur mobile), la vraie plaque se lance en boucle. Toute la carte
 * mène à la démo réelle de l'univers (`/demo?cinematic=<id>&replay=1`).
 *
 * Mêmes médias et mêmes textes (`InvitationDesign.themes`) que le sélecteur
 * du couple : la landing promet exactement ce que l'app livre. Un univers
 * n'apparaît ici que s'il est dans `AVAILABLE_CINEMATIC_IDS` ET filmé.
 */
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

  return (
    <section
      id="universes"
      className="relative overflow-hidden bg-[color:var(--color-ivory-50)] py-28 sm:py-36"
    >
      <div aria-hidden className="paper-grain pointer-events-none absolute inset-0" />
      <div className="container-wide relative">
        <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
          <div>
            <SectionKicker n="04">{t('kicker')}</SectionKicker>
            <div className="mt-6">
              <SectionTitle>{t('title')}</SectionTitle>
            </div>
          </div>
          <div>
            <p className="max-w-md text-base leading-relaxed text-[color:var(--color-ink-700)] sm:text-lg">
              {t('subtitle')}
            </p>
            <p className="mt-4 font-mono text-[10px] tracking-[0.26em] text-[color:var(--color-ink-500)] uppercase">
              <span className="hidden [@media(hover:hover)]:inline">{t('hint')}</span>
              <span className="[@media(hover:hover)]:hidden">{t('hintTouch')}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Galerie : grille sur grand écran, défilement horizontal sur mobile */}
      <div className="container-wide relative mt-14 !px-0 lg:!px-8">
        <ul className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-6 [scrollbar-width:none] sm:px-8 lg:grid lg:grid-cols-5 lg:gap-5 lg:overflow-visible lg:px-0 lg:pb-10">
          {SHOWN.map((id, i) => (
            <UniverseCard key={id} id={id} index={i} />
          ))}
        </ul>
      </div>

      {/* La page qui suit */}
      <div className="container-wide relative mt-16">
        <div className="grid gap-10 border-t border-[color:var(--color-border)] pt-12 sm:grid-cols-[0.7fr_1fr_1fr_1fr] sm:gap-8">
          <span className="font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-blush-700)] uppercase">
            {t('suite.heading')}
          </span>
          {SUITE.map(({ key, Icon }) => (
            <div key={key} className="flex flex-col gap-2.5">
              <span className="flex items-center gap-3">
                <Icon
                  className="h-4 w-4 text-[color:var(--color-gold-700)]"
                  strokeWidth={1.6}
                  aria-hidden
                />
                <h3
                  className="font-display text-2xl italic"
                  style={{ letterSpacing: '-0.015em', color: 'var(--color-ink-900)' }}
                >
                  {t(`suite.${key}.title`)}
                </h3>
              </span>
              <p className="text-[15px] leading-relaxed text-[color:var(--color-ink-700)]">
                {t(`suite.${key}.desc`)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function UniverseCard({ id, index }: { id: CinematicId; index: number }) {
  const t = useTranslations('Landing.universes');
  const tThemes = useTranslations('InvitationDesign.themes');
  const reduced = useReducedMotion();
  const dir = MEDIA_DIR[id] ?? 'sceau';
  const cardRef = useRef<HTMLLIElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hovered, setHovered] = useState(false);
  const [centered, setCentered] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const playing = !reduced && (hovered || centered);

  // Sans survol possible (tactile), la carte au centre de l'écran joue.
  useEffect(() => {
    const el = cardRef.current;
    if (!el || !window.matchMedia('(hover: none)').matches) return;
    const io = new IntersectionObserver(
      ([e]) => {
        const on = !!e?.isIntersecting;
        setCentered(on);
        if (on) setLoaded(true);
      },
      {
        rootMargin: '0px -35% 0px -35%',
        threshold: 0.5,
      },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (playing) {
      void v.play().catch(() => {});
    } else {
      v.pause();
    }
  }, [playing, loaded]);

  const included = id === DEFAULT_CINEMATIC;

  return (
    <li
      ref={cardRef}
      className={cn(
        'w-[68vw] max-w-[300px] shrink-0 snap-center lg:w-auto lg:max-w-none',
        index % 2 === 1 && 'lg:translate-y-10',
      )}
    >
      <Link
        href={{ pathname: '/demo', query: { cinematic: id, replay: '1' } }}
        onMouseEnter={() => {
          setLoaded(true);
          setHovered(true);
        }}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => {
          setLoaded(true);
          setHovered(true);
        }}
        onBlur={() => setHovered(false)}
        onClick={() =>
          analytics.ctaClicked({ source: 'universes', destination: `/demo?cinematic=${id}` })
        }
        className="focus-ring group relative block aspect-[9/16] overflow-hidden rounded-[1.6rem] bg-[color:var(--color-ink-900)]"
        style={{ boxShadow: '0 30px 60px -28px oklch(36% 0.07 24 / 50%)' }}
      >
        <span
          aria-hidden
          className="absolute inset-0 bg-cover bg-center transition-transform duration-[1200ms] ease-[cubic-bezier(.22,1,.36,1)] group-hover:scale-[1.04]"
          style={{ backgroundImage: `url("/cinematics/${dir}/poster.jpg")` }}
        />
        {!reduced && (
          <video
            ref={videoRef}
            aria-hidden
            className={cn(
              'absolute inset-0 h-full w-full object-cover transition-opacity duration-500',
              playing ? 'opacity-100' : 'opacity-0',
            )}
            src={loaded ? `/cinematics/${dir}/plate.mp4` : undefined}
            muted
            loop
            playsInline
            preload="none"
          />
        )}
        <span
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-[58%]"
          style={{
            background:
              'linear-gradient(180deg, transparent 0%, oklch(18% 0.018 28 / 55%) 45%, oklch(18% 0.018 28 / 90%) 100%)',
          }}
        />
        <span
          aria-hidden
          className="absolute top-4 left-4 font-mono text-[10px] tracking-[0.24em] text-white/85 uppercase"
        >
          N° {String(index + 1).padStart(2, '0')}
        </span>
        <span
          className={cn(
            'absolute top-3.5 right-3.5 rounded-full px-2.5 py-1 font-mono text-[9px] tracking-[0.14em] uppercase backdrop-blur-md',
            included ? 'bg-white/85 text-[color:var(--color-ink-900)]' : 'bg-black/30 text-white',
          )}
        >
          {included ? t('included') : t('premium')}
        </span>
        <span className="absolute inset-x-0 bottom-0 flex flex-col p-5 text-white">
          <span
            className="font-display text-[1.7rem] italic"
            style={{ lineHeight: 1.02, letterSpacing: '-0.02em' }}
          >
            {tThemes(`${id}.name`)}
          </span>
          <span className="mt-2 line-clamp-3 text-[13px] leading-snug text-white/80">
            {tThemes(`${id}.desc`)}
          </span>
          <span className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-semibold tracking-wide">
            {t('try')}
            <ArrowUpRight
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              aria-hidden
            />
          </span>
        </span>
      </Link>
    </li>
  );
}
