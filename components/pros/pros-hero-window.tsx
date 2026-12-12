'use client';

import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';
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
} from '@/components/landing/product-mocks';

/**
 * Mariages fictifs de l'agence de démonstration. Le premier est celui ouvert
 * dans la fenêtre (Camille & Hugo, mêmes données que les écrans de démo).
 */
const WEDDINGS = [
  { couple: 'Camille & Hugo', key: 'w1' },
  { couple: 'Inès & Karim', key: 'w2' },
  { couple: 'Julie & Thomas', key: 'w3' },
  { couple: 'Fatou & Arnaud', key: 'w4' },
] as const;

/**
 * Pros — figure du hero : l'espace d'une agence avec plusieurs mariages en
 * cours, et l'un d'eux ouvert. Les réponses arrivent une à une, les compteurs
 * suivent et les invités se placent à table, en boucle. Décoratif : masqué aux
 * lecteurs d'écran, le texte du hero porte le message.
 */
export function ProsHeroWindow() {
  const t = useTranslations('Pros.heroWindow');
  const tp = useTranslations('Landing.product');
  const step = useLoopStep(5, 1800);
  const replied = repliedAt(step);

  return (
    <div aria-hidden className="relative w-full select-none">
      <div className="overflow-hidden rounded-[22px] border border-[color:var(--color-border)] bg-[color:var(--color-ivory-50)] shadow-[0_30px_80px_-30px_oklch(48%_0.085_22/35%)]">
        {/* Barre de l'agence : son nom et ses mariages en cours */}
        <div className="flex h-12 items-center gap-4 border-b border-[color:var(--color-border)] bg-[color:var(--color-ivory-100)] px-5">
          <span className="font-display shrink-0 text-lg text-[color:var(--color-ink-900)] italic">
            {t('agency')}
          </span>
          <span className="h-5 w-px shrink-0 bg-[color:var(--color-border)]" />
          <ul className="flex min-w-0 gap-1.5 overflow-hidden">
            {WEDDINGS.map((w, i) => (
              <li
                key={w.key}
                className={cn(
                  'shrink-0 rounded-full px-3 py-1 text-xs whitespace-nowrap',
                  i === 0
                    ? 'bg-white font-semibold text-[color:var(--color-ink-900)] shadow-[0_1px_0_oklch(84%_0.02_60)]'
                    : 'text-[color:var(--color-ink-500)]',
                  i === 2 && 'hidden 2xl:block',
                  i > 2 && 'hidden',
                )}
              >
                {w.couple}
                <span className="ml-1.5 font-normal text-[color:var(--color-ink-500)]">
                  {t(`weddings.${w.key}`)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
          <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:grid-cols-4">
            <Stat label={tp('stats.guests')} value={DEMO.guests} />
            <Stat label={tp('stats.replied')} value={replied} />
            <Stat label={tp('stats.toRemind')} value={DEMO.guests - replied} tone="gold" />
            <Stat label={tp('stats.lateTasks')} value={2} tone="blush" />
          </div>
          <RepliesPanel step={step} />
          <SeatingPanel step={step} />
          <TasksPanel className="hidden sm:block" />
          <BudgetPanel className="hidden sm:block" />
        </div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-[1.3fr_1fr] lg:absolute lg:-bottom-24 lg:-left-10 lg:mt-0 lg:w-[560px]">
        <WhatsAppCard />
        <DayOfCard step={step} />
      </div>
    </div>
  );
}
