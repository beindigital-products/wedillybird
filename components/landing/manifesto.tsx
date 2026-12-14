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
import { Bell, FileSpreadsheet, Mail, MessageCircle } from 'lucide-react';
import { cn } from '@/lib/cn';
import { inViewOnce } from '@/lib/motion/presets';

const script = Pinyon_Script({ weight: '400', subsets: ['latin'], display: 'swap' });

type Kind = 'mail' | 'sheet' | 'chat' | 'note' | 'notif';
type Status = 'yes' | 'yesMany' | 'no' | 'wait';

/**
 * Chaque morceau du « bazar » (mail, Excel, message, post-it, notification)
 * devient une ligne de la liste d'invités. Position de départ (left %, top px,
 * rotation, largeur %) posée à la main pour un désordre crédible.
 */
const ITEMS: ReadonlyArray<{
  key: string;
  kind: Kind;
  status: Status;
  left: number;
  top: number;
  r: number;
  w: number;
}> = [
  { key: 'i1', kind: 'mail', status: 'yes', left: 2, top: 24, r: -6, w: 62 },
  { key: 'i2', kind: 'sheet', status: 'yesMany', left: 40, top: 96, r: 5, w: 58 },
  { key: 'i3', kind: 'chat', status: 'yes', left: 6, top: 178, r: -3, w: 52 },
  { key: 'i4', kind: 'note', status: 'no', left: 58, top: 214, r: 8, w: 38 },
  { key: 'i5', kind: 'chat', status: 'yes', left: 28, top: 300, r: 4, w: 54 },
  { key: 'i6', kind: 'notif', status: 'wait', left: 0, top: 388, r: -4, w: 48 },
  { key: 'i7', kind: 'mail', status: 'yesMany', left: 44, top: 430, r: -7, w: 56 },
];

const HEADER = 64;
const ROW = 62;

/**
 * Landing — Chapitre 02. Scène pilotée par le défilement : à gauche le titre,
 * à droite le désordre d'avant (mails, Excel, messages, post-it) qui se range
 * tout seul en une liste d'invités propre pendant qu'on descend. Le texte
 * « Hier » laisse la place à « Désormais ». En mouvement réduit : état final,
 * sans section collante.
 */
export function LandingManifesto() {
  const t = useTranslations('Landing.manifesto');
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const done = useMotionValue(1);
  const p = reduced ? done : scrollYProgress;
  const k = useTransform(p, [0.15, 0.75], [0, 1], { clamp: true });

  const beforeOpacity = useTransform(k, [0.2, 0.5], [1, 0]);
  const afterOpacity = useTransform(k, [0.45, 0.75], [0, 1]);
  const panelOpacity = useTransform(k, [0.45, 0.9], [0, 1]);
  const line = useTransform(k, [0, 1], [0, 1]);

  return (
    <>
      <section
        ref={ref}
        aria-labelledby="manifesto-title"
        className={cn(
          'paper-grain relative bg-[color:var(--color-ivory-50)]',
          !reduced && 'h-[240vh]',
        )}
      >
        <div
          className={cn(
            'flex items-center overflow-hidden pt-24 pb-10 lg:py-20',
            !reduced && 'sticky top-0 min-h-[100svh]',
          )}
        >
          <div className="container-page grid w-full grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
            {/* Gauche : titre et texte Hier → Désormais */}
            <div className="flex flex-col">
              <span className="font-mono text-[11px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase">
                {t('chapter')}
              </span>
              <h2
                id="manifesto-title"
                className="font-display mt-5 text-balance"
                style={{
                  fontSize: 'clamp(2rem, 4.6vw, 4rem)',
                  lineHeight: 1,
                  letterSpacing: '-0.025em',
                  color: 'var(--color-ink-900)',
                }}
              >
                {t('title')}
              </h2>

              <div className="mt-8 flex items-center gap-3 font-mono text-[10px] tracking-[0.32em] uppercase lg:mt-12">
                <span className="text-[color:var(--color-ink-400)]">{t('before.label')}</span>
                <span className="relative h-px w-16 bg-[color:var(--color-border)]">
                  <motion.span
                    className="absolute inset-0 origin-left bg-[color:var(--color-blush-600)]"
                    style={{ scaleX: line }}
                  />
                </span>
                <span className="text-[color:var(--color-blush-700)]">{t('after.label')}</span>
              </div>

              <div className="relative mt-4 min-h-[5.5rem] max-w-md lg:min-h-[7rem]">
                <motion.p
                  style={{ opacity: beforeOpacity }}
                  className="absolute inset-0 text-base leading-relaxed text-[color:var(--color-ink-500)] lg:text-lg"
                >
                  {t('before.body')}
                </motion.p>
                <motion.p
                  style={{ opacity: afterOpacity }}
                  className="absolute inset-0 text-base leading-relaxed text-[color:var(--color-ink-900)] lg:text-lg"
                >
                  {t('after.body')}
                </motion.p>
              </div>
            </div>

            {/* Droite : le désordre qui se range */}
            <div
              aria-hidden
              className="relative mx-auto h-[416px] w-full max-w-[520px] sm:h-[520px] lg:h-[560px]"
            >
              {/* Sur mobile, la scène garde ses proportions et est réduite à 80 %. */}
              <div className="absolute top-0 left-1/2 h-[520px] w-[125%] origin-top -translate-x-1/2 scale-[0.8] sm:w-full sm:scale-100 lg:h-[560px]">
                <motion.div
                  style={{ opacity: panelOpacity }}
                  className="absolute inset-x-0 top-0 rounded-2xl border border-[color:var(--color-border)] bg-white/80 shadow-[0_30px_60px_-30px_oklch(30%_0.04_30/35%)] backdrop-blur"
                >
                  <div
                    className="flex items-center justify-between border-b border-[color:var(--color-border)] px-5"
                    style={{ height: HEADER - 8 }}
                  >
                    <span className="font-display text-lg">{t('list.title')}</span>
                    <span className="font-mono text-[10px] tracking-[0.24em] text-[color:var(--color-ink-500)] uppercase">
                      {t('list.count')}
                    </span>
                  </div>
                  <div style={{ height: ITEMS.length * ROW + 8 }} />
                </motion.div>

                {ITEMS.map((it, i) => (
                  <Piece
                    key={it.key}
                    k={k}
                    index={i}
                    item={it}
                    mess={t(`items.${it.key}.mess`)}
                    name={t(`items.${it.key}.name`)}
                    status={t(`status.${it.status}`)}
                    detail={t.has(`items.${it.key}.detail`) ? t(`items.${it.key}.detail`) : ''}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Phrase de clôture, hors de la scène collante */}
      <section className="bg-[color:var(--color-ivory-50)] pt-8 pb-28 sm:pb-36">
        <motion.figure
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0, transition: { duration: 0.7, ease: 'easeOut' } }}
          viewport={inViewOnce}
          className="container-page mx-auto max-w-4xl text-center"
        >
          <span
            aria-hidden
            className="font-display block text-6xl text-[color:var(--color-gold-500)]"
          >
            &ldquo;
          </span>
          <blockquote
            className="font-display mx-auto mt-2 text-balance"
            style={{
              fontSize: 'clamp(1.75rem, 4.5vw, 3rem)',
              lineHeight: 1.15,
              letterSpacing: '-0.022em',
              color: 'var(--color-ink-900)',
            }}
          >
            {t('pullquote')}
          </blockquote>
        </motion.figure>
      </section>
    </>
  );
}

const KIND_ICON = { mail: Mail, sheet: FileSpreadsheet, chat: MessageCircle, notif: Bell } as const;

function Piece({
  k,
  index,
  item,
  mess,
  name,
  status,
  detail,
}: {
  k: MotionValue<number>;
  index: number;
  item: (typeof ITEMS)[number];
  mess: string;
  name: string;
  status: string;
  detail: string;
}) {
  // Chaque morceau part un peu après le précédent.
  const start = index * 0.07;
  const local = useTransform(k, [start, start + 0.5], [0, 1], { clamp: true });
  const left = useTransform(local, [0, 1], [`${item.left}%`, '0%']);
  const width = useTransform(local, [0, 1], [`${item.w}%`, '100%']);
  const top = useTransform(local, [0, 1], [item.top, HEADER + index * ROW]);
  const rotate = useTransform(local, [0, 1], [item.r, 0]);
  const messOpacity = useTransform(local, [0, 0.45], [1, 0]);
  const rowOpacity = useTransform(local, [0.5, 1], [0, 1]);
  const Icon = item.kind === 'note' ? null : KIND_ICON[item.kind];

  const messStyle: Record<Kind, string> = {
    mail: 'bg-white border border-[color:var(--color-border)] text-[color:var(--color-ink-700)]',
    sheet:
      'bg-[color:var(--color-sage-50)] border border-[color:var(--color-sage-300)] font-mono text-[12px] text-[color:var(--color-sage-700)]',
    chat: 'bg-[oklch(93%_0.05_145)] text-[color:var(--color-ink-900)] rounded-bl-sm',
    note: 'bg-[color:var(--color-gold-300)] text-[color:var(--color-ink-900)] rounded-sm',
    notif: 'bg-[color:var(--color-ink-900)] text-white',
  };
  const dot: Record<Status, string> = {
    yes: 'bg-[color:var(--color-sage-100)] text-[color:var(--color-sage-700)]',
    yesMany: 'bg-[color:var(--color-sage-100)] text-[color:var(--color-sage-700)]',
    no: 'bg-[color:var(--color-blush-100)] text-[color:var(--color-blush-700)]',
    wait: 'bg-[oklch(95%_0.03_80)] text-[color:var(--color-gold-800)]',
  };

  return (
    <motion.div
      className="absolute"
      style={{ left, top, width, rotate, height: ROW - 10, zIndex: 10 + index }}
    >
      {/* Avant : le morceau du désordre */}
      <motion.div
        style={{ opacity: messOpacity }}
        className={cn(
          'absolute inset-0 flex items-center gap-2.5 rounded-xl px-4 text-sm shadow-[0_10px_24px_-14px_oklch(30%_0.04_30/45%)]',
          messStyle[item.kind],
        )}
      >
        {Icon ? <Icon className="h-4 w-4 shrink-0 opacity-70" /> : null}
        <span
          className={cn(
            'truncate',
            item.kind === 'note' && cn(script.className, 'text-2xl leading-none'),
          )}
        >
          {mess}
        </span>
      </motion.div>

      {/* Après : la ligne rangée de la liste */}
      <motion.div
        style={{ opacity: rowOpacity }}
        className="absolute inset-x-3 inset-y-0 flex items-center gap-3 border-b border-[color:var(--color-border)] px-2"
      >
        <span className="font-display min-w-0 flex-1 truncate text-lg">{name}</span>
        <span className="hidden truncate text-xs text-[color:var(--color-ink-500)] sm:inline">
          {detail}
        </span>
        <span
          className={cn(
            'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium',
            dot[item.status],
          )}
        >
          {status}
        </span>
      </motion.div>
    </motion.div>
  );
}
