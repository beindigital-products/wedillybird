'use client';

import { ArrowRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { analytics } from '@/lib/analytics/posthog-client';

/**
 * Boutons du hero. Îlot client minuscule : le reste du hero (titre, sous-titre,
 * image) est rendu côté serveur, donc visible sans attendre l'hydratation
 * (PERF-001). Boutons fixes : pas d'effet qui suit la souris (retour
 * fondateur 2026-12-12), seul un survol sobre.
 */
export function HeroCtas({ primary, secondary }: { primary: string; secondary: string }) {
  return (
    <>
      <Link
        href="/sign-up"
        onClick={() => analytics.ctaClicked({ source: 'hero_primary', destination: '/sign-up' })}
        className={cn(
          buttonVariants({ variant: 'primary', size: 'xl' }),
          'group w-full justify-center sm:w-auto sm:min-w-60',
        )}
      >
        {primary}
        <ArrowRight
          className="ml-1 h-4 w-4 transition-transform [@media(hover:hover)]:group-hover:translate-x-0.5"
          aria-hidden
        />
      </Link>
      <Link
        href="/demo"
        onClick={() => analytics.ctaClicked({ source: 'hero_secondary', destination: '/demo' })}
        // Fond ivoire plein : la bordure ressortait à peine sur la photo
        // floutée (VIS-019).
        className={cn(
          buttonVariants({ variant: 'outline', size: 'xl' }),
          'w-full justify-center border-[color:var(--color-border-strong)] bg-[color:var(--color-ivory-50)]/90 sm:w-auto sm:min-w-52',
        )}
      >
        {secondary}
      </Link>
    </>
  );
}
