'use client';

import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { Check } from 'lucide-react';
import { inViewOnce, scrollReveal, scrollRevealParent } from '@/lib/motion/presets';

const POINTS = ['0', '1', '2'] as const;

/** Couleur de marque fictive de l'agence de démonstration (sauge). */
const BRAND = 'oklch(52% 0.06 150)';

/**
 * Pros — « Ce que voient vos couples ». Répond à la première crainte d'un
 * planner : être contourné par ses clients. On montre l'espace du couple et
 * l'invitation reçue par les invités, au nom et aux couleurs de l'agence
 * (agence fictive « Atelier Lumière », couleur sauge, pas la palette
 * Wedillybird). Écrans décoratifs : le texte porte le message.
 */
export function ProsCoupleView() {
  const t = useTranslations('Pros.coupleView');

  return (
    <section className="relative bg-[color:var(--color-background)] py-28">
      <div className="container-page grid items-center gap-14 lg:grid-cols-12 lg:gap-10">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={inViewOnce}
          variants={scrollRevealParent}
          className="flex flex-col gap-5 lg:col-span-5"
        >
          <motion.span
            variants={scrollReveal}
            className="font-mono text-[11px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase"
          >
            {t('eyebrow')}
          </motion.span>
          <motion.h2
            variants={scrollReveal}
            className="font-display text-balance italic"
            style={{
              fontSize: 'clamp(2rem, 5vw, 3.5rem)',
              lineHeight: 1.03,
              letterSpacing: '-0.025em',
              color: 'var(--color-ink-900)',
            }}
          >
            {t('title')}
          </motion.h2>
          <motion.p
            variants={scrollReveal}
            className="max-w-md text-base leading-relaxed text-[color:var(--color-ink-500)]"
          >
            {t('subtitle')}
          </motion.p>
          <motion.ul variants={scrollReveal} className="mt-2 flex flex-col gap-3">
            {POINTS.map((p) => (
              <li
                key={p}
                className="flex items-start gap-3 text-[15px] text-[color:var(--color-ink-700)]"
              >
                <Check
                  className="mt-1 h-4 w-4 flex-shrink-0 text-[color:var(--color-gold-700)]"
                  strokeWidth={2}
                  aria-hidden
                />
                {t(`points.${p}`)}
              </li>
            ))}
          </motion.ul>
          <motion.p
            variants={scrollReveal}
            className="text-xs leading-relaxed text-[color:var(--color-ink-500)]"
          >
            {t('note')}
          </motion.p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={inViewOnce}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          aria-hidden
          className="grid items-end gap-5 select-none sm:grid-cols-[1.35fr_1fr] lg:col-span-7"
        >
          {/* Espace du couple, aux couleurs de l'agence */}
          <div className="overflow-hidden rounded-[22px] border border-[color:var(--color-border)] bg-white shadow-[var(--shadow-lifted)]">
            <div
              className="flex items-center justify-between px-5 py-3 text-white"
              style={{ background: BRAND }}
            >
              <span className="font-display text-lg italic">Atelier Lumière</span>
              <span className="font-mono text-[10px] tracking-[0.2em] uppercase opacity-80">
                {t('couple.space')}
              </span>
            </div>
            <div className="flex flex-col gap-4 p-5 text-[13px] text-[color:var(--color-ink-900)]">
              <p className="font-display text-2xl italic">{t('couple.hello')}</p>
              <div>
                <div className="mb-1.5 flex justify-between text-xs text-[color:var(--color-ink-500)]">
                  <span>{t('couple.replies')}</span>
                  <span className="tabular-nums">96 / 120</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[color:var(--color-ivory-100)]">
                  <div className="h-full w-[80%] rounded-full" style={{ background: BRAND }} />
                </div>
              </div>
              <div className="rounded-xl border border-[color:var(--color-border)] p-3">
                <p className="text-xs text-[color:var(--color-ink-500)]">{t('couple.nextLabel')}</p>
                <p className="mt-1 font-medium">{t('couple.next')}</p>
              </div>
              <p className="text-xs text-[color:var(--color-ink-500)]">{t('couple.planner')}</p>
            </div>
          </div>

          {/* Invitation reçue par un invité */}
          <div className="mx-auto w-full max-w-[240px] rounded-[30px] border border-[color:var(--color-border)] bg-[color:var(--color-ivory-50)] p-2 shadow-[var(--shadow-lifted)]">
            <div className="flex flex-col items-center gap-3 rounded-[24px] bg-white px-4 pt-6 pb-5 text-center">
              <span
                className="font-mono text-[9px] tracking-[0.22em] uppercase"
                style={{ color: BRAND }}
              >
                {t('invite.from')}
              </span>
              <p className="font-display text-2xl leading-tight text-[color:var(--color-ink-900)] italic">
                Camille
                <br />
                &amp; Hugo
              </p>
              <p className="text-xs text-[color:var(--color-ink-500)]">{t('invite.date')}</p>
              <div className="mt-2 grid w-full gap-2">
                <span
                  className="rounded-full py-2 text-xs font-medium text-white"
                  style={{ background: BRAND }}
                >
                  {t('invite.yes')}
                </span>
                <span className="rounded-full border border-[color:var(--color-border)] py-2 text-xs text-[color:var(--color-ink-700)]">
                  {t('invite.no')}
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
