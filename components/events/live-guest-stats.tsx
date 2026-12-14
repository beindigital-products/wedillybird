'use client';

import { useQuery } from 'convex/react';
import { useTranslations } from 'next-intl';
import { clientApi } from '@/lib/convex/client-api';

interface Props {
  eventId: string;
  initialCounts: {
    total: number;
    attending: number;
    declined: number;
    pending: number;
    maybe: number;
  };
  maxGuests: number;
}

const TONES = {
  attending: 'var(--color-sage-500)',
  maybe: 'var(--color-gold-500)',
  declined: 'var(--color-blush-400)',
  pending: 'var(--color-ivory-200)',
} as const;

type Segment = keyof typeof TONES;
const ORDER: readonly Segment[] = ['attending', 'maybe', 'declined', 'pending'];

/**
 * Réponses en temps réel : un anneau (confirmés / peut-être / déclinés / en
 * attente) avec le nombre de confirmés au centre, et la légende chiffrée à
 * côté. Se met à jour seul (`useQuery`) quand un invité répond.
 */
export function LiveGuestStats({ eventId, initialCounts, maxGuests }: Props) {
  const t = useTranslations('EventStats');
  const live = useQuery(clientApi.countGuestsByEvent, { eventId });
  const counts = live ?? initialCounts;

  const total = Math.max(0, counts.attending + counts.maybe + counts.declined + counts.pending);
  const R = 52;
  const C = 2 * Math.PI * R;
  const arcs = ORDER.map((key, i) => {
    const before = ORDER.slice(0, i).reduce((sum, k) => sum + counts[k], 0);
    const len = total === 0 ? 0 : (counts[key] / total) * C;
    const offset = total === 0 ? 0 : (before / total) * C;
    return { key, len, offset };
  });

  return (
    <section
      className="flex flex-col gap-6 rounded-3xl border border-[color:var(--color-border)] bg-white p-6 shadow-[var(--shadow-soft)] sm:p-8"
      data-testid="live-guest-stats"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2
          className="font-display text-[color:var(--color-ink-900)]"
          style={{ fontSize: 'clamp(1.35rem, 2vw, 1.65rem)', lineHeight: 1.15 }}
        >
          {t('liveTitle')}
        </h2>
        <span className="text-sm text-[color:var(--color-ink-500)] tabular-nums">
          {t('capacity', { total: counts.total, max: maxGuests })}
        </span>
      </div>

      <div className="flex flex-col items-center gap-6 sm:flex-row sm:gap-10">
        <div className="relative h-40 w-40 flex-shrink-0">
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
            <circle cx="60" cy="60" r={R} fill="none" stroke={TONES.pending} strokeWidth="10" />
            {arcs.map((a) =>
              a.len > 0 && a.key !== 'pending' ? (
                <circle
                  key={a.key}
                  cx="60"
                  cy="60"
                  r={R}
                  fill="none"
                  stroke={TONES[a.key]}
                  strokeWidth="10"
                  strokeDasharray={`${a.len} ${C - a.len}`}
                  strokeDashoffset={-a.offset}
                  className="transition-[stroke-dasharray,stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
                />
              ) : null,
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-4xl leading-none text-[color:var(--color-ink-900)] tabular-nums">
              {counts.attending}
            </span>
            <span className="mt-1 text-xs text-[color:var(--color-ink-500)]">
              {t('attendingShort', { count: counts.attending })}
            </span>
          </div>
        </div>

        <dl className="grid w-full grid-cols-2 gap-x-6 gap-y-4">
          {ORDER.map((key) => (
            <div key={key} className="flex items-start gap-3">
              <span
                aria-hidden
                className="mt-1.5 h-2.5 w-2.5 flex-shrink-0 rounded-full"
                style={{
                  background: TONES[key],
                  boxShadow:
                    key === 'pending' ? 'inset 0 0 0 1px var(--color-border-strong)' : undefined,
                }}
              />
              <div className="flex flex-col">
                <dt className="text-sm text-[color:var(--color-ink-500)]">{t(key)}</dt>
                <dd className="font-display text-2xl leading-tight text-[color:var(--color-ink-900)] tabular-nums">
                  {counts[key]}
                </dd>
              </div>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
