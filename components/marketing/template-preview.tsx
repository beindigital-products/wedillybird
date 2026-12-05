import type { CSSProperties } from 'react';

/**
 * Aperçu CSS d'une invitation pour la galerie de modèles (VIS-009).
 *
 * Remplace les aplats de couleur : chaque carte montre une vraie mise en page
 * d'invitation (prénoms en Bodoni italique, date, lieu, ornement, sceau) dans
 * l'ambiance du modèle. Rendu pur CSS, aucune image : léger, net à toutes les
 * tailles, et fidèle aux thèmes d'invitation existants.
 */
export type TemplateTheme = {
  /** Fond de la carte. */
  background: string;
  /** Couleur du texte principal (prénoms). */
  ink: string;
  /** Couleur d'accent (filets, sceau, ornement). */
  accent: string;
  /** Couleur du texte secondaire (date, lieu). */
  soft: string;
  /** Couleur de la lettre du sceau. */
  sealInk: string;
  /** Cadre : simple filet, double filet ou aucun. */
  frame: 'single' | 'double' | 'none';
  /** Motif décoratif de fond. */
  pattern: 'none' | 'dots' | 'diamonds' | 'rays';
};

export const TEMPLATE_THEMES: Record<string, TemplateTheme> = {
  tpl1: {
    background: 'oklch(98.5% 0.006 85)',
    ink: 'oklch(22% 0.02 28)',
    accent: 'oklch(80% 0.02 60)',
    soft: 'oklch(42% 0.02 28)',
    sealInk: 'oklch(98% 0.01 85)',
    frame: 'single',
    pattern: 'none',
  },
  tpl2: {
    background: 'linear-gradient(160deg, oklch(97.5% 0.02 22), oklch(94% 0.04 140))',
    ink: 'oklch(32% 0.05 22)',
    accent: 'oklch(62% 0.1 20)',
    soft: 'oklch(42% 0.04 22)',
    sealInk: 'oklch(99% 0.01 22)',
    frame: 'single',
    pattern: 'dots',
  },
  tpl3: {
    background: 'linear-gradient(160deg, oklch(26% 0.05 28), oklch(20% 0.04 18))',
    ink: 'oklch(92% 0.05 85)',
    accent: 'oklch(78% 0.1 82)',
    soft: 'oklch(80% 0.04 80)',
    sealInk: 'oklch(22% 0.04 28)',
    frame: 'double',
    pattern: 'diamonds',
  },
  tpl4: {
    background: 'oklch(97% 0.015 85)',
    ink: 'oklch(28% 0.03 28)',
    accent: 'oklch(68% 0.08 80)',
    soft: 'oklch(42% 0.03 40)',
    sealInk: 'oklch(99% 0.01 85)',
    frame: 'double',
    pattern: 'none',
  },
  tpl5: {
    background:
      'linear-gradient(170deg, oklch(93% 0.06 70), oklch(86% 0.09 40) 55%, oklch(78% 0.11 20))',
    ink: 'oklch(28% 0.06 28)',
    accent: 'oklch(98% 0.02 85)',
    soft: 'oklch(34% 0.06 28)',
    sealInk: 'oklch(40% 0.1 25)',
    frame: 'none',
    pattern: 'rays',
  },
  tpl6: {
    background: 'oklch(16% 0.01 28)',
    ink: 'oklch(95% 0.02 85)',
    accent: 'oklch(78% 0.11 82)',
    soft: 'oklch(78% 0.04 80)',
    sealInk: 'oklch(18% 0.02 28)',
    frame: 'single',
    pattern: 'none',
  },
};

const PATTERNS: Record<TemplateTheme['pattern'], string | undefined> = {
  none: undefined,
  dots: 'radial-gradient(oklch(62% 0.1 20 / 14%) 1.5px, transparent 1.5px)',
  diamonds:
    'linear-gradient(45deg, oklch(78% 0.1 82 / 10%) 25%, transparent 25%, transparent 75%, oklch(78% 0.1 82 / 10%) 75%)',
  rays: 'repeating-conic-gradient(from 0deg at 50% 100%, oklch(100% 0 0 / 14%) 0deg 6deg, transparent 6deg 14deg)',
};

export function TemplatePreview({
  themeKey,
  names,
  date,
  venue,
  label,
}: {
  themeKey: string;
  names: string;
  date: string;
  venue: string;
  /** Texte alternatif (nom du modèle). */
  label: string;
}) {
  const theme = TEMPLATE_THEMES[themeKey] ?? TEMPLATE_THEMES.tpl1!;
  const pattern = PATTERNS[theme.pattern];
  const frame: CSSProperties =
    theme.frame === 'none'
      ? {}
      : {
          border: `1px solid ${theme.accent}`,
          outline: theme.frame === 'double' ? `1px solid ${theme.accent}` : undefined,
          outlineOffset: theme.frame === 'double' ? '-9px' : undefined,
        };

  return (
    <div
      role="img"
      aria-label={label}
      className="relative mx-auto flex aspect-[5/7] w-full max-w-[15rem] flex-col items-center justify-center gap-3 overflow-hidden rounded-md p-6 text-center shadow-[var(--shadow-medium)]"
      style={{
        background: theme.background,
        color: theme.ink,
        ...frame,
      }}
    >
      {pattern ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: pattern,
            backgroundSize: theme.pattern === 'dots' ? '14px 14px' : '18px 18px',
          }}
        />
      ) : null}
      <span
        aria-hidden
        className="relative font-mono text-[8px] tracking-[0.3em] uppercase"
        style={{ color: theme.soft }}
      >
        {date}
      </span>
      <span aria-hidden className="relative block h-px w-10" style={{ background: theme.accent }} />
      <span
        aria-hidden
        className="font-display relative text-[1.65rem] leading-[1.05] italic"
        style={{ letterSpacing: '-0.02em' }}
      >
        {names}
      </span>
      <span aria-hidden className="relative block h-px w-10" style={{ background: theme.accent }} />
      <span
        aria-hidden
        className="relative font-mono text-[8px] tracking-[0.26em] uppercase"
        style={{ color: theme.soft }}
      >
        {venue}
      </span>
      <span
        aria-hidden
        className="font-display relative mt-1 flex h-7 w-7 items-center justify-center rounded-full text-[0.8rem] italic"
        style={{ background: theme.accent, color: theme.sealInk }}
      >
        W
      </span>
    </div>
  );
}
