'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { Pinyon_Script } from 'next/font/google';
import { cn } from '@/lib/cn';
import { EASE_OUT_QUINT_VALUES } from '@/lib/motion/presets';
import '@/components/marketing/cinema-room.css';

const script = Pinyon_Script({ weight: '400', subsets: ['latin'], display: 'swap' });

/** Moment de la plaque « Le Sceau » où la carte est posée (s) : les prénoms s'impriment. */
const NAMES_AT = 4.6;

/** Réponses d'invités qui arrivent pendant que l'invitation s'ouvre. */
const REPLIES = [
  { key: 'r1', initials: 'AD', side: 'left', top: '18%' },
  { key: 'r2', initials: 'LT', side: 'right', top: '38%' },
  { key: 'r3', initials: 'MK', side: 'left', top: '62%' },
  { key: 'r4', initials: 'SA', side: 'right', top: '78%' },
] as const;

/**
 * Landing — figure du hero : un téléphone qui joue la vraie ouverture
 * « Le Sceau » (la plaque vidéo du produit). Quand la carte se pose, les
 * prénoms s'y impriment, et les réponses des invités arrivent autour, une à
 * une, avec le compteur. Décoratif : le texte du hero porte le message.
 */
export function HeroPhone() {
  const t = useTranslations('Landing.heroPhone');
  const reduced = useReducedMotion();
  const video = useRef<HTMLVideoElement>(null);
  const [named, setNamed] = useState(false);
  const [shown, setShown] = useState(reduced ? REPLIES.length : 0);

  // Les réponses arrivent toutes les 1,6 s, puis la série recommence.
  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(
      () => setShown((n) => (n >= REPLIES.length + 2 ? 0 : n + 1)),
      1600,
    );
    return () => window.clearInterval(id);
  }, [reduced]);

  const count = 94 + Math.min(shown, REPLIES.length);

  return (
    <div aria-hidden className="relative select-none">
      <div className="cinema-phone" style={{ width: 'min(72vw, 300px)' }}>
        <div className="cinema-screen">
          {reduced ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src="/cinematics/sceau/still.jpg"
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <video
              ref={video}
              className="absolute inset-0 h-full w-full object-cover"
              src="/cinematics/sceau/plate.mp4"
              poster="/cinematics/sceau/poster.jpg"
              autoPlay
              muted
              loop
              playsInline
              onTimeUpdate={(e) => setNamed(e.currentTarget.currentTime >= NAMES_AT)}
            />
          )}
          {/* Prénoms imprimés sur la carte (zone mesurée sur la plaque). */}
          <div
            className={cn(
              'absolute flex flex-col items-center justify-center text-center transition-all duration-700',
              named || reduced ? 'blur-0 opacity-100' : 'opacity-0 blur-[3px]',
            )}
            style={{
              left: '50.8%',
              top: '20%',
              width: '61%',
              height: '21%',
              translate: '-50% 0',
              color: 'oklch(30% 0.03 30)',
            }}
          >
            <span className="font-mono text-[7px] tracking-[0.3em] uppercase opacity-70">
              {t('kicker')}
            </span>
            <span className={cn(script.className, 'mt-1 text-[26px] leading-none')}>
              Camille &amp; Hugo
            </span>
            <span className="mt-1.5 font-mono text-[7px] tracking-[0.22em] uppercase opacity-70">
              {t('date')}
            </span>
          </div>
        </div>
      </div>

      {/* Compteur de réponses */}
      <div className="absolute -top-5 left-1/2 -translate-x-1/2 rounded-full border border-[color:var(--color-border)] bg-white/95 px-4 py-1.5 text-xs whitespace-nowrap text-[color:var(--color-ink-900)] shadow-[var(--shadow-lifted)] backdrop-blur">
        <span className="font-display text-base italic tabular-nums">{count}</span>{' '}
        {t('counter', { total: 120 })}
      </div>

      {/* Réponses qui arrivent autour du téléphone */}
      <AnimatePresence>
        {REPLIES.slice(0, Math.min(shown, REPLIES.length)).map((r) => (
          <motion.div
            key={r.key}
            initial={{ opacity: 0, y: 14, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.55, ease: EASE_OUT_QUINT_VALUES }}
            className={cn(
              'absolute hidden w-max items-center gap-2.5 rounded-2xl border border-[color:var(--color-border)] bg-white/95 py-2 pr-4 pl-2 shadow-[var(--shadow-lifted)] backdrop-blur sm:flex',
              r.side === 'left' ? 'right-[calc(100%-28px)]' : 'right-[calc(100%-110px)]',
            )}
            style={{ top: r.top }}
          >
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[color:var(--color-blush-200)] text-[11px] font-semibold text-[color:var(--color-blush-700)]">
              {r.initials}
            </span>
            <span className="flex flex-col">
              <span className="text-[13px] font-medium text-[color:var(--color-ink-900)]">
                {t(`replies.${r.key}.name`)}
              </span>
              <span className="text-[11px] text-[color:var(--color-ink-500)]">
                {t(`replies.${r.key}.status`)}
              </span>
            </span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
