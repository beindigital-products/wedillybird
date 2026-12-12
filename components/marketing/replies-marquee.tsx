'use client';

import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';
import './replies-marquee.css';

const ROW_A = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'] as const;
const ROW_B = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'] as const;

/**
 * Bande de réponses qui défilent : des prénoms en grand (Bodoni italique) et
 * leur réponse, sur 2 lignes qui vont en sens inverse. Montre en une image ce
 * que fait le produit : les réponses arrivent seules. Décoratif (aria-hidden),
 * immobile si l'utilisateur demande moins d'animations.
 */
export function RepliesMarquee() {
  const t = useTranslations('Marquee');

  const row = (keys: readonly string[], reverse = false) => (
    <div className={cn('marquee-track', reverse && 'marquee-reverse')}>
      {[0, 1].map((copy) => (
        <ul key={copy} className="marquee-group">
          {keys.map((k) => (
            <li key={k} className="flex items-baseline gap-4 pr-14">
              <span
                className="font-display text-[clamp(2.5rem,6vw,5.5rem)] leading-none whitespace-nowrap italic"
                style={{ letterSpacing: '-0.03em' }}
              >
                {t(`${k}.name`)}
              </span>
              <span className="rounded-full border border-current/25 px-3 py-1 font-mono text-[10px] tracking-[0.22em] whitespace-nowrap uppercase opacity-80">
                {t(`${k}.status`)}
              </span>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );

  return (
    <section
      aria-label={t('label')}
      className="relative overflow-hidden border-y border-[color:var(--color-border)] bg-[color:var(--color-ivory-50)] py-14 text-[color:var(--color-ink-900)]"
    >
      <p className="container-page mb-8 font-mono text-[11px] tracking-[0.32em] text-[color:var(--color-gold-700)] uppercase">
        {t('label')}
      </p>
      <div aria-hidden className="flex flex-col gap-6">
        {row(ROW_A)}
        <div className="text-[color:var(--color-blush-700)]">{row(ROW_B, true)}</div>
      </div>
    </section>
  );
}
