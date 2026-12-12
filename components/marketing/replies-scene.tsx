'use client';

import { useRef } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from 'motion/react';
import { useTranslations } from 'next-intl';
import { Pinyon_Script } from 'next/font/google';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/cn';

const script = Pinyon_Script({ weight: '400', subsets: ['latin'], display: 'swap' });

const TOTAL = 120;
const FINAL = { yes: 94, no: 18 } as const;

/**
 * Cartes-réponses qui tombent sur la pile. Position finale (x, y en %, rotation)
 * fixée à la main pour une pile naturelle, pas un éventail régulier.
 */
const CARDS = [
  { key: 'c1', yes: true, time: '09:12', x: -18, y: -10, r: -8 },
  { key: 'c2', yes: true, time: '09:41', x: 14, y: -16, r: 6 },
  { key: 'c3', yes: false, time: '10:03', x: -6, y: 4, r: -3 },
  { key: 'c4', yes: true, time: '11:27', x: 20, y: 8, r: 9 },
  { key: 'c5', yes: true, time: '12:15', x: -22, y: 14, r: -11 },
  { key: 'c6', yes: true, time: '14:50', x: 6, y: -4, r: 2 },
  { key: 'c7', yes: false, time: '18:22', x: -10, y: 18, r: -5 },
  { key: 'c8', yes: true, time: '21:08', x: 12, y: 12, r: 4 },
] as const;

/**
 * « Les réponses arrivent toutes seules » : scène pilotée par le défilement.
 * La section reste collée à l'écran pendant qu'on descend ; les cartes-réponses
 * tombent une à une sur la pile, le grand compteur monte de 0 à 112 et les 3
 * barres (présents, absents, en attente) se remplissent. En mouvement réduit,
 * on montre directement l'état final, sans section collante.
 */
export function RepliesScene() {
  const t = useTranslations('Replies');
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const done = useMotionValue(1);
  const p = reduced ? done : scrollYProgress;

  // La scène se joue entre 8 % et 88 % du défilement, puis tient l'état final.
  const k = useTransform(p, [0.08, 0.88], [0, 1], { clamp: true });
  const yes = useTransform(k, (v) => Math.round(v * FINAL.yes));
  const no = useTransform(k, (v) => Math.round(v * FINAL.no));
  const replied = useTransform(k, (v) => Math.round(v * (FINAL.yes + FINAL.no)));
  const waiting = useTransform(replied, (v) => TOTAL - v);

  return (
    <section
      ref={ref}
      aria-labelledby="replies-title"
      className={cn(
        'relative border-y border-[color:var(--color-border)] bg-[color:var(--color-ivory-50)] text-[color:var(--color-ink-900)]',
        !reduced && 'h-[260vh]',
      )}
    >
      <div
        className={cn(
          'flex items-center overflow-hidden pt-24 pb-8 lg:py-20',
          !reduced && 'sticky top-0 min-h-[100svh]',
        )}
      >
        {/* Grain papier très léger */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              'radial-gradient(60% 50% at 75% 50%, oklch(95% 0.025 22 / 70%), transparent 70%), radial-gradient(40% 40% at 10% 90%, oklch(88% 0.05 80 / 30%), transparent 70%)',
          }}
        />

        <div className="container-page relative grid w-full grid-cols-[minmax(0,1fr)] items-center gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16 lg:gap-y-12">
          {/* Gauche : le compteur */}
          <div className="flex flex-col">
            <p className="font-mono text-[11px] tracking-[0.32em] text-[color:var(--color-gold-700)] uppercase">
              {t('eyebrow')}
            </p>
            <h2
              id="replies-title"
              className="font-display mt-4 max-w-lg text-balance italic"
              style={{
                fontSize: 'clamp(2rem, 3.4vw, 3rem)',
                lineHeight: 1.02,
                letterSpacing: '-0.03em',
              }}
            >
              {t('title')}
            </h2>

            <div className="mt-4 flex items-end gap-4 lg:mt-8">
              <motion.span
                className="font-display leading-[0.8] text-[color:var(--color-blush-700)] italic tabular-nums"
                style={{ fontSize: 'clamp(4.5rem, 15vw, 13rem)', letterSpacing: '-0.05em' }}
              >
                {replied}
              </motion.span>
              <span className="mb-3 max-w-[8rem] text-sm leading-snug text-[color:var(--color-ink-500)]">
                {t('counter', { total: TOTAL })}
              </span>
            </div>

            <dl className="mt-5 flex max-w-md flex-col gap-2.5 lg:mt-10 lg:gap-4">
              <Bar label={t('stats.yes')} value={yes} max={TOTAL} tone="sage" />
              <Bar label={t('stats.no')} value={no} max={TOTAL} tone="blush" />
              <Bar label={t('stats.wait')} value={waiting} max={TOTAL} tone="gold" />
            </dl>

            <p className="mt-8 hidden max-w-md text-base leading-relaxed text-[color:var(--color-ink-700)] lg:block">
              {t('caption')}
            </p>
          </div>

          {/* Droite : la pile de cartes-réponses */}
          <div
            aria-hidden
            className="relative mx-auto aspect-[4/2.4] w-full max-w-[560px] lg:aspect-square"
          >
            {CARDS.map((c, i) => (
              <ReplyCard
                key={c.key}
                k={k}
                index={i}
                card={c}
                name={t(`cards.${c.key}.name`)}
                line={t(`cards.${c.key}.line`)}
                via={t('via')}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Bar({
  label,
  value,
  max,
  tone,
}: {
  label: string;
  value: MotionValue<number>;
  max: number;
  tone: 'sage' | 'blush' | 'gold';
}) {
  const scale = useTransform(value, (v) => v / max);
  const color = {
    sage: 'var(--color-sage-500)',
    blush: 'var(--color-blush-500)',
    gold: 'var(--color-gold-500)',
  }[tone];
  return (
    <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1.5">
      <dt className="text-sm text-[color:var(--color-ink-700)]">{label}</dt>
      <dd className="font-display text-xl italic tabular-nums">
        <motion.span>{value}</motion.span>
      </dd>
      <div className="col-span-2 h-[3px] overflow-hidden rounded-full bg-[color:var(--color-border)]">
        <motion.div
          className="h-full origin-left rounded-full"
          style={{ scaleX: scale, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

function ReplyCard({
  k,
  index,
  card,
  name,
  line,
  via,
}: {
  k: MotionValue<number>;
  index: number;
  card: (typeof CARDS)[number];
  name: string;
  line: string;
  via: string;
}) {
  // Chaque carte a sa fenêtre d'arrivée dans la progression de la scène.
  const start = index / (CARDS.length + 1);
  const end = start + 1.4 / (CARDS.length + 1);
  const local = useTransform(k, [start, end], [0, 1], { clamp: true });
  const y = useTransform(local, [0, 1], ['-140%', `${card.y}%`]);
  const x = useTransform(local, [0, 1], [`${card.x * 1.6}%`, `${card.x}%`]);
  const rotate = useTransform(local, [0, 1], [card.r * 3, card.r]);
  const opacity = useTransform(local, [0, 0.25, 1], [0, 1, 1]);
  const scale = useTransform(local, [0, 0.85, 1], [1.12, 0.98, 1]);

  return (
    <motion.div
      className="absolute top-1/2 left-1/2 w-[62%] max-w-[340px] -translate-x-1/2 -translate-y-1/2 lg:w-[68%]"
      style={{ zIndex: index + 1 }}
    >
      <motion.div
        style={{ x, y, rotate, opacity, scale }}
        className="relative rounded-[6px] border border-[oklch(88%_0.02_70)] bg-[oklch(98.5%_0.008_80)] px-6 pt-5 pb-6 shadow-[0_1px_0_oklch(100%_0_0/80%)_inset,0_18px_40px_-18px_oklch(30%_0.04_30/45%),0_4px_10px_-4px_oklch(30%_0.04_30/20%)]"
      >
        <div className="flex items-center justify-between font-mono text-[9px] tracking-[0.24em] text-[color:var(--color-ink-500)] uppercase">
          <span>{via}</span>
          <span className="tabular-nums">{card.time}</span>
        </div>
        <p
          className={cn(
            script.className,
            'mt-3 truncate text-[clamp(1.6rem,3.6vw,2.6rem)] leading-tight text-[color:var(--color-ink-900)]',
          )}
        >
          {name}
        </p>
        <div className="mt-3 flex items-center gap-2.5 border-t border-dashed border-[oklch(85%_0.02_70)] pt-3">
          <span
            className={cn(
              'grid h-6 w-6 shrink-0 place-items-center rounded-full',
              card.yes
                ? 'bg-[color:var(--color-sage-100)] text-[color:var(--color-sage-700)]'
                : 'bg-[color:var(--color-blush-100)] text-[color:var(--color-blush-700)]',
            )}
          >
            {card.yes ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
          </span>
          <span className="text-sm text-[color:var(--color-ink-700)]">{line}</span>
        </div>
      </motion.div>
    </motion.div>
  );
}
