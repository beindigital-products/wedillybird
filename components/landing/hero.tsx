import { useTranslations } from 'next-intl';
import { HeroCtas } from './hero-ctas';
import { HeroPhone } from './hero-phone';

/**
 * Landing — Hero V6 (refonte complète déc. 2026).
 *
 * Plus de photo de couple floutée : le hero est une mise en scène de
 * papeterie sur fond ivoire. À droite, un téléphone rejoue la vraie plaque
 * filmée du Sceau ; derrière lui, deux autres univers (l'Éclosion, les
 * Lanternes) en tirages inclinés ; devant, deux notifications racontent le
 * parcours (l'invitation arrive, la réponse revient). On montre ce que vit
 * l'invité, pas une illustration.
 *
 * Copy : titre conservé (stratégie déc. 2026 : « garder le titre actuel »),
 * sous-titre qui dit ce que fait le produit, garanties vraies (création
 * gratuite et paiement à la publication — cf. `decidePublishGate`).
 *
 * Contrainte d'audit (sept. 2026) : le CTA principal reste visible SANS
 * scroller à 1440×900 et 390×844, bannière cookies comprise. Sur mobile, la
 * composition passe sous les boutons.
 *
 * Rendu serveur (hors téléphone et boutons, îlots client) : le titre est
 * visible sans attendre l'hydratation (PERF-001).
 */
export function LandingHero() {
  const t = useTranslations('Landing.hero');
  return (
    <section className="relative isolate overflow-hidden">
      {/* Lavis blush + champagne sur l'ivoire, grain papier */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10"
        style={{
          background: [
            'radial-gradient(42% 55% at 78% 42%, oklch(93% 0.04 22 / 85%) 0%, transparent 70%)',
            'radial-gradient(30% 40% at 96% 92%, oklch(93% 0.04 80 / 70%) 0%, transparent 70%)',
            'radial-gradient(35% 45% at 0% 0%, oklch(96% 0.02 85) 0%, transparent 70%)',
            'var(--color-ivory-50)',
          ].join(', '),
        }}
      />
      <div aria-hidden className="paper-grain pointer-events-none absolute inset-0 -z-10" />

      <div className="container-wide relative grid min-h-[calc(100svh-4.75rem)] items-center gap-10 py-6 lg:grid-cols-[1.08fr_0.92fr] lg:gap-6 lg:py-10">
        <div className="flex flex-col">
          <span className="flex items-center gap-3 font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase">
            <span aria-hidden className="h-px w-8 bg-[color:var(--color-gold-500)]" />
            {t('kicker')}
          </span>

          <h1
            className="font-display mt-4 text-balance italic"
            style={{
              fontWeight: 400,
              // Borné pour que titre + sous-titre + CTA tiennent dans un
              // viewport laptop de 720 px de haut (cf. e2e landing).
              fontSize: 'clamp(2.5rem, min(5.6vw, 8.6vh), 5.25rem)',
              lineHeight: 0.94,
              letterSpacing: '-0.04em',
              color: 'var(--color-ink-900)',
            }}
          >
            {t('title')}{' '}
            <span className="block" style={{ color: 'var(--color-blush-700)' }}>
              {t('titleAccent')}
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-pretty text-[color:var(--color-ink-700)] sm:text-lg">
            {t('subtitle')}
          </p>

          <div className="mt-7 flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <HeroCtas primary={t('ctaPrimary')} secondary={t('ctaSecondary')} />
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[10px] font-semibold tracking-[0.22em] text-[color:var(--color-ink-700)] uppercase sm:mt-10">
            {(['freeToCreate', 'refund', 'dataEu'] as const).map((key) => (
              <li key={key} className="inline-flex items-center gap-2">
                <span aria-hidden className="text-[color:var(--color-gold-500)]">
                  ✦
                </span>
                {t(`trust.${key}`)}
              </li>
            ))}
          </ul>
        </div>

        {/* Composition : tirages inclinés + téléphone + notifications */}
        <div className="relative mx-auto flex w-full max-w-[560px] items-center justify-center py-6 lg:py-0">
          <PrintCard
            src="/cinematics/floral/poster.jpg"
            className="top-[8%] left-[2%] w-[38%] -rotate-[9deg] sm:left-[6%]"
          />
          <PrintCard
            src="/cinematics/lanternes/poster.jpg"
            className="right-[2%] bottom-[6%] w-[36%] rotate-[7deg] sm:right-[5%]"
          />

          <HeroPhone />

          {/* Notification : l'invitation arrive */}
          <Chip
            className="top-[14%] -right-1 sm:right-0 lg:-right-4"
            dotColor="oklch(65% 0.14 150)"
            label={t('chips.messageApp')}
            text={t('chips.message')}
            delay="0.6s"
          />
          {/* Notification : la réponse revient */}
          <Chip
            className="bottom-[16%] -left-1 sm:left-0 lg:-left-6"
            dotColor="var(--color-blush-600)"
            label={t('chips.rsvpLabel')}
            text={t('chips.rsvp')}
            delay="1.4s"
          />
        </div>
      </div>
    </section>
  );
}

function PrintCard({ src, className }: { src: string; className: string }) {
  return (
    <span
      aria-hidden
      className={`absolute aspect-[9/16] overflow-hidden rounded-[1.1rem] border-[6px] border-white bg-white ${className}`}
      style={{ boxShadow: '0 24px 48px -18px oklch(36% 0.07 24 / 35%)' }}
    >
      <span
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url("${src}")` }}
      />
    </span>
  );
}

function Chip({
  className,
  dotColor,
  label,
  text,
  delay,
}: {
  className: string;
  dotColor: string;
  label: string;
  text: string;
  delay: string;
}) {
  return (
    <div
      aria-hidden
      className={`animate-slide-up absolute z-10 hidden max-w-[220px] rounded-2xl border border-white/70 bg-white/85 px-4 py-3 backdrop-blur-md min-[420px]:block ${className}`}
      style={{
        boxShadow: '0 18px 40px -16px oklch(36% 0.07 24 / 30%)',
        animationDelay: delay,
        animationFillMode: 'both',
      }}
    >
      <span className="flex items-center gap-2 font-mono text-[9px] tracking-[0.18em] text-[color:var(--color-ink-500)] uppercase">
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: dotColor }} />
        {label}
      </span>
      <span className="mt-1 block text-sm leading-snug font-medium text-[color:var(--color-ink-900)]">
        {text}
      </span>
    </div>
  );
}
