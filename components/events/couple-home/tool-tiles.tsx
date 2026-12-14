import type { LucideIcon } from 'lucide-react';
import { ArrowUpRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';

export interface ToolTile {
  key: string;
  href: string;
  Icon: LucideIcon;
  title: string;
  line: string;
  /** Chiffre mis en avant dans le coin (ex. nombre d'invités). */
  figure?: string;
}

/**
 * Grille « Vos outils » : chaque outil du mariage est une tuile cliquable
 * entière (pas de rangée de boutons), avec une ligne d'état vivante. Survol :
 * la tuile se soulève d'un cran et la flèche glisse. Rien de plus.
 */
export function ToolTiles({ title, tiles }: { title: string; tiles: ToolTile[] }) {
  return (
    <section aria-labelledby="tools-title" className="flex flex-col gap-5">
      <h2
        id="tools-title"
        className="font-display text-[color:var(--color-ink-900)]"
        style={{ fontSize: 'clamp(1.35rem, 2vw, 1.65rem)', lineHeight: 1.15 }}
      >
        {title}
      </h2>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {tiles.map(({ key, href, Icon, title: tileTitle, line, figure }) => (
          <li key={key}>
            <Link
              href={href as never}
              className="focus-ring group relative flex h-full flex-col gap-4 rounded-2xl border border-[color:var(--color-border)] bg-white p-4 shadow-[var(--shadow-soft)] transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[color:var(--color-blush-300)] hover:shadow-[var(--shadow-medium)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:gap-5 sm:p-5"
            >
              <span className="flex items-start justify-between gap-3">
                <span
                  aria-hidden
                  className="flex h-11 w-11 items-center justify-center rounded-xl bg-[color:var(--color-blush-50)] text-[color:var(--color-primary)] transition-colors group-hover:bg-[color:var(--color-primary)] group-hover:text-[color:var(--color-primary-foreground)]"
                >
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </span>
                {figure ? (
                  <span className="font-display text-2xl leading-none text-[color:var(--color-ink-900)] tabular-nums">
                    {figure}
                  </span>
                ) : (
                  <ArrowUpRight
                    className="h-4 w-4 text-[color:var(--color-ink-300)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[color:var(--color-primary)]"
                    strokeWidth={2}
                    aria-hidden
                  />
                )}
              </span>
              <span className="flex flex-col gap-1">
                <span className="text-sm font-medium text-[color:var(--color-ink-900)] sm:text-base">
                  {tileTitle}
                </span>
                <span className="text-xs leading-snug text-[color:var(--color-ink-500)] sm:text-sm">
                  {line}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
