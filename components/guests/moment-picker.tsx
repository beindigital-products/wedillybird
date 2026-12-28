'use client';

import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';

interface Props {
  moments: Array<{ id: string; label: string }>;
  /** Ids cochés. */
  value: string[];
  onChange: (next: string[]) => void;
  idPrefix: string;
  className?: string;
}

/** Cases « conviés à… » : un invité peut n'être convié qu'à certains moments. */
export function MomentPicker({ moments, value, onChange, idPrefix, className }: Props) {
  const t = useTranslations('Guests');
  const checked = new Set(value);
  return (
    <fieldset className={cn('flex flex-col gap-2', className)} data-testid="moment-picker">
      <legend className="text-sm font-medium text-[color:var(--color-ink-900)]">
        {t('momentsInvitedTo')}
      </legend>
      <div className="flex flex-wrap gap-2">
        {moments.map((m) => {
          const on = checked.has(m.id);
          return (
            <label
              key={m.id}
              htmlFor={`${idPrefix}-${m.id}`}
              className={cn(
                'inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors focus-within:ring-2',
                on
                  ? 'border-[color:var(--color-ink-900)] bg-[color:var(--color-ivory-100)] text-[color:var(--color-ink-900)]'
                  : 'border-[color:var(--color-border)] text-[color:var(--color-ink-500)]',
              )}
            >
              <input
                id={`${idPrefix}-${m.id}`}
                type="checkbox"
                className="accent-[color:var(--color-ink-900)]"
                checked={on}
                onChange={() => onChange(on ? value.filter((x) => x !== m.id) : [...value, m.id])}
                data-testid={`moment-pick-${m.id}`}
              />
              {m.label}
            </label>
          );
        })}
      </div>
      {value.length === 0 ? (
        <p
          role="alert"
          className="text-xs text-[color:var(--color-danger-text,var(--color-danger))]"
        >
          {t('momentsPickOne')}
        </p>
      ) : null}
    </fieldset>
  );
}
