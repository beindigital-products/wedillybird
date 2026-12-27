'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { Lock, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/cn';
import { MAX_MOMENTS, sanitizeMoments, type Moment } from '@/lib/rsvp/moments';
import { utcMsToZonedLocal, zonedLocalToUtcMs } from '@/lib/events/zoned-time';
import { updateMomentsAction } from '@/app/[locale]/(app)/events/moments-actions';

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `m_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
}

interface Props {
  eventId: string;
  /** Fuseau du mariage : les heures saisies sont celles du lieu. */
  timezone: string;
  /** Date du mariage (ms UTC), pour pré-remplir un nouveau moment. */
  eventDate: number;
  initialMoments?: Moment[] | null;
  /** Fonction déverrouillée (Signature et plus) ? Sinon on montre l'upsell. */
  unlocked: boolean;
  upgradeHref: string;
  canEdit?: boolean;
}

/**
 * Éditeur des moments du mariage (cérémonie, cocktail, dîner, brunch…). Avec
 * deux moments ou plus, chaque invité répond pour chacun de ceux auxquels il est
 * convié. Persisté via `updateMomentsAction`.
 */
export function MomentsEditor({
  eventId,
  timezone,
  eventDate,
  initialMoments,
  unlocked,
  upgradeHref,
  canEdit = true,
}: Props) {
  const t = useTranslations('MomentsEditor');
  const [moments, setMoments] = useState<Moment[]>(initialMoments ?? []);
  const [status, setStatus] = useState<'idle' | 'saved' | 'error' | 'locked'>('idle');
  const [pending, startTransition] = useTransition();

  const patch = (id: string, p: Partial<Moment>) => {
    setStatus('idle');
    setMoments((ms) => ms.map((m) => (m.id === id ? { ...m, ...p } : m)));
  };
  const add = (label = '') => {
    if (moments.length >= MAX_MOMENTS) return;
    setStatus('idle');
    setMoments((ms) => [...ms, { id: newId(), label, startsAt: eventDate }]);
  };
  const remove = (id: string) => {
    setStatus('idle');
    setMoments((ms) => ms.filter((m) => m.id !== id));
  };

  function save() {
    setStatus('idle');
    startTransition(async () => {
      const res = await updateMomentsAction(eventId, sanitizeMoments(moments));
      if (res.ok) {
        setMoments(res.moments);
        setStatus('saved');
      } else setStatus(res.error === 'FEATURE_LOCKED' ? 'locked' : 'error');
    });
  }

  const frame =
    'flex flex-col gap-5 rounded-3xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-7 shadow-[var(--shadow-soft)] sm:p-9';
  const header = (
    <div className="flex flex-col gap-1.5">
      <h2
        className="font-display"
        style={{
          fontSize: 'clamp(1.25rem, 1.8vw, 1.5rem)',
          lineHeight: 1.2,
          letterSpacing: '-0.018em',
          color: 'var(--color-foreground)',
        }}
      >
        {t('title')}
      </h2>
      <p className="text-sm text-[color:var(--color-muted-foreground)]">{t('subtitle')}</p>
    </div>
  );

  if (!unlocked) {
    return (
      <section className={frame} data-testid="moments-editor-locked">
        {header}
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-[color:var(--color-border-strong)] bg-[color:var(--color-primary-soft)] px-6 py-10 text-center">
          <Lock className="h-5 w-5" strokeWidth={1.75} aria-hidden />
          <p className="max-w-sm text-sm leading-relaxed sm:text-base">{t('lockedBody')}</p>
          <Link
            href={upgradeHref as never}
            className={cn(buttonVariants({ variant: 'primary', size: 'lg' }))}
          >
            <Sparkles className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            {t('lockedCta')}
          </Link>
        </div>
      </section>
    );
  }

  if (!canEdit) {
    return (
      <section className={frame}>
        {header}
        <p className="text-sm text-[color:var(--color-muted-foreground)]">{t('readOnly')}</p>
        <ul className="flex flex-col gap-2">
          {(initialMoments ?? []).map((m) => (
            <li
              key={m.id}
              className="rounded-xl border border-[color:var(--color-border)] px-4 py-2.5 text-sm"
            >
              {m.label}
            </li>
          ))}
        </ul>
      </section>
    );
  }

  const suggestions = [t('sugCeremony'), t('sugCocktail'), t('sugDinner'), t('sugBrunch')];
  const single = moments.length === 1;

  return (
    <section className={frame} data-testid="moments-editor">
      {header}

      {moments.length === 0 ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-[color:var(--color-border)] px-5 py-6">
          <p className="text-sm text-[color:var(--color-muted-foreground)]">{t('empty')}</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <Button key={s} type="button" variant="outline" size="sm" onClick={() => add(s)}>
                <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
                {s}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {moments.map((m, i) => (
            <li
              key={m.id}
              className="flex flex-col gap-4 rounded-2xl border border-[color:var(--color-border)] p-4"
              data-testid="moment-card"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor={`moment-label-${m.id}`}>{t('labelField')}</Label>
                  <Input
                    id={`moment-label-${m.id}`}
                    value={m.label}
                    maxLength={60}
                    placeholder={suggestions[i % suggestions.length]}
                    onChange={(e) => patch(m.id, { label: e.target.value })}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor={`moment-time-${m.id}`}>{t('timeField')}</Label>
                  <Input
                    id={`moment-time-${m.id}`}
                    type="datetime-local"
                    value={m.startsAt ? utcMsToZonedLocal(m.startsAt, timezone) : ''}
                    onChange={(e) => {
                      const ms = e.target.value
                        ? zonedLocalToUtcMs(e.target.value, timezone)
                        : null;
                      patch(m.id, { startsAt: ms ?? undefined });
                    }}
                  />
                </div>
                <div className="flex flex-col gap-2 sm:col-span-2">
                  <Label htmlFor={`moment-place-${m.id}`}>{t('placeField')}</Label>
                  <Input
                    id={`moment-place-${m.id}`}
                    value={m.place ?? ''}
                    maxLength={120}
                    placeholder={t('placePlaceholder')}
                    onChange={(e) => patch(m.id, { place: e.target.value || undefined })}
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={m.seated === true}
                    onChange={(e) => patch(m.id, { seated: e.target.checked || undefined })}
                    className="accent-[color:var(--color-ink-900)]"
                  />
                  {t('seatedField')}
                </label>
                <Button type="button" variant="ghost" size="sm" onClick={() => remove(m.id)}>
                  <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                  {t('remove')}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {single ? (
        <p className="text-sm text-[color:var(--color-muted-foreground)]" role="note">
          {t('needTwo')}
        </p>
      ) : null}

      {moments.length > 0 ? (
        <div>
          <Button
            type="button"
            variant="outline"
            onClick={() => add()}
            disabled={moments.length >= MAX_MOMENTS}
          >
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
            {moments.length >= MAX_MOMENTS ? t('maxReached', { max: MAX_MOMENTS }) : t('add')}
          </Button>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 border-t border-[color:var(--color-border)] pt-6 sm:flex-row sm:items-center sm:justify-end">
        {status === 'saved' ? (
          <p className="text-sm text-[color:var(--color-success)] sm:mr-auto" role="status">
            {t('saved')}
          </p>
        ) : null}
        {status === 'error' || status === 'locked' ? (
          <p
            className="text-sm text-[color:var(--color-danger-text,var(--color-danger))] sm:mr-auto"
            role="alert"
          >
            {status === 'locked' ? t('lockedBody') : t('errorSave')}
          </p>
        ) : null}
        <Button type="button" variant="primary" size="lg" onClick={save} disabled={pending}>
          <Save className="h-4 w-4" strokeWidth={2} aria-hidden />
          {t('save')}
        </Button>
      </div>
    </section>
  );
}
