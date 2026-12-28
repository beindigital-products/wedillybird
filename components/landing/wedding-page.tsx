'use client';

import { useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { CalendarPlus, Music2, Navigation } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useLoopStep } from './product-mocks';
import { SectionKicker } from './section-kicker';

const BLOCKS = [
  'schedule',
  'photos',
  'story',
  'table',
  'moments',
  'music',
  'practical',
  'gifts',
  'guestbook',
  'alerts',
] as const;
type Block = (typeof BLOCKS)[number];

/** Rubriques réservées à Signature et plus (cf. `convex/lib/invitationPlan.ts`). */
const FROM_SIGNATURE: ReadonlySet<Block> = new Set(['table', 'moments']);

const SCHEDULE = ['t1', 't2', 't3', 't4'] as const;
const SWATCHES = ['oklch(72% 0.08 20)', 'oklch(88% 0.05 85)', 'oklch(62% 0.05 150)'];

/**
 * Landing — « La page de mariage » : ce que voit l'invité sur son téléphone
 * après avoir ouvert son invitation. Un téléphone qui change de rubrique,
 * huit rubriques cliquables. Les rubriques et leurs limites par formule sont
 * celles de `convex/lib/invitationPlan.ts` et `invitationSections.ts`.
 */
export function LandingWeddingPage() {
  const t = useTranslations('Landing.weddingPage');
  const reduced = useReducedMotion();
  const [picked, setPicked] = useState<Block | null>(null);
  const auto = useLoopStep(BLOCKS.length, 4500, picked === null);
  const active: Block = picked ?? BLOCKS[auto]!;

  return (
    <section
      id="wedding-page"
      className="paper-grain relative overflow-hidden bg-[color:var(--color-ivory-50)] py-24 sm:py-32"
    >
      <div className="container-wide grid items-center gap-14 lg:grid-cols-[1fr_auto] lg:gap-20">
        <div>
          <SectionKicker n="03">{t('kicker')}</SectionKicker>
          <h2
            className="font-display mt-6 text-balance"
            style={{
              fontWeight: 400,
              fontSize: 'clamp(2rem, 4.4vw, 3.5rem)',
              lineHeight: 1,
              letterSpacing: '-0.03em',
              color: 'var(--color-ink-900)',
            }}
          >
            {t('title')} <span style={{ color: 'var(--color-blush-700)' }}>{t('titleAccent')}</span>
          </h2>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-[color:var(--color-ink-700)] sm:text-lg">
            {t('subtitle')}
          </p>

          <ul className="mt-8 grid gap-2 sm:grid-cols-2" role="tablist" aria-label={t('kicker')}>
            {BLOCKS.map((b) => (
              <li key={b}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={active === b}
                  onClick={() => setPicked(b)}
                  className={cn(
                    'focus-ring w-full rounded-xl border px-4 py-3 text-left transition-colors',
                    active === b
                      ? 'border-[color:var(--color-gold-500)] bg-white shadow-sm'
                      : 'border-[color:var(--color-border)] hover:bg-white/70',
                  )}
                >
                  <span className="flex items-center justify-between gap-3 text-sm font-medium text-[color:var(--color-ink-900)]">
                    {t(`blocks.${b}.name`)}
                    {FROM_SIGNATURE.has(b) ? (
                      <span className="rounded-full bg-[color:var(--color-gold-500)]/15 px-2 py-0.5 font-mono text-[9px] tracking-[0.16em] text-[color:var(--color-gold-700)] uppercase">
                        {t('fromSignature')}
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-1 block text-[13px] leading-snug text-[color:var(--color-ink-500)]">
                    {t(`blocks.${b}.desc`)}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <p className="mt-6 max-w-xl text-sm text-[color:var(--color-ink-500)]">{t('planNote')}</p>
        </div>

        {/* Téléphone de l'invité */}
        <div className="mx-auto w-[280px] shrink-0 sm:w-[300px]">
          <div className="rounded-[2.4rem] border border-[color:var(--color-ink-900)]/10 bg-[color:var(--color-ink-900)] p-2.5 shadow-2xl">
            <div className="relative h-[480px] overflow-hidden rounded-[1.9rem] bg-[color:var(--color-ivory-50)]">
              <p className="px-5 pt-6 text-center font-mono text-[9px] tracking-[0.3em] text-[color:var(--color-gold-700)] uppercase">
                {t('phone.names')}
              </p>
              <p className="px-5 pb-3 text-center font-mono text-[9px] tracking-[0.2em] text-[color:var(--color-ink-500)] uppercase">
                {t('phone.date')}
              </p>
              <ul
                aria-hidden
                className="mx-3 mb-3 flex gap-1.5 overflow-hidden rounded-full border border-[color:var(--color-border)] bg-white/80 p-1 text-[10px] text-[color:var(--color-ink-500)]"
              >
                {(['programme', 'photos', 'reply', 'table'] as const).map((k) => (
                  <li
                    key={k}
                    className="rounded-full px-2.5 py-1 first:bg-[color:var(--color-ink-900)] first:text-white"
                  >
                    {t(`phone.nav.${k}`)}
                  </li>
                ))}
              </ul>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={active}
                  initial={reduced ? false : { opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? undefined : { opacity: 0, y: -12 }}
                  transition={{ duration: 0.35 }}
                  className="px-4"
                >
                  <h3 className="font-display mb-3 text-center text-xl text-[color:var(--color-ink-900)]">
                    {t(`blocks.${active}.name`)}
                  </h3>
                  <Screen block={active} />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Screen({ block }: { block: Block }) {
  const t = useTranslations('Landing.weddingPage.phone');
  const card = 'rounded-2xl border border-[color:var(--color-border)] bg-white p-3.5 text-[13px]';

  switch (block) {
    case 'schedule':
      return (
        <div className="space-y-3">
          <ol className={cn(card, 'space-y-2.5')}>
            {SCHEDULE.map((k) => (
              <li key={k} className="flex gap-3">
                <span className="w-11 shrink-0 font-mono text-[11px] text-[color:var(--color-gold-700)]">
                  {t(`schedule.${k}.time`)}
                </span>
                <span className="text-[color:var(--color-ink-900)]">
                  {t(`schedule.${k}.label`)}
                </span>
              </li>
            ))}
          </ol>
          <div className="flex gap-2">
            <span className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[color:var(--color-ink-900)] py-2 text-[12px] text-white">
              <CalendarPlus className="size-3.5" aria-hidden /> {t('addCalendar')}
            </span>
            <span className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[color:var(--color-border)] bg-white py-2 text-[12px]">
              <Navigation className="size-3.5" aria-hidden /> {t('directions')}
            </span>
          </div>
        </div>
      );
    case 'photos':
      return (
        <div className="grid grid-cols-3 gap-1.5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Image
              key={i}
              src={`/landing/tour/party-${i}.jpg`}
              alt=""
              width={120}
              height={150}
              className={cn(
                'aspect-[4/5] w-full rounded-lg object-cover',
                i === 1 && 'col-span-2 row-span-2 aspect-square',
              )}
            />
          ))}
        </div>
      );
    case 'story':
      return (
        <div className={card}>
          <p className="font-display text-base text-[color:var(--color-ink-900)]">
            {t('story.title')}
          </p>
          <p className="mt-2 leading-relaxed text-[color:var(--color-ink-700)]">
            {t('story.text')}
          </p>
        </div>
      );
    case 'table':
      return (
        <div className="space-y-3">
          <div className={cn(card, 'text-center')}>
            <p className="font-mono text-[9px] tracking-[0.24em] text-[color:var(--color-ink-500)] uppercase">
              {t('table.label')}
            </p>
            <p className="font-display mt-1 text-3xl text-[color:var(--color-blush-700)]">
              {t('table.name')}
            </p>
            <p className="mt-2 text-[color:var(--color-ink-500)]">{t('table.with')}</p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className={cn(
                  'flex aspect-square items-center justify-center rounded-full border text-[10px]',
                  i === 1
                    ? 'border-[color:var(--color-blush-700)] bg-[color:var(--color-blush-700)]/10 text-[color:var(--color-blush-700)]'
                    : 'border-[color:var(--color-border)] bg-white text-[color:var(--color-ink-500)]',
                )}
              >
                {i === 1 ? t('table.you') : i + 1}
              </div>
            ))}
          </div>
        </div>
      );
    case 'moments':
      return (
        <div className={cn(card, 'space-y-2.5')}>
          {(['m1', 'm2', 'm3'] as const).map((k, i) => (
            <div key={k} className="flex items-center justify-between gap-2">
              <span className="text-[color:var(--color-ink-900)]">{t(`moments.${k}`)}</span>
              <span
                className={cn(
                  'rounded-full px-2.5 py-1 text-[11px]',
                  i === 2
                    ? 'bg-[color:var(--color-ivory-100)] text-[color:var(--color-ink-500)]'
                    : 'bg-[color:var(--color-sage-500)]/15 text-[color:var(--color-sage-700)]',
                )}
              >
                {i === 2 ? t('moments.no') : t('moments.yes')}
              </span>
            </div>
          ))}
        </div>
      );
    case 'alerts':
      return (
        <div className={card}>
          <p className="font-mono text-[9px] tracking-[0.2em] text-[color:var(--color-ink-500)] uppercase">
            {t('alerts.channel')}
          </p>
          <p className="mt-2 leading-relaxed text-[color:var(--color-ink-900)]">
            {t('alerts.text')}
          </p>
          <p className="mt-2 text-[11px] text-[color:var(--color-gold-700)]">{t('alerts.link')}</p>
        </div>
      );
    case 'music':
      return (
        <div className={cn(card, 'flex items-center gap-3')}>
          <span className="flex size-10 items-center justify-center rounded-full bg-[color:var(--color-gold-500)]/20 text-[color:var(--color-gold-700)]">
            <Music2 className="size-4" aria-hidden />
          </span>
          <span>
            <span className="block font-medium text-[color:var(--color-ink-900)]">
              {t('music.title')}
            </span>
            <span className="text-[color:var(--color-ink-500)]">{t('music.note')}</span>
          </span>
        </div>
      );
    case 'practical':
      return (
        <div className="space-y-3">
          <div className={card}>
            <p className="font-medium text-[color:var(--color-ink-900)]">{t('practical.attire')}</p>
            <div className="mt-2 flex gap-1.5">
              {SWATCHES.map((c) => (
                <span
                  key={c}
                  className="size-6 rounded-full border border-black/5"
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
          <div className={card}>
            <p className="font-medium text-[color:var(--color-ink-900)]">
              {t('practical.lodging')}
            </p>
            <p className="mt-1 text-[color:var(--color-ink-500)]">{t('practical.lodgingNote')}</p>
          </div>
        </div>
      );
    case 'gifts':
      return (
        <div className={card}>
          <p className="leading-relaxed text-[color:var(--color-ink-700)]">{t('gifts.message')}</p>
          <p className="mt-3 flex items-center justify-between rounded-lg bg-[color:var(--color-ivory-100)] px-3 py-2 font-mono text-[11px]">
            {t('gifts.iban')}
            <span className="font-sans text-[11px] text-[color:var(--color-gold-700)]">
              {t('gifts.copy')}
            </span>
          </p>
        </div>
      );
    case 'guestbook':
      return (
        <div className="space-y-2.5">
          {(['m1', 'm2'] as const).map((k) => (
            <div key={k} className={card}>
              <p className="leading-relaxed text-[color:var(--color-ink-700)]">
                {t(`guestbook.${k}.text`)}
              </p>
              <p className="mt-1.5 text-[11px] text-[color:var(--color-ink-500)]">
                {t(`guestbook.${k}.author`)}
              </p>
            </div>
          ))}
        </div>
      );
  }
}
