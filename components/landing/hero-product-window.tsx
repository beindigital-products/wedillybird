'use client';

import { useTranslations } from 'next-intl';
import {
  BudgetPanel,
  DEMO,
  DayOfCard,
  RepliesPanel,
  SeatingPanel,
  Stat,
  TasksPanel,
  WhatsAppCard,
  repliedAt,
  useLoopStep,
} from './product-mocks';

const NAV = [
  'overview',
  'guests',
  'messages',
  'seating',
  'planning',
  'budget',
  'vendors',
  'dayOf',
  'photos',
] as const;

/**
 * Landing — figure du hero : l'écran d'un mariage, vivant.
 *
 * Remplace la carte d'invitation 3D : le haut de page montre le produit entier
 * (réponses, plan de table, tâches, budget, jour J), pas seulement
 * l'invitation. Les réponses arrivent une à une, les compteurs suivent et les
 * invités se placent à table, en boucle. Décoratif : masqué aux lecteurs
 * d'écran, le texte du hero porte le message.
 */
export function HeroProductWindow() {
  const t = useTranslations('Landing.product');
  const step = useLoopStep(5, 1800);
  const replied = repliedAt(step);

  return (
    <div aria-hidden className="relative w-full select-none lg:w-[840px]">
      <div className="overflow-hidden rounded-[22px] border border-[color:var(--color-border)] bg-[color:var(--color-ivory-50)] shadow-[0_30px_80px_-30px_oklch(48%_0.085_22/35%)] lg:[transform-origin:left_center] lg:[transform:perspective(2200px)_rotateY(-8deg)_rotateX(3deg)]">
        <div className="flex h-11 items-center justify-between gap-4 border-b border-[color:var(--color-border)] bg-[color:var(--color-ivory-100)] px-5">
          <span className="hidden font-mono text-[10px] tracking-[0.24em] text-[color:var(--color-ink-500)] uppercase sm:inline">
            {t('window.wedding')}
          </span>
          <span className="font-display text-xl text-[color:var(--color-ink-900)] italic">
            Camille &amp; Hugo
          </span>
          <span className="hidden font-mono text-[10px] tracking-[0.24em] text-[color:var(--color-ink-500)] uppercase sm:inline">
            {t('window.countdown')}
          </span>
        </div>
        <div className="grid lg:grid-cols-[150px_1fr]">
          <ul className="hidden border-r border-[color:var(--color-border)] p-3 text-[13px] leading-9 text-[color:var(--color-ink-500)] lg:block">
            {NAV.map((key, i) => (
              <li
                key={key}
                className={
                  i === 0
                    ? 'rounded-lg bg-[color:var(--color-ivory-100)] px-2.5 font-semibold text-[color:var(--color-ink-900)]'
                    : 'px-2.5'
                }
              >
                {t(`window.nav.${key}`)}
              </li>
            ))}
          </ul>
          <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
            <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:grid-cols-4">
              <Stat label={t('stats.guests')} value={DEMO.guests} />
              <Stat label={t('stats.replied')} value={replied} />
              <Stat label={t('stats.toRemind')} value={DEMO.guests - replied} tone="gold" />
              <Stat label={t('stats.lateTasks')} value={2} tone="blush" />
            </div>
            <RepliesPanel step={step} />
            <SeatingPanel step={step} />
            <TasksPanel className="hidden sm:block" />
            <BudgetPanel className="hidden sm:block" />
          </div>
        </div>
      </div>
      <WhatsAppCard className="relative mt-3 lg:absolute lg:-bottom-16 lg:-left-12 lg:mt-0 lg:w-[300px]" />
      <DayOfCard
        step={step}
        className="relative mt-3 lg:absolute lg:right-[250px] lg:-bottom-10 lg:mt-0 lg:w-[240px]"
      />
    </div>
  );
}
