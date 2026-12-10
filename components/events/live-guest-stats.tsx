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

export function LiveGuestStats({ eventId, initialCounts, maxGuests }: Props) {
  const t = useTranslations('EventStats');
  const live = useQuery(clientApi.countGuestsByEvent, { eventId });
  const counts = live ?? initialCounts;

  const answered = counts.attending + counts.declined + counts.maybe;
  const rate = counts.total > 0 ? Math.round((answered / counts.total) * 100) : 0;
  const segments = [
    { key: 'attending', value: counts.attending, color: 'var(--color-sage-500)' },
    { key: 'maybe', value: counts.maybe, color: 'var(--color-champagne-500)' },
    { key: 'pending', value: counts.pending, color: 'var(--color-ivory-200)' },
    { key: 'declined', value: counts.declined, color: 'var(--color-blush-400)' },
  ] as const;

  return (
    <section
      className="flex flex-col gap-6 rounded-3xl border border-[color:var(--color-border)] bg-white p-6 shadow-[var(--shadow-soft)] sm:p-7"
      data-testid="live-guest-stats"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[color:var(--color-sage-500)] opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[color:var(--color-sage-500)]" />
            </span>
            {t('liveEyebrow')}
          </span>
          <h2 className="font-display text-2xl text-[color:var(--color-ink-900)] italic">
            {t('liveTitle')}
          </h2>
        </div>
        <span className="rounded-full bg-[color:var(--color-ivory-100)] px-3 py-1.5 font-mono text-[11px] text-[color:var(--color-ink-700)] tabular-nums">
          {counts.total} / {maxGuests}
        </span>
      </div>

      <div className="flex items-end gap-4">
        <span
          className="font-display text-[color:var(--color-ink-900)] italic tabular-nums"
          style={{ fontSize: 'clamp(3.25rem, 7vw, 4.5rem)', lineHeight: 0.85 }}
        >
          {counts.attending}
        </span>
        <span className="pb-1 text-sm leading-snug text-[color:var(--color-ink-500)]">
          {t('attendingOf', { total: counts.total })}
          <br />
          {t('responseRate', { rate })}
        </span>
      </div>

      <div
        className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-[color:var(--color-ivory-100)]"
        aria-hidden
      >
        {counts.total > 0
          ? segments.map((seg) =>
              seg.value > 0 ? (
                <span
                  key={seg.key}
                  className="h-full transition-[flex-grow] duration-500"
                  style={{ flexGrow: seg.value, background: seg.color }}
                />
              ) : null,
            )
          : null}
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
        <Stat label={t('attending')} value={counts.attending} color="var(--color-sage-500)" />
        <Stat label={t('pending')} value={counts.pending} color="var(--color-ink-300)" />
        <Stat label={t('maybe')} value={counts.maybe} color="var(--color-champagne-500)" />
        <Stat label={t('declined')} value={counts.declined} color="var(--color-blush-400)" />
      </dl>
    </section>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="inline-flex items-center gap-2 text-xs text-[color:var(--color-ink-500)]">
        <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: color }} />
        {label}
      </dt>
      <dd className="font-display text-2xl text-[color:var(--color-ink-900)] italic tabular-nums">
        {value}
      </dd>
    </div>
  );
}
