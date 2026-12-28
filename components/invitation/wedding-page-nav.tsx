'use client';

import { useEffect, useState } from 'react';

interface Anchor {
  id: string;
  label: string;
}

/**
 * Barre de navigation collée en haut de la page de mariage : un chip par
 * rubrique présente (programme, photos, infos pratiques, réponse, table, livre
 * d'or). Les rubriques se déclarent dans le DOM avec `id` + `data-wp-nav`
 * (libellé déjà traduit) : la barre reflète donc exactement ce que le couple a
 * rempli, sans liste en double. Masquée s'il y a moins de trois entrées.
 */
export function WeddingPageNav({ ariaLabel }: { ariaLabel: string }) {
  const [anchors, setAnchors] = useState<Anchor[]>([]);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-wp-nav]')).filter(
      (el) => el.id && el.dataset.wpNav,
    );
    // Lecture du DOM après le premier rendu (les rubriques sont rendues côté serveur).
    const raf = requestAnimationFrame(() =>
      setAnchors(els.map((el) => ({ id: el.id, label: el.dataset.wpNav! }))),
    );
    if (els.length === 0 || typeof IntersectionObserver === 'undefined') {
      return () => cancelAnimationFrame(raf);
    }
    // Rubrique active : celle qui traverse la bande haute de l'écran.
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: '-15% 0px -70% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  if (anchors.length < 3) return null;

  function go(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  return (
    <nav
      aria-label={ariaLabel}
      data-testid="wedding-page-nav"
      className="sticky top-3 z-30 -mx-2 [scrollbar-width:none] overflow-x-auto rounded-full border border-[color:var(--color-border)] bg-white/90 px-2 py-1.5 shadow-[var(--shadow-soft)] backdrop-blur"
    >
      <ul className="flex w-max min-w-full items-center justify-center gap-1">
        {anchors.map((a) => (
          <li key={a.id}>
            <a
              href={`#${a.id}`}
              onClick={(e) => {
                e.preventDefault();
                go(a.id);
              }}
              aria-current={active === a.id ? 'true' : undefined}
              className={
                'focus-ring block rounded-full px-3.5 py-1.5 text-xs whitespace-nowrap transition-colors ' +
                (active === a.id
                  ? 'bg-[color:var(--invitation-accent)] text-white'
                  : 'text-[color:var(--color-ink-500)] hover:text-[color:var(--color-ink-900)]')
              }
            >
              {a.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
