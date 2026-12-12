import Image from 'next/image';
import heroBg from './hero-bg.jpg';
import { useTranslations } from 'next-intl';
import { HeroPhone } from './hero-phone';
import { HeroCtas } from './hero-ctas';
import { Link } from '@/i18n/navigation';

/**
 * Landing — Hero V5.
 *
 * Composition éditoriale asymétrique inspirée Adovasio (SOTD wedding éditorial)
 * et Mercury (rigueur compositionnelle). Pas de téléphone — la figure héroïque
 * est une carte d'invitation 3D scannée qui slow-rotate au mouse-move.
 *
 * Layout :
 * - Photo hero plein cadre derrière, floutée + overlay ivoire 65 % pour
 *   garantir la lisibilité tout en posant l'émotion mariage
 * - Copy gauche : promesse concrète (« Vos invitations de mariage, envoyées
 *   sur WhatsApp. ») + sous-titre qui liste ce que fait le produit
 * - Carte d'invitation 3D droite, ratio 5:7, rotation suit le curseur
 * - Trust strip : garanties vraies (paiement unique, remboursement 7 j,
 *   données en Europe) — aucun chiffre de preuve sociale tant qu'il n'est pas
 *   mesuré sur de vrais mariages
 * - Magnetic CTA primary + canvas-confetti au hover ; CTA secondaire vers la
 *   démo publique `/demo`
 *
 * Rendu 100 % serveur (hors cartes et boutons, îlots client) : plus d'animation
 * d'entrée Motion qui masquait le titre jusqu'à l'hydratation (PERF-001).
 *
 * Contrainte d'audit (sept. 2026) : le CTA principal doit rester visible SANS
 * scroller à 1440×900 et 390×844, bannière cookies comprise — d'où les
 * espacements resserrés et l'absence d'eyebrow décoratif.
 */
export function LandingHero() {
  const t = useTranslations('Landing.hero');
  return (
    <section className="relative isolate min-h-[100svh] overflow-hidden">
      {/* Photo hero plein cadre — couple Provence golden hour, Unsplash regradé */}
      <div className="absolute inset-0 -z-20">
        <Image
          src={heroBg}
          alt=""
          fill
          // Next 16 : `priority` est déprécié. `preload` injecte le <link rel=preload>
          // et `fetchPriority="high"` pose l'indice sur le <img> (PERF-004).
          preload
          fetchPriority="high"
          quality={55}
          placeholder="blur"
          // Overlay ivoire ~70 % → la finesse est invisible : on sert une
          // variante plus légère sur mobile (gain de transfert = LCP).
          sizes="(max-width: 768px) 62vw, 100vw"
          className="object-cover"
        />
      </div>

      {/* Overlay ivoire 70 % pour garder l'émotion sans écraser la copy */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10"
        style={{
          background: [
            'radial-gradient(60% 50% at 12% 30%, oklch(98.5% 0.008 85 / 88%) 0%, oklch(98.5% 0.008 85 / 70%) 60%, transparent 100%)',
            'linear-gradient(135deg, oklch(98.5% 0.008 85 / 70%) 0%, oklch(95% 0.025 22 / 50%) 60%, oklch(92% 0.035 80 / 40%) 100%)',
          ].join(', '),
        }}
      />

      {/* Texture grain global */}
      <div aria-hidden className="paper-grain pointer-events-none absolute inset-0 -z-10" />

      <div className="container-wide relative grid min-h-[calc(100svh-4.75rem)] items-center gap-12 py-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12 lg:py-10">
        {/* Copy column */}
        <div className="flex flex-col">
          <h1
            className="font-display text-balance italic"
            style={{
              fontWeight: 400,
              // Borné pour qu'un titre sur 4 lignes + sous-titre + CTA tiennent
              // dans un viewport laptop de 720 px de haut (cf. e2e landing).
              fontSize: 'clamp(2.25rem, 5vw, 4.25rem)',
              lineHeight: 0.96,
              letterSpacing: '-0.035em',
              color: 'var(--color-ink-900)',
            }}
          >
            {t('title')}
            <br />
            <span
              style={{
                fontFamily: 'var(--font-display)',
                fontStyle: 'italic',
                fontWeight: 400,
                color: 'var(--color-blush-700)',
                letterSpacing: '-0.025em',
              }}
            >
              {t('titleAccent')}
            </span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-pretty text-[color:var(--color-ink-700)] sm:text-lg">
            {t('subtitle')}
          </p>

          <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <HeroCtas primary={t('ctaPrimary')} secondary={t('ctaSecondary')} />
          </div>

          {/* Trust strip — garanties vérifiables, mono caps */}
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-[color:var(--color-border)] pt-5 font-mono text-[10px] font-semibold tracking-[0.24em] text-[color:var(--color-ink-700)] uppercase sm:mt-10 sm:gap-x-8 sm:pt-6">
            {(['noSubscription', 'refund', 'dataEu'] as const).map((key) => (
              <li key={key} className="inline-flex items-center gap-2">
                <span
                  aria-hidden
                  className="inline-block h-1 w-1 rounded-full bg-[color:var(--color-gold-500)]"
                />
                {t(`trust.${key}`)}
              </li>
            ))}
          </ul>

          {/* Porte discrète vers l'offre pro : un planner arrivé ici trouve
              sa page en un clic, sans brouiller le message couple. */}
          <p className="mt-5 text-sm text-[color:var(--color-ink-500)]">
            {t('proLine')}{' '}
            <Link
              href="/pros"
              className="focus-ring font-medium text-[color:var(--color-ink-900)] underline decoration-[color:var(--color-gold-500)] underline-offset-4 hover:decoration-[color:var(--color-ink-900)]"
            >
              {t('proLink')}
            </Link>
          </p>
        </div>

        {/* Téléphone : la vraie vidéo d'ouverture puis les réponses qui
            arrivent. Sous la copy sur mobile, jamais entre titre et CTA. */}
        <div className="flex items-center justify-center lg:justify-end">
          <HeroPhone />
        </div>
      </div>

      {/* Scroll cue subtil */}
      <div
        aria-hidden
        className="animate-fade-in absolute bottom-8 left-1/2 hidden -translate-x-1/2 lg:block"
      >
        <div className="mx-auto mt-2 h-10 w-px bg-gradient-to-b from-[color:var(--color-ink-500)] to-transparent" />
      </div>
    </section>
  );
}
