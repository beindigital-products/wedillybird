'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';
import {
  BudgetPanel,
  DEMO,
  DayOfCard,
  Panel,
  RepliesPanel,
  SeatingPanel,
  Stat,
  TasksPanel,
  WhatsAppCard,
  repliedAt,
  useLoopStep,
} from '@/components/landing/product-mocks';

const TABS = [
  'weddings',
  'replies',
  'reminders',
  'seating',
  'planning',
  'budget',
  'dayOf',
  'photos',
] as const;
type Tab = (typeof TABS)[number];

const LIST = ['Aminata Diallo', 'Léa Girard', 'Tom Girard', 'Mamadou Keita', 'Sophie Arnaud'];

/** Mariages fictifs de l'agence : couple, date, réponses reçues / invités, alerte. */
const WEDDINGS = [
  { couple: 'Camille & Hugo', key: 'w1', replied: 96, guests: 120, alert: 'remind' },
  { couple: 'Inès & Karim', key: 'w2', replied: 148, guests: 180, alert: 'seating' },
  { couple: 'Julie & Thomas', key: 'w3', replied: 12, guests: 90, alert: 'sent' },
  { couple: 'Fatou & Arnaud', key: 'w4', replied: 0, guests: 140, alert: 'draft' },
] as const;

/**
 * Pros — visite des outils.
 *
 * Huit onglets, un par outil, chacun avec son écran de démonstration. Le
 * premier montre tous les mariages de l'agence, les suivants ouvrent celui de
 * Camille et Hugo. La visite avance seule toutes les 5 s jusqu'au premier clic,
 * puis c'est le visiteur qui choisit. Remplace les « 11 piliers ».
 */
export function ProsTour() {
  const t = useTranslations('Pros.tour');
  const tp = useTranslations('Landing.product');
  const [picked, setPicked] = useState<Tab | null>(null);
  const auto = useLoopStep(TABS.length, 5000, picked === null);
  const active: Tab = picked ?? TABS[auto]!;
  const step = useLoopStep(5, 1500);
  const replied = repliedAt(step);

  return (
    <section
      id="fonctionnalites"
      className="paper-grain relative scroll-mt-20 bg-[color:var(--color-ivory-100)] py-32"
    >
      <div className="container-page">
        <header className="mb-16 flex max-w-4xl flex-col gap-7">
          <span className="text-xs font-medium tracking-[0.24em] text-[color:var(--color-gold-700)] uppercase">
            {t('eyebrow')}
          </span>
          <h2
            className="font-display text-balance italic"
            style={{
              fontSize: 'clamp(2.25rem, 5vw, 3.75rem)',
              lineHeight: 1.02,
              letterSpacing: '-0.025em',
              color: 'var(--color-ink-900)',
            }}
          >
            {t('title')}
          </h2>
          <p className="max-w-2xl text-base leading-relaxed text-[color:var(--color-ink-700)] sm:text-lg">
            {t('subtitle')}
          </p>
        </header>

        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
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
                  onClick={() => setPicked(tab)}
                  className={cn(
                    'focus-ring shrink-0 snap-start rounded-full border px-4 py-2 text-left transition-colors lg:rounded-none lg:border-0 lg:border-b lg:px-0 lg:py-5',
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
                        'lg:font-display text-sm whitespace-nowrap lg:text-[1.75rem] lg:leading-tight lg:italic',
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

          <div
            id="tour-panel"
            role="tabpanel"
            aria-labelledby={`tour-tab-${active}`}
            className="relative min-h-[420px] rounded-[var(--radius-3xl)] border border-[color:var(--color-border)] bg-[color:var(--color-ivory-50)] p-5 shadow-[var(--shadow-lifted)] sm:p-8 lg:sticky lg:top-28 lg:self-start"
          >
            <p className="mb-5 text-[15px] leading-relaxed text-[color:var(--color-ink-700)] lg:hidden">
              {t(`tabs.${active}.desc`)}
            </p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                aria-hidden
                className="grid gap-3"
              >
                {active === 'weddings' ? (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <Stat label={t('panels.inProgress')} value={WEDDINGS.length} />
                      <Stat label={t('panels.needAction')} value={2} tone="gold" />
                    </div>
                    <Panel title={t('panels.allWeddings')}>
                      <ul className="grid gap-3">
                        {WEDDINGS.map((w) => (
                          <li key={w.key} className="flex items-center justify-between gap-3">
                            <span className="min-w-0">
                              <span className="block truncate font-medium">{w.couple}</span>
                              <span className="text-xs text-[color:var(--color-ink-500)]">
                                {t(`panels.dates.${w.key}`)} ·{' '}
                                {t('panels.replied', { replied: w.replied, guests: w.guests })}
                              </span>
                            </span>
                            <span
                              className={cn(
                                'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                                w.alert === 'remind' || w.alert === 'seating'
                                  ? 'bg-[color:var(--color-champagne-200)] text-[color:var(--color-gold-700)]'
                                  : 'bg-[color:var(--color-ivory-100)] text-[color:var(--color-ink-500)]',
                              )}
                            >
                              {t(`panels.alerts.${w.alert}`)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </Panel>
                  </>
                ) : null}
                {active === 'replies' ? (
                  <>
                    <div className="grid grid-cols-3 gap-3">
                      <Stat label={tp('stats.replied')} value={replied} />
                      <Stat
                        label={tp('stats.toRemind')}
                        value={DEMO.guests - replied}
                        tone="gold"
                      />
                      <Stat label={t('panels.vegetarian')} value={11} />
                    </div>
                    <RepliesPanel step={step} />
                  </>
                ) : null}
                {active === 'reminders' ? (
                  <>
                    <Panel title={t('panels.noReply')} aside={String(DEMO.guests - replied)}>
                      <div className="rounded-xl bg-[color:var(--color-blush-700)] py-2.5 text-center text-sm font-medium text-white">
                        {t('panels.remindAll')}
                      </div>
                      <ul className="mt-3 grid gap-1.5 text-[color:var(--color-ink-500)]">
                        <li>{t('panels.remind7')}</li>
                        <li>{t('panels.remind1')}</li>
                      </ul>
                    </Panel>
                    <WhatsAppCard className="shadow-none" />
                  </>
                ) : null}
                {active === 'seating' ? <SeatingPanel step={step} /> : null}
                {active === 'planning' ? (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <Stat label={t('panels.tasksDone')} value={31} />
                      <Stat label={tp('stats.lateTasks')} value={2} tone="blush" />
                    </div>
                    <TasksPanel />
                  </>
                ) : null}
                {active === 'budget' ? <BudgetPanel /> : null}
                {active === 'dayOf' ? (
                  <>
                    <DayOfCard step={step} className="shadow-none" />
                    <Panel title={t('panels.lastScans')} aside={t('panels.offline')}>
                      <ul className="grid gap-2.5">
                        {LIST.slice(0, 3).map((name, i) => (
                          <li key={name} className="flex justify-between">
                            <span>{name}</span>
                            <span className="text-[color:var(--color-ink-500)] tabular-nums">
                              {t('panels.table', { n: i + 1 })}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </Panel>
                  </>
                ) : null}
                {active === 'photos' ? (
                  <Panel title={t('panels.gallery')} aside={t('panels.photoCount')}>
                    <div className="grid grid-cols-4 gap-2">
                      {Array.from({ length: 8 }, (_, i) => (
                        <div
                          key={i}
                          className="aspect-square rounded-lg"
                          style={{
                            background:
                              i % 3 === 0
                                ? 'var(--color-blush-200)'
                                : i % 3 === 1
                                  ? 'var(--color-champagne-200)'
                                  : 'var(--color-ivory-100)',
                          }}
                        />
                      ))}
                    </div>
                    <p className="mt-3 text-xs text-[color:var(--color-ink-500)]">
                      {t('panels.selfie')}
                    </p>
                  </Panel>
                ) : null}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
