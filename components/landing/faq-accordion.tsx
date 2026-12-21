'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { ChevronDown } from 'lucide-react';
import { COUPLE_FAQ_KEYS as FAQ_KEYS } from '@/lib/seo/faq-keys';
import { fillValues, guidePriceValues } from '@/lib/guides/articles';
import { analytics } from '@/lib/analytics/posthog-client';
import { inViewOnce, scrollReveal, scrollRevealParent } from '@/lib/motion/presets';

/**
 * Landing — FAQ accordion V3.
 *
 * Questions/réponses, 1 seule ouverte à la fois (single-expand). Toutes les
 * réponses restent dans le HTML (repliées en CSS) pour que Google et les
 * assistants IA les lisent. ARIA expanded + section landmark.
 */
export function LandingFaqAccordion({ showHeader = true }: { showHeader?: boolean } = {}) {
  const t = useTranslations('Landing.faq');
  const values = guidePriceValues(useLocale());
  const text = (key: string) => fillValues(t.raw(key) as string, values);
  const [openKey, setOpenKey] = useState<(typeof FAQ_KEYS)[number] | null>('whatIs');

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
                    {text(`items.${key}.q`)}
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
              <dd
                className="grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(.22,1,.36,1)]"
                style={{ gridTemplateRows: isOpen ? '1fr' : '0fr' }}
                aria-hidden={!isOpen}
              >
                <div className="overflow-hidden">
                  <p className="px-6 pb-6 text-sm leading-relaxed text-[color:var(--color-ink-500)] sm:text-base">
                    {text(`items.${key}.a`)}
                  </p>
                </div>
              </dd>
            </motion.div>
          );
        })}
      </motion.dl>
    </section>
  );
}
