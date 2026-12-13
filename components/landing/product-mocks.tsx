'use client';

import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';

/**
 * Landing — écrans de démonstration du produit.
 *
 * Petits panneaux statiques ou animés (réponses, plan de table, tâches,
 * budget, rappels, jour J, photos) réutilisés par le hero et par la visite des
 * outils. Les données sont fictives (Camille & Hugo, 120 invités) et identiques
 * partout pour que la page raconte un seul mariage.
 */

export const DEMO = { guests: 120, repliedStart: 94, seated: 82, arrived: 87, expected: 96 };

/**
 * Compteur de pas en boucle (0 → steps-1 → 0…). Reste à 0 quand l'utilisateur
 * demande moins d'animations ou quand `active` est faux.
 */
export function useLoopStep(steps: number, ms: number, active = true): number {
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (reduced || !active) return;
    const id = window.setInterval(() => setStep((s) => (s + 1) % steps), ms);
    return () => window.clearInterval(id);
  }, [steps, ms, active, reduced]);
  return step;
}

export function Panel({
  title,
  aside,
  className,
  children,
}: {
  title?: string;
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[color:var(--color-border)] bg-white p-4 text-[13px] text-[color:var(--color-ink-900)]',
        className,
      )}
    >
      {title ? (
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-sm font-semibold">{title}</p>
          {aside ? (
            <span className="text-xs text-[color:var(--color-ink-500)]">{aside}</span>
          ) : null}
        </div>
      ) : null}
      {children}
    </div>
  );
}

type Status = 'yes' | 'yesPlural' | 'no' | 'pending';

const STATUS_CLASS: Record<Status, string> = {
  yes: 'bg-[oklch(94%_0.04_145)] text-[oklch(36%_0.08_145)]',
  yesPlural: 'bg-[oklch(94%_0.04_145)] text-[oklch(36%_0.08_145)]',
  no: 'bg-[color:var(--color-ivory-100)] text-[color:var(--color-ink-500)]',
  pending: 'bg-[color:var(--color-champagne-200)] text-[color:var(--color-gold-700)]',
};

const GUESTS: ReadonlyArray<{
  initials: string;
  name: string;
  note?: 'plusOne' | 'veg';
  status: Status;
  /** Pas à partir duquel l'invité a répondu (sinon « sans réponse »). */
  from?: number;
}> = [
  { initials: 'AD', name: 'Aminata Diallo', note: 'plusOne', status: 'yes' },
  { initials: 'LT', name: 'Léa & Tom Girard', status: 'yesPlural' },
  { initials: 'AN', name: 'Awa Ndiaye', note: 'veg', status: 'yes', from: 1 },
  { initials: 'MK', name: 'Mamadou Keita', status: 'yes', from: 2 },
  { initials: 'SA', name: 'Sophie Arnaud', status: 'no' },
];

/** Nombre de réponses reçues au pas donné (94 → 96). */
export function repliedAt(step: number): number {
  return DEMO.repliedStart + GUESTS.filter((g) => g.from !== undefined && step >= g.from).length;
}

export function RepliesPanel({ step, className }: { step: number; className?: string }) {
  const t = useTranslations('Landing.product');
  return (
    <Panel title={t('replies.title')} aside={t('replies.live')} className={className}>
      <ul className="grid gap-2.5">
        {GUESTS.map((g) => {
          const status: Status = g.from !== undefined && step < g.from ? 'pending' : g.status;
          return (
            <li key={g.initials} className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[color:var(--color-blush-200)] text-[10px] font-semibold text-[color:var(--color-blush-700)]">
                  {g.initials}
                </span>
                <span className="truncate">
                  {g.name}
                  {g.note ? (
                    <span className="text-[color:var(--color-ink-500)]">
                      {' · '}
                      {t(`replies.${g.note}`)}
                    </span>
                  ) : null}
                </span>
              </span>
              <span
                className={cn(
                  'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors duration-500',
                  STATUS_CLASS[status],
                )}
              >
                {t(`replies.status.${status}`)}
              </span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

const TABLES: ReadonlyArray<{ cx: number; cy: number; seats: number }> = [
  { cx: 50, cy: 42, seats: 6 },
  { cx: 150, cy: 42, seats: 6 },
  { cx: 250, cy: 42, seats: 6 },
  { cx: 100, cy: 108, seats: 6 },
  { cx: 200, cy: 108, seats: 6 },
];

export function SeatingPanel({ step, className }: { step: number; className?: string }) {
  const t = useTranslations('Landing.product');
  // 20 sièges occupés au départ, 2 de plus à chaque pas.
  const filled = Math.min(30, 20 + step * 2);
  let seat = 0;
  return (
    <Panel
      title={t('seating.title')}
      aside={t('seating.placed', { placed: DEMO.seated + step * 2, total: DEMO.expected })}
      className={className}
    >
      <svg viewBox="0 0 300 140" className="w-full" aria-hidden>
        {TABLES.map((table, i) => (
          <g key={i}>
            <circle
              cx={table.cx}
              cy={table.cy}
              r={24}
              fill="none"
              stroke="oklch(84% 0.02 60)"
              strokeDasharray={i === TABLES.length - 1 ? '4 4' : undefined}
            />
            <text
              x={table.cx}
              y={table.cy + 5}
              textAnchor="middle"
              fontSize="14"
              fontStyle=""
              fontFamily="var(--font-display)"
              fill="oklch(28% 0.02 28)"
            >
              {i + 1}
            </text>
            {Array.from({ length: table.seats }, (_, s) => {
              const angle = (Math.PI * 2 * s) / table.seats - Math.PI / 2;
              const on = seat++ < filled;
              return (
                <circle
                  key={s}
                  cx={Math.round((table.cx + Math.cos(angle) * 30) * 10) / 10}
                  cy={Math.round((table.cy + Math.sin(angle) * 30) * 10) / 10}
                  r={4.5}
                  fill={on ? 'oklch(72% 0.09 20)' : 'oklch(93% 0.01 60)'}
                  style={{ transition: 'fill 500ms ease' }}
                />
              );
            })}
          </g>
        ))}
      </svg>
    </Panel>
  );
}

export function TasksPanel({ className }: { className?: string }) {
  const t = useTranslations('Landing.product');
  const rows = [
    { key: 'caterer', badge: 'due', tone: 'gold' },
    { key: 'florist', badge: 'late', tone: 'blush' },
    { key: 'dress', badge: 'done', tone: 'muted' },
  ] as const;
  return (
    <Panel title={t('planning.title')} className={className}>
      <ul className="grid gap-2.5">
        {rows.map((row) => (
          <li
            key={row.key}
            className={cn(
              'flex items-center justify-between gap-3',
              row.tone === 'muted' && 'text-[color:var(--color-ink-500)]',
            )}
          >
            <span className="flex items-center gap-2">
              <span
                aria-hidden
                className={cn(
                  'grid h-3.5 w-3.5 place-items-center rounded-[4px] border text-[9px] leading-none',
                  row.tone === 'muted'
                    ? 'border-[color:var(--color-sage-500)] bg-[color:var(--color-sage-500)] text-white'
                    : 'border-[color:var(--color-border-strong)]',
                )}
              >
                {row.tone === 'muted' ? '✓' : ''}
              </span>
              {t(`planning.${row.key}`)}
            </span>
            <span
              className={cn(
                'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                row.tone === 'gold' &&
                  'bg-[color:var(--color-champagne-200)] text-[color:var(--color-gold-700)]',
                row.tone === 'blush' &&
                  'bg-[color:var(--color-blush-200)] text-[color:var(--color-blush-700)]',
              )}
            >
              {t(`planning.${row.badge}`)}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function BudgetPanel({ className }: { className?: string }) {
  const t = useTranslations('Landing.product');
  const lines = [
    { key: 'caterer', amount: '9 600 €' },
    { key: 'venue', amount: '5 200 €' },
    { key: 'photographer', amount: '2 100 €' },
  ] as const;
  return (
    <Panel title={t('budget.title')} aside={t('budget.spent')} className={className}>
      <div className="h-2 overflow-hidden rounded-full bg-[color:var(--color-ivory-100)]">
        <div className="h-full w-[77%] rounded-full bg-[color:var(--color-blush-500)]" />
      </div>
      <ul className="mt-3 grid gap-1.5">
        {lines.map((line) => (
          <li key={line.key} className="flex justify-between">
            <span>{t(`budget.${line.key}`)}</span>
            <span className="tabular-nums">{line.amount}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-[color:var(--color-ink-500)]">{t('budget.left')}</p>
    </Panel>
  );
}

export function Stat({
  label,
  value,
  tone,
  className,
}: {
  label: string;
  value: number;
  tone?: 'gold' | 'blush';
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border bg-white px-4 py-3',
        className,
        tone === 'gold'
          ? 'border-[color:var(--color-gold-500)]'
          : 'border-[color:var(--color-border)]',
      )}
    >
      <p className="text-xs text-[color:var(--color-ink-500)]">{label}</p>
      <p
        className={cn(
          'font-display text-[2rem] leading-tight tabular-nums',
          tone === 'gold' && 'text-[color:var(--color-gold-700)]',
          tone === 'blush' && 'text-[color:var(--color-blush-700)]',
        )}
      >
        {value}
      </p>
    </div>
  );
}

export function WhatsAppCard({ className }: { className?: string }) {
  const t = useTranslations('Landing.product');
  return (
    <div
      className={cn(
        'rounded-2xl border border-[color:var(--color-border)] bg-white p-4 shadow-[var(--shadow-lifted)]',
        className,
      )}
    >
      <p className="font-mono text-[10px] tracking-[0.24em] text-[oklch(42%_0.1_150)] uppercase">
        {t('whatsapp.label')}
      </p>
      <p className="mt-2 text-sm leading-snug text-[color:var(--color-ink-900)]">
        {t('whatsapp.message')}
      </p>
      <p className="mt-2 text-xs text-[color:var(--color-ink-500)]">{t('whatsapp.sent')}</p>
    </div>
  );
}

export function DayOfCard({ step = 0, className }: { step?: number; className?: string }) {
  const t = useTranslations('Landing.product');
  return (
    <div
      className={cn(
        'rounded-2xl border border-[color:var(--color-border)] bg-white p-4 shadow-[var(--shadow-lifted)]',
        className,
      )}
    >
      <p className="font-mono text-[10px] tracking-[0.24em] text-[color:var(--color-gold-700)] uppercase">
        {t('dayOf.label')}
      </p>
      <p className="font-display mt-1 text-3xl text-[color:var(--color-ink-900)] tabular-nums">
        {DEMO.arrived + step}{' '}
        <span className="text-base text-[color:var(--color-ink-500)]">
          {t('dayOf.arrived', { total: DEMO.expected })}
        </span>
      </p>
    </div>
  );
}
