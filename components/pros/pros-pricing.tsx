'use client';

import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { LandingPricingPros } from '@/components/landing/pricing-pros';
import { analytics } from '@/lib/analytics/posthog-client';
import type { Currency } from '@/lib/payments/plans';
import { inViewOnce } from '@/lib/motion/presets';

/**
 * Section tarifs de la page Pros : la grille pro v3 (`LandingPricingPros` —
 * 1 mariage, packs 5 et 12, Studio annuel, prix HT) et un lien vers le détail.
 */
export function ProsPricing({ defaultCurrency }: { defaultCurrency: Currency }) {
  const t = useTranslations('Pros');

  return (
    <div id="tarifs" className="scroll-mt-20">
      <LandingPricingPros defaultCurrency={defaultCurrency} eyebrow={t('pricing.eyebrowChapter')} />

      <motion.p
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1, transition: { duration: 0.5, delay: 0.1 } }}
        viewport={inViewOnce}
        className="container-page -mt-12 pb-20 text-center text-sm text-[color:var(--color-ink-500)]"
      >
        {t.rich('pricing.compareNote', {
          link: (chunks) => (
            <Link
              href={'/#pricing' as never}
              // Tracking : renvoi vers les formules couples.
              onClick={() =>
                analytics.ctaClicked({
                  source: 'pros_pricing_couples',
                  destination: '/#pricing',
                  audience: 'pro',
                })
              }
              className="font-medium text-[color:var(--color-primary)] underline-offset-4 hover:underline"
            >
              {chunks}
            </Link>
          ),
        })}
      </motion.p>
    </div>
  );
}
