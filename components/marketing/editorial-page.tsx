import type { ReactNode } from 'react';

/**
 * EditorialPage — wrapper des pages publiques éditoriales (CGU, Privacy,
 * Cookies, Mentions). Apparition en fondu CSS (courte, désactivée par
 * `prefers-reduced-motion`) : composant serveur, aucun JS de Motion (PERF-007).
 */
interface Props {
  eyebrow?: string;
  title: string;
  lastUpdated?: string;
  children: ReactNode;
}

export function EditorialPage({ eyebrow, title, lastUpdated, children }: Props) {
  return (
    <article className="paper-grain mx-auto flex w-full max-w-3xl flex-col gap-12">
      <header className="animate-fade-in flex flex-col gap-5">
        {eyebrow && (
          <span className="font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-gold-700)] uppercase">
            {eyebrow}
          </span>
        )}
        <h1
          className="font-display text-balance italic"
          style={{
            fontSize: 'clamp(2rem, 4vw, 3.25rem)',
            lineHeight: 1.05,
            letterSpacing: '-0.022em',
            color: 'var(--color-ink-900)',
          }}
        >
          {title}
        </h1>
        {lastUpdated && (
          <p className="font-mono text-[10px] tracking-[0.24em] text-[color:var(--color-ink-500)] uppercase">
            {lastUpdated}
          </p>
        )}
        {/* Filet ornemental gold */}
        <span
          aria-hidden
          className="mt-2 inline-block h-px w-16"
          style={{ background: 'oklch(78% 0.075 78)' }}
        />
      </header>

      <div className="animate-fade-in flex flex-col gap-10">{children}</div>
    </article>
  );
}

/**
 * EditorialSection — section avec h2 éditorial + body. Pour CGU, Privacy,
 * Cookies. Sépare visuellement les articles.
 */
export function EditorialSection({ title, body }: { title: string; body: string }) {
  return (
    <section className="flex flex-col gap-3">
      <h2
        className="font-display italic"
        style={{
          fontSize: 'clamp(1.25rem, 1.8vw, 1.625rem)',
          lineHeight: 1.2,
          letterSpacing: '-0.018em',
          color: 'var(--color-ink-900)',
        }}
      >
        {title}
      </h2>
      <p className="text-base leading-relaxed whitespace-pre-line text-[color:var(--color-ink-700)]">
        {body}
      </p>
    </section>
  );
}
