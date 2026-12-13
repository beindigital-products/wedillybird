'use client';

import { useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';
import { inViewOnce, scrollReveal, scrollRevealParent } from '@/lib/motion/presets';
import { useLoopStep } from '@/components/landing/product-mocks';

/** Agences fictives : le même espace change de nom, de couleur et de lien. */
const BRANDS = [
  { name: 'Atelier Lumière', slug: 'atelier-lumiere', color: 'oklch(52% 0.06 150)' },
  { name: 'Maison Ambre', slug: 'maison-ambre', color: 'oklch(56% 0.11 45)' },
  { name: 'Nuit Bleue Events', slug: 'nuit-bleue', color: 'oklch(36% 0.07 260)' },
] as const;

/**
 * Pros — « Ce que voient vos couples ». Répond à la première crainte d'un
 * planner : être contourné par ses clients. On montre l'espace du couple et
 * l'invitation reçue par les invités, au nom et aux couleurs de l'agence
 * (agence fictive « Atelier Lumière », couleur sauge, pas la palette
 * Wedillybird). Les écrans changent tout seuls de marque toutes les 3 s
 * (ou au clic sur une pastille) : on voit sans lire que tout prend le nom et
 * les couleurs de l'agence.
 */
export function ProsCoupleView() {
  const t = useTranslations('Pros.coupleView');
  const [picked, setPicked] = useState<number | null>(null);
  const auto = useLoopStep(BRANDS.length, 3000, picked === null);
  const brand = BRANDS[picked ?? auto]!;
  const BRAND = brand.color;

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
          <motion.div variants={scrollReveal} className="mt-2 flex flex-wrap gap-2">
            {BRANDS.map((b, i) => {
              const on = b.name === brand.name;
              return (
                <button
                  key={b.slug}
                  type="button"
                  onClick={() => setPicked(i)}
                  aria-pressed={on}
                  className={cn(
                    'focus-ring flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors',
                    on
                      ? 'border-[color:var(--color-ink-900)] bg-white'
                      : 'border-[color:var(--color-border)] text-[color:var(--color-ink-500)]',
                  )}
                >
                  <span className="h-3.5 w-3.5 rounded-full" style={{ background: b.color }} />
                  {b.name}
                </button>
              );
            })}
          </motion.div>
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
            <div className="flex items-center gap-2 border-b border-[color:var(--color-border)] bg-[color:var(--color-ivory-50)] px-4 py-2">
              <span className="h-2 w-2 rounded-full bg-[color:var(--color-blush-300)]" />
              <span className="h-2 w-2 rounded-full bg-[color:var(--color-gold-300)]" />
              <span className="h-2 w-2 rounded-full bg-[color:var(--color-sage-300)]" />
              <span className="ml-2 flex-1 truncate rounded-md bg-white px-2 py-0.5 font-mono text-[10px] text-[color:var(--color-ink-500)]">
                {brand.slug}.wedillybird.com
              </span>
            </div>
            <div className="relative h-28 overflow-hidden">
              <Image
                src="/landing/tour/party-2.jpg"
                alt=""
                fill
                sizes="400px"
                className="object-cover object-[50%_30%]"
              />
              <div
                className="absolute inset-0 opacity-60 mix-blend-multiply transition-colors duration-700"
                style={{ background: BRAND }}
              />
            </div>
            <div
              className="flex items-center justify-between px-5 py-3 text-white transition-colors duration-700"
              style={{ background: BRAND }}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={brand.name}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.3 }}
                  className="font-display text-lg italic"
                >
                  {brand.name}
                </motion.span>
              </AnimatePresence>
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
                  <div
                    className="h-full w-[80%] rounded-full transition-colors duration-700"
                    style={{ background: BRAND }}
                  />
                </div>
              </div>
              <div className="rounded-xl border border-[color:var(--color-border)] p-3">
                <p className="text-xs text-[color:var(--color-ink-500)]">{t('couple.nextLabel')}</p>
                <p className="mt-1 font-medium">{t('couple.next')}</p>
              </div>
              <p className="text-xs text-[color:var(--color-ink-500)]">
                {t('couple.planner', { agency: brand.name })}
              </p>
            </div>
          </div>

          {/* Invitation reçue par un invité */}
          <div className="mx-auto w-full max-w-[240px] rounded-[30px] border border-[color:var(--color-border)] bg-[color:var(--color-ivory-50)] p-2 shadow-[var(--shadow-lifted)]">
            <div className="flex flex-col items-center gap-3 rounded-[24px] bg-white px-4 pt-6 pb-5 text-center">
              <span
                className="font-mono text-[9px] tracking-[0.22em] uppercase transition-colors duration-700"
                style={{ color: BRAND }}
              >
                {t('invite.from', { agency: brand.name })}
              </span>
              <p className="font-display text-2xl leading-tight text-[color:var(--color-ink-900)] italic">
                Camille
                <br />
                &amp; Hugo
              </p>
              <p className="text-xs text-[color:var(--color-ink-500)]">{t('invite.date')}</p>
              <div className="mt-2 grid w-full gap-2">
                <span
                  className="rounded-full py-2 text-xs font-medium text-white transition-colors duration-700"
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
