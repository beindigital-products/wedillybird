'use client';

import { motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { Check, Star } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { buttonVariants } from '@/components/ui/button';
import { analytics } from '@/lib/analytics/posthog-client';
import {
  PRO_CREDIT_PACKS,
  STUDIO_FAIR_USE_WEDDINGS_PER_YEAR,
  SUBSCRIPTION_TIER_ANNUAL_PRICES,
} from '@/lib/payments/subscriptions';
import {
  formatAmount,
  formatHeadlineAmount,
  priceFontSizeClamp,
  type Currency,
} from '@/lib/payments/plans';
import { formatProExtra } from '@/lib/payments/pro-extras';
import { useEffectiveCurrency } from '@/stores/currency-store';
import { cn } from '@/lib/cn';
import { inViewOnce, scrollReveal, scrollRevealParent } from '@/lib/motion/presets';
import { SectionKicker } from './section-kicker';

/** Une offre de la grille pro v3 : 3 packs de crédits + le Studio annuel. */
type OfferId = 'single' | 'pack5' | 'pack12' | 'studio';

/** Valeur `plan=` portée jusqu'à la facturation (cf. `lib/auth/plan-intent.ts`). */
const OFFER_PLAN_PARAM: Record<OfferId, string> = {
  single: 'plan=payg',
  pack5: 'plan=pack5',
  pack12: 'plan=pack12',
  studio: 'plan=agency&billing=annual',
};

const OFFER_FEATURE_KEYS: Record<OfferId, ReadonlyArray<string>> = {
  single: ['guests', 'allPrestige', 'plannerTools', 'noExpiry', 'poweredBy'],
  pack5: ['guests', 'allPrestige', 'plannerTools', 'noExpiry', 'poweredBy'],
  pack12: ['guests', 'allPrestige', 'plannerTools', 'noExpiry', 'whiteLabel'],
  studio: ['fairUse', 'guests', 'allPrestige', 'studioTeam', 'whiteLabelYear'],
};

type LandingPricingProsProps = {
  /**
   * Devise par défaut (dérivée de la locale côté server). Le composant lit
   * ensuite le store pour appliquer l'override utilisateur s'il en a choisi
   * un via le sélecteur footer.
   */
  defaultCurrency?: Currency;
  /**
   * Libellé de l'eyebrow de section. Défaut = numérotation de la landing
   * (clé i18n `pricing.prosChapter`) ; la page `/pros` passe un libellé
   * autonome. Optionnel pour que l'usage landing reste strictement inchangé.
   */
  eyebrow?: string;
  /**
   * Sans eyebrow ni titre de section, et avec moins d'espace en haut : pour la
   * page `/forfaits-pros`, dont le mini-hero porte déjà le h1 (VIS-006).
   */
  compact?: boolean;
  /** Numéro de folio : rend le surtitre façon chapitre de la landing (`SectionKicker`). */
  folio?: string;
};

/**
 * Landing — tarifs pros, grille v3 (validée le 2026-12-11).
 *
 * Quatre cartes : 1 mariage, pack 5 (recommandé), pack 12 (marque blanche) et
 * Studio annuel. Tous les montants sont HT.
 *
 * EUR est la source de vérité. Les montants sont convertis dans la devise
 * effective (override utilisateur via le store, sinon devise par défaut de la
 * locale).
 */
export function LandingPricingPros({
  defaultCurrency = 'EUR',
  eyebrow,
  compact = false,
  folio,
}: LandingPricingProsProps = {}) {
  const t = useTranslations('Landing');
  const tPlans = useTranslations('Plans');
  const currency = useEffectiveCurrency(defaultCurrency);
  const locale = useLocale();

  const resolvedEyebrow = eyebrow ?? t('pricing.prosChapter');

  const offers: Array<{ id: OfferId; minor: number; credits: number | null }> = [
    { id: 'single', minor: PRO_CREDIT_PACKS.single.prices[currency], credits: 1 },
    { id: 'pack5', minor: PRO_CREDIT_PACKS.pack5.prices[currency], credits: 5 },
    { id: 'pack12', minor: PRO_CREDIT_PACKS.pack12.prices[currency], credits: 12 },
    { id: 'studio', minor: SUBSCRIPTION_TIER_ANNUAL_PRICES.agency.prices[currency], credits: null },
  ];

  return (
    <section
      id="pricing-pros"
      className={cn(
        'paper-grain relative bg-[color:var(--color-surface)]',
        compact ? 'pt-10 pb-24' : 'py-32',
      )}
    >
      <div className="container-page">
        {/* Eyebrow chapitre */}
        {compact ? null : folio ? (
          <SectionKicker n={folio} className="mb-12">
            {resolvedEyebrow}
          </SectionKicker>
        ) : (
          <motion.span
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={inViewOnce}
            className="mb-12 inline-block font-mono text-[11px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase"
          >
            {resolvedEyebrow}
          </motion.span>
        )}

        {compact ? null : (
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={inViewOnce}
            variants={scrollRevealParent}
            className="mx-auto mb-10 flex max-w-3xl flex-col items-center gap-3 text-center"
          >
            <motion.h2
              variants={scrollReveal}
              className="font-display text-balance italic"
              style={{
                fontSize: 'clamp(2rem, 5vw, 3.5rem)',
                lineHeight: 1.05,
                letterSpacing: '-0.022em',
              }}
            >
              {t('pricing.prosTitle')}
            </motion.h2>
            <motion.p
              variants={scrollReveal}
              className="max-w-xl text-base text-[color:var(--color-ink-500)]"
            >
              {t('pricing.prosSubtitle')}
            </motion.p>
          </motion.div>
        )}

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={inViewOnce}
          variants={scrollRevealParent}
          className="mx-auto grid max-w-6xl gap-5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {offers.map(({ id, minor, credits }) => {
            const recommended = id === 'pack5';
            const price = formatHeadlineAmount(minor, currency, locale);
            return (
              <motion.article
                key={id}
                variants={scrollReveal}
                data-testid={`pro-offer-${id}`}
                className={cn(
                  'relative flex flex-col gap-5 rounded-3xl bg-white p-7 transition-[transform,box-shadow] duration-300 [@media(hover:hover)]:hover:-translate-y-1',
                  recommended
                    ? 'border-2 border-[color:var(--color-blush-400)] shadow-[var(--shadow-blush)]'
                    : 'border border-[color:var(--color-border)] shadow-[var(--shadow-soft)]',
                )}
                style={id === 'studio' ? { borderColor: 'oklch(78% 0.12 78)' } : undefined}
              >
                {recommended && (
                  <span
                    className="absolute -top-3.5 right-6 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tracking-wide text-white shadow-[var(--shadow-soft)]"
                    style={{
                      background:
                        'linear-gradient(135deg, oklch(72% 0.09 20) 0%, oklch(58% 0.075 80) 100%)',
                    }}
                  >
                    <Star className="h-3 w-3 fill-white" strokeWidth={2} aria-hidden />
                    {t('pricing.prosRecommended')}
                  </span>
                )}

                <div className="flex flex-col gap-1.5">
                  <h3
                    className="font-display text-2xl italic sm:text-3xl"
                    style={{ letterSpacing: '-0.022em', lineHeight: 1.05 }}
                  >
                    {tPlans(`pro.offers.${id}.title` as Parameters<typeof tPlans>[0])}
                  </h3>
                  <p className="text-sm text-[color:var(--color-ink-500)]">
                    {tPlans(`pro.offers.${id}.description` as Parameters<typeof tPlans>[0])}
                  </p>
                </div>

                <div className="flex flex-col gap-0.5">
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span
                      className="font-display tabular-nums"
                      style={{
                        fontSize: priceFontSizeClamp(price, 'card-compact'),
                        fontStyle: 'italic',
                        fontWeight: 300,
                        letterSpacing: '-0.025em',
                        lineHeight: 1,
                        color: 'var(--color-ink-900)',
                      }}
                    >
                      {price}
                    </span>
                    <span className="text-sm text-[color:var(--color-ink-500)]">
                      {id === 'studio' ? tPlans('pro.offers.perYearHt') : tPlans('pro.offers.ht')}
                    </span>
                  </div>
                  <p className="text-xs text-[color:var(--color-ink-500)]">
                    {credits
                      ? tPlans('pro.offers.perWedding', {
                          price: formatAmount(Math.round(minor / credits), currency, locale),
                        })
                      : tPlans('pro.offers.studio.billedYearly')}
                  </p>
                </div>

                <ul className="flex flex-col gap-2.5 text-sm">
                  {OFFER_FEATURE_KEYS[id].map((key) => (
                    <li key={key} className="flex items-start gap-2.5">
                      <Check
                        aria-hidden
                        className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-[color:var(--color-gold-700)]"
                        strokeWidth={2}
                      />
                      <span className="leading-relaxed text-[color:var(--color-ink-700)]">
                        {tPlans(`pro.offers.features.${key}` as Parameters<typeof tPlans>[0], {
                          count: STUDIO_FAIR_USE_WEDDINGS_PER_YEAR,
                        })}
                      </span>
                    </li>
                  ))}
                </ul>

                <Link
                  href={`/sign-up?${OFFER_PLAN_PARAM[id]}` as never}
                  onClick={() => {
                    analytics.pricingPlanSelected({ tier: id, audience: 'pro' });
                    analytics.ctaClicked({
                      source: `pricing_pro_${id}`,
                      plan: id,
                      audience: 'pro',
                      destination: '/sign-up',
                    });
                  }}
                  className={cn(
                    buttonVariants({ variant: recommended ? 'primary' : 'outline', size: 'lg' }),
                    'mt-auto w-full',
                  )}
                >
                  {tPlans(`pro.offers.${id}.cta` as Parameters<typeof tPlans>[0])}
                </Link>
              </motion.article>
            );
          })}
        </motion.div>

        {/* Dépassements — bloc complet, une ligne par type (grille v3) */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1, transition: { duration: 0.5, delay: 0.2 } }}
          viewport={inViewOnce}
          className="mx-auto mt-6 max-w-6xl"
        >
          <p className="mb-2.5 font-mono text-[10px] tracking-[0.24em] text-[color:var(--color-ink-500)] uppercase">
            {tPlans('pro.overflow.title')}
          </p>
          <p className="font-mono text-[10px] leading-relaxed text-[color:var(--color-ink-400)]">
            {tPlans('pro.overflow.guests', { price: formatProExtra('guest', currency, locale) })}
          </p>
        </motion.div>

        {/* Prix pros affichés HT : TVA française ajoutée au paiement en euros. */}
        <p className="mx-auto mt-6 max-w-6xl text-center text-xs text-[color:var(--color-ink-500)]">
          {currency === 'USD' ? tPlans('usTaxNote') : tPlans('pro.offers.vatNote')}
        </p>
      </div>
    </section>
  );
}
