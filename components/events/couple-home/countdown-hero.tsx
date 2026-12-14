import { MapPin } from 'lucide-react';

/**
 * En-tête du tableau de bord couple : une phrase d'accueil qui résume la
 * situation (« Bonjour Aïcha. Votre mariage est dans 60 jours. »), et à droite
 * le compte à rebours en grands chiffres, avec date et lieu.
 */
export function CountdownHero({
  greeting,
  summary,
  countdownLabel,
  countdownValue,
  dateLine,
  venueLine,
}: {
  greeting: string;
  summary: string;
  countdownLabel: string;
  countdownValue: string;
  dateLine: string;
  venueLine: string;
}) {
  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_auto] lg:items-stretch">
      <div className="flex flex-col justify-center gap-2 py-2">
        <p
          className="font-display text-balance text-[color:var(--color-ink-900)]"
          style={{ fontSize: 'clamp(1.6rem, 3vw, 2.25rem)', lineHeight: 1.12 }}
        >
          {greeting}
        </p>
        <p className="max-w-2xl text-base leading-relaxed text-pretty text-[color:var(--color-ink-500)] sm:text-lg">
          {summary}
        </p>
      </div>
      <div
        className="relative flex min-w-[15rem] flex-col justify-between gap-4 overflow-hidden rounded-3xl p-6 text-[color:var(--color-ivory-50)]"
        style={{
          background:
            'radial-gradient(120% 90% at 100% 0%, oklch(62% 0.095 20 / 0.55), transparent 60%), var(--color-blush-900)',
        }}
        data-testid="couple-countdown"
      >
        <span className="font-mono text-[10px] tracking-[0.3em] text-[color:var(--color-blush-200)] uppercase">
          {countdownLabel}
        </span>
        <span
          className="font-display leading-none tabular-nums"
          style={{ fontSize: 'clamp(3rem, 6vw, 4.25rem)' }}
        >
          {countdownValue}
        </span>
        <span className="flex flex-col gap-1 text-sm text-[color:var(--color-blush-100)]">
          <span>{dateLine}</span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={1.75} aria-hidden />
            {venueLine}
          </span>
        </span>
      </div>
    </section>
  );
}
