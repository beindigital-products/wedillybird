'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { ArrowRight, Plus } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { analytics } from '@/lib/analytics/posthog-client';
import { inViewOnce, scrollReveal, scrollRevealParent } from '@/lib/motion/presets';
import { SectionKicker } from './section-kicker';

// Note : `africa3g` (invités en zone 3G Afrique) retiré du parcours couple US —
// hors-sujet pour le marché de lancement. La clé i18n reste dans messages/* pour
// préserver la parité ; elle n'est simplement plus rendue.
const FAQ_KEYS = [
  'whyWhatsapp',
  'olderGuests',
  'guestLimit',
  'cancellation',
  'afterEvent',
  'branding',
  'data',
] as const;

/**
 * Landing — FAQ V6 (refonte déc. 2026).
 *
 * Sur la landing (`showHeader`) : deux colonnes, titre et lien de contact
 * collés à gauche, questions à droite séparées par des filets, sans cartes.
 * Sur `/faq` (`showHeader={false}`) : la liste seule, centrée.
 *
 * Une seule question ouverte à la fois, hauteur animée via Motion, ARIA
 * `aria-expanded`.
 */
export function LandingFaqAccordion({ showHeader = true }: { showHeader?: boolean } = {}) {
  const t = useTranslations('Landing.faq');
  const [openKey, setOpenKey] = useState<(typeof FAQ_KEYS)[number] | null>('whyWhatsapp');

  const list = (
    <dl className="flex flex-col border-t border-[color:var(--color-border-strong)]">
      {FAQ_KEYS.map((key, i) => {
        const isOpen = openKey === key;
        return (
          <div key={key} className="border-b border-[color:var(--color-border-strong)]">
            <dt>
              <button
                type="button"
                className="focus-ring group flex w-full cursor-pointer items-baseline gap-5 py-6 text-left"
                aria-expanded={isOpen}
                onClick={() => {
                  // Ne tracker qu'à l'ouverture (signal d'objection), pas à la fermeture.
                  if (!isOpen) analytics.faqOpened({ question: key, source: 'landing' });
                  setOpenKey(isOpen ? null : key);
                }}
              >
                <span
                  aria-hidden
                  className="font-display w-7 shrink-0 text-base text-[color:var(--color-gold-700)] italic"
                >
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="flex-1 text-lg font-medium text-[color:var(--color-ink-900)] transition-colors group-hover:text-[color:var(--color-blush-700)] sm:text-xl">
                  {t(`items.${key}.q`)}
                </span>
                <Plus
                  className={`h-4 w-4 flex-shrink-0 self-center text-[color:var(--color-blush-700)] transition-transform duration-300 ${
                    isOpen ? 'rotate-45' : ''
                  }`}
                  strokeWidth={2}
                  aria-hidden
                />
              </button>
            </dt>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.dd
                  key="content"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <p className="max-w-2xl pb-7 pl-12 text-base leading-relaxed text-[color:var(--color-ink-700)]">
                    {t(`items.${key}.a`)}
                  </p>
                </motion.dd>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </dl>
  );

  if (!showHeader) {
    return (
      <section id="faq" className="container-page pt-10 pb-28">
        <div className="mx-auto max-w-3xl">{list}</div>
      </section>
    );
  }

  return (
    <section id="faq" className="container-wide py-28 sm:py-36">
      <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={inViewOnce}
          variants={scrollRevealParent}
          className="lg:sticky lg:top-28 lg:self-start"
        >
          <motion.div variants={scrollReveal}>
            <SectionKicker n="09">{t('kicker')}</SectionKicker>
          </motion.div>
          <motion.h2
            variants={scrollReveal}
            className="font-display mt-6 text-balance italic"
            style={{
              fontSize: 'clamp(2.25rem, 5vw, 4rem)',
              lineHeight: 0.98,
              letterSpacing: '-0.03em',
            }}
          >
            {t('title')}
          </motion.h2>
          <motion.div variants={scrollReveal} className="mt-8">
            <Link
              href="/contact"
              className="focus-ring inline-flex items-center gap-2 text-sm font-medium text-[color:var(--color-blush-700)] underline-offset-4 hover:underline"
            >
              {t('contact')}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </motion.div>
        </motion.div>
        {list}
      </div>
    </section>
  );
}
