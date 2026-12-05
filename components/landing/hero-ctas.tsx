'use client';

import { ArrowRight } from 'lucide-react';
import { analytics } from '@/lib/analytics/posthog-client';
import { MagneticCta } from './magnetic-cta';

/**
 * Boutons du hero. Îlot client minuscule : le reste du hero (titre, sous-titre,
 * image) est rendu côté serveur, donc visible sans attendre l'hydratation
 * (PERF-001).
 */
export function HeroCtas({ primary, secondary }: { primary: string; secondary: string }) {
  return (
    <>
      <MagneticCta
        href="/sign-up"
        variant="primary"
        size="xl"
        className="w-full justify-center sm:w-auto sm:min-w-60"
        wrapperClassName="block w-full sm:inline-block sm:w-auto"
        withConfetti
        onClick={() => analytics.ctaClicked({ source: 'hero_primary', destination: '/sign-up' })}
      >
        {primary}
        <ArrowRight
          className="rtl-flip ml-1 h-4 w-4 transition-transform [@media(hover:hover)]:group-hover:translate-x-0.5"
          aria-hidden
        />
      </MagneticCta>
      <MagneticCta
        href="/demo"
        variant="outline"
        size="xl"
        // Fond ivoire plein : la bordure ressortait à peine sur la photo
        // floutée (VIS-019).
        className="w-full justify-center border-[color:var(--color-border-strong)] bg-[color:var(--color-ivory-50)]/90 sm:w-auto sm:min-w-52"
        wrapperClassName="block w-full sm:inline-block sm:w-auto"
        onClick={() => analytics.ctaClicked({ source: 'hero_secondary', destination: '/demo' })}
      >
        {secondary}
      </MagneticCta>
    </>
  );
}
