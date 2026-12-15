import { ArrowLeft } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { WedillybirdLogo } from '@/components/brand/wedillybird-logo';

/**
 * En-tête des pages guides : logo vers l'accueil, et un lien retour (vers la
 * liste des guides depuis un article, vers l'accueil depuis la liste).
 */
export function GuidesHeader({
  backHref,
  backLabel,
}: {
  backHref: '/' | '/guides';
  backLabel: string;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-[color:var(--color-border)] bg-[color:var(--color-ivory-50)]/85 backdrop-blur supports-[backdrop-filter]:bg-[color:var(--color-ivory-50)]/65">
      <div className="container-page flex items-center justify-between gap-6 py-4">
        <Link href="/" className="focus-ring inline-flex items-center">
          <WedillybirdLogo />
        </Link>
        <Link
          href={backHref}
          className="focus-ring inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.24em] text-[color:var(--color-ink-500)] uppercase transition-colors hover:text-[color:var(--color-ink-900)]"
        >
          <ArrowLeft className="h-3 w-3" strokeWidth={2.25} aria-hidden />
          {backLabel}
        </Link>
      </div>
    </header>
  );
}
