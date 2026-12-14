'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { ChevronDown } from 'lucide-react';
import { analytics } from '@/lib/analytics/posthog-client';
import { inViewOnce, scrollReveal, scrollRevealParent } from '@/lib/motion/presets';

// Note : `africa3g` (invités en zone 3G Afrique) retiré du parcours couple US —
// hors-sujet pour le marché de lancement. La clé i18n reste dans messages/* pour
// préserver la parité ; elle n'est simplement plus rendue.
const FAQ_KEYS = [
  'whyWhatsapp',
  'olderGuests',
  'guestLimit',
  'cancellation',
  'editAfterPublish',
  'afterEvent',
  'branding',
  'data',
] as const;

/**
 * Landing — FAQ accordion V3.
 *
 * 8 questions/réponses, 1 seule ouverte à la fois (single-expand). Animation
 * height fluide via Motion. ARIA expanded + section landmark.
 */
export function LandingFaqAccordion({ showHeader = true }: { showHeader?: boolean } = {}) {
  const t = useTranslations('Landing.faq');
  const [openKey, setOpenKey] = useState<(typeof FAQ_KEYS)[number] | null>('whyWhatsapp');

  return (
    <section id="faq" className={`container-page pb-28 ${showHeader ? 'pt-28' : 'pt-10'}`}>
      {showHeader ? (
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={inViewOnce}
          variants={scrollRevealParent}
          className="mx-auto mb-12 flex max-w-3xl flex-col items-center gap-3 text-center"
        >
          <motion.span
            variants={scrollReveal}
            className="text-xs font-medium tracking-[0.2em] text-[color:var(--color-champagne-700)] uppercase"
          >
            {t('eyebrow')}
          </motion.span>
          <motion.h2
            variants={scrollReveal}
            className="font-display text-balance"
            style={{
              fontSize: 'clamp(2rem, 5vw, 3.5rem)',
              lineHeight: 1.05,
              letterSpacing: '-0.022em',
            }}
          >
            {t('title')}
          </motion.h2>
        </motion.div>
      ) : null}

      <motion.dl
        initial="hidden"
        whileInView="visible"
        viewport={inViewOnce}
        variants={scrollRevealParent}
        className="mx-auto flex max-w-3xl flex-col gap-3"
      >
        {FAQ_KEYS.map((key) => {
          const isOpen = openKey === key;
          return (
            <motion.div
              key={key}
              variants={scrollReveal}
              className="overflow-hidden rounded-2xl border border-[color:var(--color-border)] bg-white"
            >
              <dt>
                <button
                  type="button"
                  className="focus-ring flex w-full cursor-pointer items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-[color:var(--color-ivory-100)]"
                  aria-expanded={isOpen}
                  onClick={() => {
                    // Ne tracker qu'à l'ouverture (signal d'objection), pas à la fermeture.
                    if (!isOpen) analytics.faqOpened({ question: key, source: 'landing' });
                    setOpenKey(isOpen ? null : key);
                  }}
                >
                  <span className="text-base font-semibold text-[color:var(--color-ink-900)] sm:text-lg">
                    {t(`items.${key}.q`)}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 flex-shrink-0 text-[color:var(--color-blush-700)] transition-transform duration-300 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    strokeWidth={2.5}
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
                    <p className="px-6 pb-6 text-sm leading-relaxed text-[color:var(--color-ink-500)] sm:text-base">
                      {t(`items.${key}.a`)}
                    </p>
                  </motion.dd>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </motion.dl>
    </section>
  );
}
