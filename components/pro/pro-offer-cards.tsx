'use client';

import { useTranslations } from 'next-intl';
import { Check, Coins, Crown } from 'lucide-react';
import { SubmitButton } from '@/components/pro/submit-button';
import type { ProCreditPack } from '@/lib/payments/subscriptions';

export interface ProOfferPack {
  pack: ProCreditPack;
  credits: number;
  /** Prix HT formaté (ex. « 349 € HT »). */
  priceLabel: string;
  /** Prix HT par mariage formaté (ex. « 69,80 € »). */
  perWeddingLabel: string;
}

/**
 * Offre pro v3 sur la page facturation : trois packs de crédits mariage
 * (paiement unique) et le Studio annuel. Chaque carte porte son propre
 * formulaire : `pack` pour les crédits, `tier=agency&billing=annual` pour le
 * Studio. Tous les prix sont affichés HT.
 */
export function ProOfferCards({
  packs,
  studioPriceLabel,
  studioFairUse,
  isStudio,
  suggested,
  buyPackAction,
  subscribeAction,
}: {
  packs: ReadonlyArray<ProOfferPack>;
  studioPriceLabel: string;
  studioFairUse: number;
  isStudio: boolean;
  suggested?: ProCreditPack | 'studio';
  buyPackAction: (formData: FormData) => void | Promise<void>;
  subscribeAction: (formData: FormData) => void | Promise<void>;
}) {
  const t = useTranslations('Billing.offer');
  const featured: ProCreditPack | 'studio' = suggested ?? 'pack5';

  return (
    <section className="flex flex-col gap-5" data-testid="pro-offer">
      <header className="flex flex-col gap-1">
        <span className="font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-muted-foreground)] uppercase">
          {t('eyebrow')}
        </span>
        <h2
          className="font-display italic"
          style={{ fontSize: 'clamp(1.25rem, 2vw, 1.6rem)', letterSpacing: '-0.02em' }}
        >
          {t('title')}
        </h2>
        <p className="text-sm text-[color:var(--color-muted-foreground)]">{t('subtitle')}</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {packs.map((p) => (
          <OfferCard
            key={p.pack}
            testId={`offer-${p.pack}`}
            featured={featured === p.pack}
            badge={featured === p.pack ? t('recommended') : undefined}
            title={t(`packs.${p.pack}.title`)}
            price={p.priceLabel}
            note={t('perWedding', { price: p.perWeddingLabel })}
            points={[
              t('points.credits', { count: p.credits }),
              t('points.validity'),
              t('points.guests'),
              t('points.allTools'),
              t('points.seats', { count: p.pack === 'pack12' ? 6 : 3 }),
              ...(p.pack === 'pack12' ? [t('points.whiteLabel')] : [t('points.signature')]),
            ]}
          >
            <form action={buyPackAction}>
              <input type="hidden" name="pack" value={p.pack} />
              <SubmitButton
                variant={featured === p.pack ? 'primary' : 'outline'}
                size="md"
                className="w-full"
                data-testid={`buy-${p.pack}`}
              >
                <Coins className="h-4 w-4" strokeWidth={1.9} aria-hidden />
                {t('buy')}
              </SubmitButton>
            </form>
          </OfferCard>
        ))}

        <OfferCard
          testId="offer-studio"
          featured={featured === 'studio'}
          badge={isStudio ? t('current') : t('studioBadge')}
          title={t('studio.title')}
          price={studioPriceLabel}
          note={t('studio.note')}
          points={[
            t('studio.points.fairUse', { count: studioFairUse }),
            t('points.guests'),
            t('points.allTools'),
            t('studio.points.team'),
            t('studio.points.whiteLabel'),
          ]}
        >
          {isStudio ? (
            <p className="text-center text-xs text-[color:var(--color-muted-foreground)]">
              {t('studio.active')}
            </p>
          ) : (
            <form action={subscribeAction}>
              <input type="hidden" name="tier" value="agency" />
              <input type="hidden" name="billing" value="annual" />
              <SubmitButton
                variant={featured === 'studio' ? 'primary' : 'outline'}
                size="md"
                className="w-full"
                data-testid="subscribe-studio"
              >
                <Crown className="h-4 w-4" strokeWidth={1.9} aria-hidden />
                {t('studio.cta')}
              </SubmitButton>
            </form>
          )}
        </OfferCard>
      </div>

      <p className="text-xs text-[color:var(--color-muted-foreground)]">{t('footnote')}</p>
    </section>
  );
}

function OfferCard({
  testId,
  featured,
  badge,
  title,
  price,
  note,
  points,
  children,
}: {
  testId: string;
  featured: boolean;
  badge?: string;
  title: string;
  price: string;
  note: string;
  points: string[];
  children: React.ReactNode;
}) {
  return (
    <article
      data-testid={testId}
      className="flex flex-col gap-4 rounded-2xl border bg-[color:var(--color-surface)] p-5"
      style={{
        borderColor: featured ? 'var(--color-gold-500)' : 'var(--color-border)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-lg italic" style={{ letterSpacing: '-0.018em' }}>
          {title}
        </h3>
        {badge ? (
          <span className="rounded-full bg-[color:var(--color-gold-100)] px-2 py-0.5 font-mono text-[9px] tracking-[0.18em] text-[color:var(--color-gold-700)] uppercase">
            {badge}
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="font-display text-3xl italic tabular-nums">{price}</span>
        <span className="text-xs text-[color:var(--color-muted-foreground)]">{note}</span>
      </div>
      <ul className="flex flex-1 flex-col gap-2 text-sm">
        {points.map((pt) => (
          <li key={pt} className="flex items-start gap-2">
            <Check
              className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-[color:var(--color-sage-500)]"
              strokeWidth={2}
              aria-hidden
            />
            <span>{pt}</span>
          </li>
        ))}
      </ul>
      {children}
    </article>
  );
}
