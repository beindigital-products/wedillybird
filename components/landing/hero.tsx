import { useTranslations } from 'next-intl';
import { HeroProductWindow } from './hero-product-window';
import { HeroCtas } from './hero-ctas';

/**
 * Landing — Hero V8 « le produit en vedette ».
 *
 * La figure héroïque n'est plus la carte d'invitation mais l'écran d'un
 * mariage : réponses, plan de table, tâches, budget et jour J, animés. Le haut
 * de page dit ainsi tout ce que fait le produit, pas seulement l'invitation.
 *
 * - Copy gauche : promesse adressée aux wedding planners (cible principale),
 *   sous-titre qui liste toute l'offre, lien vers l'offre des futurs mariés
 * - Écran produit à droite, légèrement incliné, qui déborde du cadre
 * - Trust strip : garanties vraies, aucun chiffre de preuve sociale
 *
 * Copy rendue côté serveur (PERF-001) ; seuls les boutons et l'écran produit
 * sont des îlots client.
 *
 * Contrainte d'audit (sept. 2026) : le CTA principal doit rester visible SANS
 * scroller à 1440×900 et 390×844, bannière cookies comprise.
 */
export function LandingHero() {
  const t = useTranslations('Landing.hero');
  return (
    <section className="relative isolate overflow-hidden lg:min-h-[100svh]">
      {/* Fond papier : halos blush et champagne, pas de photo. Le produit est la figure. */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10"
        style={{
          background: [
            'radial-gradient(60% 60% at 85% 20%, oklch(91% 0.045 22 / 55%) 0%, transparent 70%)',
            'radial-gradient(40% 50% at 10% 90%, oklch(92% 0.035 80 / 60%) 0%, transparent 70%)',
            'var(--color-ivory-50)',
          ].join(', '),
        }}
      />
      <div aria-hidden className="paper-grain pointer-events-none absolute inset-0 -z-10" />

      <div className="container-wide relative grid items-center gap-10 py-8 lg:min-h-[calc(100svh-4.75rem)] lg:grid-cols-[minmax(0,500px)_minmax(0,1fr)] lg:gap-20 lg:py-10">
        {/* Copy column */}
        <div className="flex flex-col">
          <p className="font-mono text-[10px] font-semibold tracking-[0.24em] text-[color:var(--color-gold-700)] uppercase">
            {t('kicker')}
          </p>
          <h1
            className="font-display mt-4 text-balance italic"
            style={{
              fontWeight: 400,
              // Borné pour que titre + sous-titre + CTA tiennent dans un viewport
              // laptop de 720 px de haut (cf. e2e landing).
              fontSize: 'clamp(2.25rem, 5vw, 4.5rem)',
              lineHeight: 0.96,
              letterSpacing: '-0.035em',
              color: 'var(--color-ink-900)',
            }}
          >
            {t('title')}
            <br />
            <span style={{ color: 'var(--color-blush-700)', letterSpacing: '-0.025em' }}>
              {t('titleAccent')}
            </span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-pretty text-[color:var(--color-ink-700)] sm:text-lg">
            {t('subtitle')}
          </p>

          <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <HeroCtas primary={t('ctaPrimary')} secondary={t('ctaSecondary')} />
          </div>

          {/* Seconde audience : les futurs mariés ont leur propre offre plus bas. */}
          <a
            href="#pricing"
            className="focus-ring mt-5 inline-flex w-fit items-center gap-2 text-sm text-[color:var(--color-ink-700)] underline decoration-[color:var(--color-gold-500)] decoration-1 underline-offset-4 transition-colors hover:text-[color:var(--color-ink-900)]"
          >
            {t('coupleLink')}
          </a>

          {/* Trust strip — garanties vérifiables, mono caps */}
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-[color:var(--color-border)] pt-5 font-mono text-[10px] font-semibold tracking-[0.24em] text-[color:var(--color-ink-700)] uppercase sm:mt-10 sm:gap-x-8 sm:pt-6">
            {(['nothingToInstall', 'refund', 'dataEu'] as const).map((key) => (
              <li key={key} className="inline-flex items-center gap-2">
                <span
                  aria-hidden
                  className="inline-block h-1 w-1 rounded-full bg-[color:var(--color-gold-500)]"
                />
                {t(`trust.${key}`)}
              </li>
            ))}
          </ul>
        </div>

        {/* Écran du mariage — sous la copy sur mobile, donc jamais entre le
            titre et le CTA. Déborde volontairement à droite sur desktop. */}
        <div className="min-w-0 pb-10 lg:pb-0">
          <HeroProductWindow />
        </div>
      </div>
    </section>
  );
}
