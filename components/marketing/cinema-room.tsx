'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { RotateCcw } from 'lucide-react';
import { CinematicPlayer } from '@/components/invitation/cinematics/player';
import { cn } from '@/lib/cn';
import { EASE_OUT_QUINT_VALUES } from '@/lib/motion/presets';
import './cinema-room.css';

/** Les 5 vidéos d'ouverture proposées (cf. `AVAILABLE_CINEMATIC_IDS`). */
const FILMS = [
  { id: 'seal', dir: 'sceau', tint: 'oklch(42% 0.07 15)' },
  { id: 'floral', dir: 'floral', tint: 'oklch(48% 0.06 30)' },
  { id: 'fairepart', dir: 'fairepart', tint: 'oklch(45% 0.04 60)' },
  { id: 'royal', dir: 'royal', tint: 'oklch(32% 0.08 20)' },
  { id: 'lanternes', dir: 'lanternes', tint: 'oklch(30% 0.08 280)' },
] as const;
type FilmId = (typeof FILMS)[number]['id'];

/**
 * « La salle de projection » — les 5 vidéos d'ouverture, en vrai.
 *
 * Section sombre plein cadre : la vidéo de la scène choisie tourne en fond,
 * floutée, et un téléphone au centre embarque la VRAIE scène d'invitation
 * (`CinematicPlayer`, celle que reçoivent les invités) avec des prénoms
 * d'exemple. Le visiteur l'ouvre du doigt, comme un invité. La scène n'est
 * montée qu'une fois la section visible, pour ne rien charger au premier
 * affichage. `audience` choisit les textes (couples ou planners).
 */
export function CinemaRoom({ audience }: { audience: 'couples' | 'pros' }) {
  const t = useTranslations(`Cinema.${audience}`);
  const tc = useTranslations('Cinema');
  const tThemes = useTranslations('InvitationDesign.themes');
  const reduced = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const near = useInView(ref, { once: true, margin: '400px 0px' });
  const [film, setFilm] = useState<FilmId>('seal');
  const [playKey, setPlayKey] = useState(0);
  const current = FILMS.find((f) => f.id === film)!;
  const index = FILMS.indexOf(current);

  return (
    <section
      ref={ref}
      id="videos"
      className="cinema-room relative isolate scroll-mt-20 overflow-hidden py-24 text-[oklch(96%_0.012_80)] sm:py-32"
      style={{ background: 'oklch(17% 0.02 20)' }}
    >
      {/* Fond : la vidéo de la scène en cours, floutée, teintée. */}
      <AnimatePresence initial={false}>
        <motion.div
          key={film}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.1, ease: 'easeOut' }}
          aria-hidden
          className="absolute inset-0 -z-10"
        >
          {near && !reduced ? (
            <video
              className="cinema-room-bg"
              src={`/cinematics/${current.dir}/plate.mp4`}
              poster={`/cinematics/${current.dir}/still.jpg`}
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
            />
          ) : (
            <Image
              src={`/cinematics/${current.dir}/still.jpg`}
              alt=""
              fill
              sizes="100vw"
              className="cinema-room-bg"
            />
          )}
          <div
            className="absolute inset-0 opacity-45 mix-blend-multiply"
            style={{ background: current.tint }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(70% 60% at 50% 45%, transparent 0%, oklch(15% 0.02 20 / 72%) 75%), linear-gradient(180deg, oklch(15% 0.02 20 / 20%), oklch(15% 0.02 20 / 60%))',
            }}
          />
        </motion.div>
      </AnimatePresence>

      <div className="container-page grid grid-cols-[minmax(0,1fr)] items-center gap-14 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-12">
        {/* Colonne gauche : le propos */}
        <div className="flex flex-col gap-6 lg:max-w-md">
          <span className="font-mono text-[11px] tracking-[0.32em] text-[oklch(85%_0.06_80)] uppercase">
            {t('eyebrow')}
          </span>
          <h2
            className="font-display text-balance italic"
            style={{
              fontSize: 'clamp(2.25rem, 3.6vw, 3.25rem)',
              lineHeight: 1,
              letterSpacing: '-0.03em',
            }}
          >
            {t('title')}
          </h2>
          <p className="text-base leading-relaxed text-[oklch(88%_0.015_80)] sm:text-lg">
            {t('subtitle')}
          </p>
          <p className="font-mono text-[11px] tracking-[0.24em] text-[oklch(85%_0.06_80)] uppercase">
            {tc('tapHint')}
          </p>
        </div>

        {/* Centre : le téléphone avec la vraie scène */}
        <div className="relative mx-auto">
          <div className="cinema-phone">
            <div className="cinema-screen">
              {near ? (
                <CinematicPlayer
                  key={`${film}-${playKey}`}
                  cinematic={film}
                  partnerA="Camille"
                  partnerB="Hugo"
                  formattedDate={tc('date')}
                  venueName={tc('venue')}
                  guestName="Inès Martin"
                  parallax={false}
                />
              ) : (
                <Image
                  src={`/cinematics/${current.dir}/poster.jpg`}
                  alt=""
                  fill
                  sizes="320px"
                  className="object-cover"
                />
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPlayKey((k) => k + 1)}
            className="focus-ring absolute -bottom-14 left-1/2 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/25 px-4 py-2 text-xs tracking-wide text-white/85 transition-colors hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {tc('replay')}
          </button>
        </div>

        {/* Colonne droite : le choix de la vidéo */}
        <div className="flex min-w-0 flex-col gap-2 lg:justify-self-end">
          <p className="mb-2 font-mono text-[11px] tracking-[0.24em] text-white/60 uppercase">
            {tc('pick', { n: index + 1, total: FILMS.length })}
          </p>
          <ul role="list" className="flex snap-x gap-3 overflow-x-auto pb-2 lg:flex-col lg:gap-1">
            {FILMS.map((f, i) => {
              const on = f.id === film;
              return (
                <li key={f.id} className="shrink-0 snap-start">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setFilm(f.id);
                      setPlayKey(0);
                    }}
                    className={cn(
                      'focus-ring group flex items-center gap-4 rounded-2xl p-2 pr-5 text-left transition-colors',
                      on ? 'bg-white/12' : 'hover:bg-white/6',
                    )}
                  >
                    <span className="relative block h-16 w-10 shrink-0 overflow-hidden rounded-lg ring-1 ring-white/20">
                      <Image
                        src={`/cinematics/${f.dir}/still.jpg`}
                        alt=""
                        fill
                        sizes="40px"
                        className="object-cover"
                      />
                    </span>
                    <span className="flex flex-col">
                      <span className="font-mono text-[10px] tracking-[0.24em] text-white/55">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span
                        className={cn(
                          'font-display text-xl whitespace-nowrap italic transition-colors lg:text-2xl',
                          on ? 'text-white' : 'text-white/65 group-hover:text-white/90',
                        )}
                      >
                        {tThemes(`${f.id}.name`)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <AnimatePresence mode="wait">
            <motion.p
              key={film}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.4, ease: EASE_OUT_QUINT_VALUES }}
              className="mt-4 max-w-xs text-sm leading-relaxed text-white/75"
            >
              {tThemes(`${film}.desc`)}
            </motion.p>
          </AnimatePresence>
          <p className="mt-3 max-w-xs text-xs leading-relaxed text-white/50">{t('note')}</p>
        </div>
      </div>
    </section>
  );
}
