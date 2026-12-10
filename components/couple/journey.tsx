import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * Accueil de l'espace couple — « Votre prochaine étape ».
 *
 * Le tableau de bord précédent empilait six cartes de même poids : le couple
 * devait deviner par où commencer. Ici, un seul bloc dit où il en est (le fil
 * du parcours, cinq jalons) et quoi faire maintenant (un titre, une phrase, un
 * bouton). Tout le reste de la page passe au second plan.
 *
 * Composant de présentation pur : l'étape courante est calculée par la page à
 * partir de l'état réel du mariage (`lib/couple/journey.ts`).
 */
interface JourneyStep {
  key: string;
  label: string;
}

export function CoupleJourney({
  eyebrow,
  title,
  body,
  steps,
  currentIndex,
  actions,
  aside,
}: {
  eyebrow: string;
  title: string;
  body: string;
  steps: JourneyStep[];
  /** Index du jalon en cours ; `steps.length` quand tout est fait. */
  currentIndex: number;
  actions: ReactNode;
  /** Visuel à droite (compte à rebours, aperçu…). */
  aside?: ReactNode;
}) {
  return (
    <section
      data-testid="couple-next-step"
      className="relative isolate overflow-hidden rounded-[2rem] border border-[color:var(--color-blush-200)] bg-white shadow-[var(--shadow-blush)]"
    >
      <div
        aria-hidden
        className="absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(60% 90% at 100% 0%, oklch(95% 0.035 22 / 90%) 0%, transparent 70%), radial-gradient(40% 70% at 0% 100%, oklch(96% 0.03 85 / 80%) 0%, transparent 70%)',
        }}
      />

      <div className="grid gap-8 p-7 sm:p-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="flex flex-col">
          <span className="font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-blush-700)] uppercase">
            {eyebrow}
          </span>
          <h2
            className="font-display mt-3 text-balance text-[color:var(--color-ink-900)] italic"
            style={{
              fontSize: 'clamp(1.9rem, 3.6vw, 2.9rem)',
              lineHeight: 1.02,
              letterSpacing: '-0.028em',
            }}
          >
            {title}
          </h2>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-pretty text-[color:var(--color-ink-700)]">
            {body}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            {actions}
          </div>
        </div>
        {aside ? <div className="hidden lg:block">{aside}</div> : null}
      </div>

      {/* Le fil du parcours */}
      <ol className="grid grid-cols-5 border-t border-[color:var(--color-blush-100)] bg-white/60 backdrop-blur">
        {steps.map((step, i) => {
          const done = i < currentIndex;
          const current = i === currentIndex;
          return (
            <li
              key={step.key}
              aria-current={current ? 'step' : undefined}
              className={cn(
                'relative flex flex-col items-center gap-2 px-1 py-4 text-center sm:flex-row sm:justify-center sm:gap-2.5 sm:px-3',
                i > 0 && 'border-s border-[color:var(--color-blush-100)]',
              )}
            >
              <span
                className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[10px]',
                  done && 'bg-[color:var(--color-sage-500)] text-white',
                  current && 'bg-[color:var(--color-blush-700)] text-[color:var(--color-ivory-50)]',
                  !done &&
                    !current &&
                    'border border-[color:var(--color-border-strong)] text-[color:var(--color-ink-500)]',
                )}
              >
                {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden /> : i + 1}
              </span>
              <span
                className={cn(
                  'text-[11px] leading-tight sm:text-[13px]',
                  current
                    ? 'font-medium text-[color:var(--color-ink-900)]'
                    : 'text-[color:var(--color-ink-500)]',
                )}
              >
                {step.label}
              </span>
              {current ? (
                <span
                  aria-hidden
                  className="absolute inset-x-0 top-0 h-0.5 bg-[color:var(--color-blush-700)]"
                />
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
