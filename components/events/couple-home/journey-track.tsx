import { Check, ArrowRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import type { Journey, JourneyStepId } from '@/lib/couple/journey';

export interface JourneyCopy {
  title: string;
  progress: string;
  labels: Record<JourneyStepId, string>;
  next: { eyebrow: string; title: string; body: string; cta: string; href: string };
}

/**
 * Frise du parcours couple : 5 étapes numérotées reliées par un fil qui se
 * remplit, puis UNE carte « prochaine étape » avec un seul bouton. C'est le
 * cœur du tableau de bord : le couple sait toujours quoi faire maintenant.
 *
 * Server component, aucune animation JS : le fil se remplit en CSS
 * (`wbb-journey-fill`), neutralisé par `prefers-reduced-motion`.
 */
export function JourneyTrack({ journey, copy }: { journey: Journey; copy: JourneyCopy }) {
  const ratio = journey.total === 0 ? 0 : journey.doneCount / journey.total;
  // Le fil va jusqu'à l'étape en cours (ou jusqu'au bout quand tout est fait).
  const currentIndex = journey.steps.findIndex((s) => s.state === 'current');
  const fill =
    journey.total <= 1
      ? 1
      : (currentIndex === -1 ? journey.total - 1 : currentIndex) / (journey.total - 1);

  return (
    <section
      aria-labelledby="journey-title"
      className="flex flex-col gap-7 rounded-3xl border border-[color:var(--color-border)] bg-white p-6 shadow-[var(--shadow-soft)] sm:p-8"
      data-testid="couple-journey"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2
          id="journey-title"
          className="font-display text-[color:var(--color-ink-900)]"
          style={{ fontSize: 'clamp(1.35rem, 2vw, 1.65rem)', lineHeight: 1.15 }}
        >
          {copy.title}
        </h2>
        <span className="text-sm text-[color:var(--color-ink-500)] tabular-nums">
          {copy.progress}
        </span>
      </div>

      {/* Frise : cercles numérotés + fil de progression derrière. */}
      <ol className="relative grid grid-cols-5 gap-1">
        <span
          aria-hidden
          className="absolute top-[1.125rem] right-[10%] left-[10%] h-px bg-[color:var(--color-border-strong)]"
        />
        <span
          aria-hidden
          className="wbb-journey-fill absolute top-[1.125rem] left-[10%] h-[2px] -translate-y-[0.5px] rounded-full bg-[color:var(--color-primary)]"
          style={{ width: `${fill * 80}%` }}
        />
        {journey.steps.map((step, i) => (
          <li
            key={step.id}
            className="relative flex flex-col items-center gap-2.5 text-center"
            aria-current={step.state === 'current' ? 'step' : undefined}
          >
            <span
              className={cn(
                'relative z-[1] flex h-9 w-9 items-center justify-center rounded-full text-sm font-medium tabular-nums transition-colors',
                step.state === 'done' &&
                  'bg-[color:var(--color-primary)] text-[color:var(--color-primary-foreground)]',
                step.state === 'current' &&
                  'wbb-journey-current border-2 border-[color:var(--color-primary)] bg-white text-[color:var(--color-primary)]',
                step.state === 'todo' &&
                  'border border-[color:var(--color-border-strong)] bg-white text-[color:var(--color-ink-500)]',
              )}
            >
              {step.state === 'done' ? (
                <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden />
              ) : (
                i + 1
              )}
            </span>
            <span
              className={cn(
                'text-xs leading-tight sm:text-sm',
                step.state === 'todo'
                  ? 'text-[color:var(--color-ink-500)]'
                  : 'font-medium text-[color:var(--color-ink-900)]',
              )}
            >
              {copy.labels[step.id]}
            </span>
          </li>
        ))}
      </ol>
      <span className="sr-only">{`${Math.round(ratio * 100)} %`}</span>

      {/* Prochaine étape : une phrase, un bouton. */}
      <div className="flex flex-col gap-4 rounded-2xl bg-[color:var(--color-ivory-100)] p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:p-6">
        <div className="flex flex-col gap-1.5">
          <span className="font-mono text-[10px] tracking-[0.28em] text-[color:var(--color-primary)] uppercase">
            {copy.next.eyebrow}
          </span>
          <p
            className="font-display text-[color:var(--color-ink-900)]"
            style={{ fontSize: 'clamp(1.2rem, 1.8vw, 1.45rem)', lineHeight: 1.2 }}
          >
            {copy.next.title}
          </p>
          <p className="max-w-xl text-sm leading-relaxed text-[color:var(--color-ink-500)]">
            {copy.next.body}
          </p>
        </div>
        <Link
          href={copy.next.href as never}
          className="focus-ring group inline-flex h-11 flex-shrink-0 items-center justify-center gap-2 rounded-full bg-[color:var(--color-primary)] px-6 text-sm font-medium text-[color:var(--color-primary-foreground)] transition-colors hover:bg-[color:var(--color-blush-800)]"
        >
          {copy.next.cta}
          <ArrowRight
            className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
            strokeWidth={2}
            aria-hidden
          />
        </Link>
      </div>
    </section>
  );
}
