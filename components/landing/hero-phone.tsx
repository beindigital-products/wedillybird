'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useReducedMotion } from 'motion/react';

/**
 * Landing — figure du hero : un téléphone qui rejoue la vraie plaque filmée
 * du Sceau (enveloppe en papier coton, cachet de cire brisé, carte qui sort).
 *
 * Même média que l'invitation réelle (`public/cinematics/sceau/`), donc ce
 * que le visiteur voit est exactement ce que verront ses invités. À la fin de
 * la plaque, les prénoms s'écrivent sur la carte, la scène se tient quelques
 * secondes puis repart. `prefers-reduced-motion` → image fixe de la carte
 * ouverte, prénoms posés.
 *
 * La vidéo ne démarre que lorsque le téléphone est à l'écran (économie de
 * données mobiles) ; le poster sert d'image tant qu'elle n'a pas chargé.
 */
const HOLD_MS = 3200;

export function HeroPhone() {
  const t = useTranslations('Landing.hero.phone');
  const reduced = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);

  // Lecture uniquement quand le téléphone est visible.
  useEffect(() => {
    const el = frameRef.current;
    const v = videoRef.current;
    if (!el || !v || reduced) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) void v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reduced]);

  // Fin de plaque : prénoms sur la carte, pause, puis nouvelle ouverture.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || reduced) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onTime = () => {
      if (v.duration && v.currentTime > v.duration - 0.9) setRevealed(true);
    };
    const onEnded = () => {
      setRevealed(true);
      timer = setTimeout(() => {
        setRevealed(false);
        v.currentTime = 0;
        void v.play().catch(() => {});
      }, HOLD_MS);
    };
    v.addEventListener('timeupdate', onTime);
    v.addEventListener('ended', onEnded);
    return () => {
      v.removeEventListener('timeupdate', onTime);
      v.removeEventListener('ended', onEnded);
      if (timer) clearTimeout(timer);
    };
  }, [reduced]);

  const showNames = reduced || revealed;

  return (
    <figure
      ref={frameRef}
      className="relative w-[min(78vw,300px)] lg:w-[min(30vw,340px)]"
      aria-label={t('label')}
    >
      {/* Halo doré derrière l'appareil */}
      <div
        aria-hidden
        className="absolute -inset-10 -z-10 rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(50% 50% at 50% 45%, oklch(88% 0.06 78 / 55%) 0%, transparent 70%)',
        }}
      />
      <div
        className="relative aspect-[9/16] overflow-hidden rounded-[2.6rem] border-[10px] border-[color:var(--color-ink-900)] bg-[color:var(--color-ink-900)]"
        style={{ boxShadow: 'var(--shadow-lifted)', containerType: 'size' }}
      >
        {reduced ? (
          <span
            aria-hidden
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: 'url("/cinematics/sceau/still.jpg")' }}
          />
        ) : (
          <video
            ref={videoRef}
            className="absolute inset-0 h-full w-full object-cover"
            src="/cinematics/sceau/plate.mp4"
            poster="/cinematics/sceau/poster.jpg"
            muted
            playsInline
            preload="metadata"
            aria-hidden
          />
        )}

        {/* Texte de la carte : posé sur la carte sortie de l'enveloppe
            (zone mesurée sur `still.jpg` : 20-80 % en x, 20-52 % en y). */}
        <div
          aria-hidden
          className="pointer-events-none absolute top-[21%] right-[22%] left-[22%] flex h-[29%] flex-col items-center justify-center text-center transition-[opacity,filter] duration-[1100ms] ease-out"
          style={{
            opacity: showNames ? 1 : 0,
            filter: showNames ? 'blur(0)' : 'blur(3px)',
            color: 'oklch(32% 0.04 25)',
          }}
        >
          <span className="font-mono text-[2.6cqw] tracking-[0.3em] uppercase opacity-70">
            {t('kicker')}
          </span>
          <span
            className="font-display mt-[3cqw] italic"
            style={{ fontSize: '8cqw', lineHeight: 1.05, letterSpacing: '-0.02em' }}
          >
            {t('couple')}
          </span>
          <span className="mt-[3cqw] font-mono text-[2.4cqw] tracking-[0.28em] opacity-70">
            {t('date')}
          </span>
        </div>

        {/* Encoche */}
        <span
          aria-hidden
          className="absolute top-2 left-1/2 h-5 w-24 -translate-x-1/2 rounded-full bg-[color:var(--color-ink-900)]"
        />
      </div>
    </figure>
  );
}
