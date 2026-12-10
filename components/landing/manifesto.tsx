import { useTranslations } from 'next-intl';
import { SectionKicker } from './section-kicker';

/**
 * Landing — manifeste (refonte V6, déc. 2026).
 *
 * Une phrase, en très grand : la conviction de la marque. Puis le diptyque
 * « Hier / Avec Wedillybird » en prose, séparé par un filet or. Aucun chiffre
 * de preuve sociale tant qu'il n'est pas mesuré sur de vrais mariages (audit
 * sept. 2026).
 *
 * Rendu serveur, aucune animation : la typographie porte la section.
 */
export function LandingManifesto() {
  const t = useTranslations('Landing.manifesto');

  return (
    <section
      className="relative overflow-hidden py-32 sm:py-44"
      style={{
        background:
          'radial-gradient(60% 60% at 50% 30%, oklch(95% 0.03 22) 0%, var(--color-ivory-50) 75%)',
      }}
    >
      <div aria-hidden className="paper-grain pointer-events-none absolute inset-0" />
      <div className="container-page relative">
        <SectionKicker n="06" align="center">
          {t('kicker')}
        </SectionKicker>

        <figure className="mx-auto mt-12 max-w-5xl text-center">
          <span
            aria-hidden
            className="font-display block italic"
            style={{
              fontSize: 'clamp(5rem, 12vw, 9rem)',
              lineHeight: 0.6,
              color: 'var(--color-gold-500)',
            }}
          >
            &ldquo;
          </span>
          <blockquote
            className="font-display mt-6 text-balance italic"
            style={{
              fontWeight: 400,
              fontSize: 'clamp(2.1rem, 5.4vw, 4.6rem)',
              lineHeight: 1.02,
              letterSpacing: '-0.032em',
              color: 'var(--color-ink-900)',
            }}
          >
            {t('quote')}
          </blockquote>
        </figure>

        <div className="mx-auto mt-24 grid max-w-4xl gap-12 sm:grid-cols-2 sm:gap-0">
          <div className="flex flex-col gap-4 sm:pr-12">
            <span className="font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase">
              {t('before.label')}
            </span>
            <p className="text-base leading-relaxed text-[color:var(--color-ink-500)] sm:text-[17px]">
              {t('before.body')}
            </p>
          </div>
          <div className="flex flex-col gap-4 border-t border-[color:var(--color-gold-300)] pt-12 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-12">
            <span className="font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-blush-700)] uppercase">
              {t('after.label')}
            </span>
            <p className="text-base leading-relaxed text-[color:var(--color-ink-900)] sm:text-[17px]">
              {t('after.body')}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
