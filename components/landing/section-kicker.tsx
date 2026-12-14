import { cn } from '@/lib/cn';

/**
 * Landing — surtitre de section, façon folio de magazine :
 * « N° 02 ─── LES UNIVERS ». Numéro en Bodoni italique, filet or, libellé en
 * mono capitales. Une seule grammaire pour tous les chapitres de la page.
 */
export function SectionKicker({
  n,
  children,
  align = 'start',
  tone = 'light',
  className,
}: {
  n: string;
  children: React.ReactNode;
  align?: 'start' | 'center';
  tone?: 'light' | 'dark';
  className?: string;
}) {
  return (
    <div
      className={cn('flex items-center gap-4', align === 'center' && 'justify-center', className)}
    >
      <span
        className="font-display text-lg"
        style={{ color: tone === 'dark' ? 'oklch(82% 0.07 80)' : 'var(--color-gold-700)' }}
      >
        N° {n}
      </span>
      <span
        aria-hidden
        className="h-px w-12"
        style={{
          background:
            tone === 'dark'
              ? 'linear-gradient(90deg, oklch(82% 0.07 80 / 70%), transparent)'
              : 'linear-gradient(90deg, var(--color-gold-500), transparent)',
        }}
      />
      <span
        className="font-mono text-[10px] tracking-[0.32em] uppercase"
        style={{ color: tone === 'dark' ? 'oklch(80% 0.012 80)' : 'var(--color-ink-500)' }}
      >
        {children}
      </span>
    </div>
  );
}
