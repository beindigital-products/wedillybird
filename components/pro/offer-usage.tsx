import type { getTranslations } from 'next-intl/server';

type Translator = Awaited<ReturnType<typeof getTranslations>>;
import { quotaStatus, type QuotaLevel } from '@/lib/payments/entitlements';

const LEVEL_COLOR: Record<QuotaLevel, string> = {
  ok: 'var(--color-blush-400)',
  warning: 'var(--color-warning)',
  danger: 'var(--color-danger)',
};

export interface OfferUsageProps {
  /** Offre consommée : crédits mariage (1, pack 5, pack 12) ou Studio annuel. */
  kind: 'credits' | 'studio';
  /** Mariages publiés en ce moment. */
  activeWeddings: number;
  /** Sièges occupés (membres actifs + invitations en attente). */
  seatsUsed: number;
  /** Sièges inclus dans l'offre, `null` = illimité. */
  seatLimit: number | null;
  /** Crédits mariage restants. */
  credits: number;
  /** Fin de l'accès gagné en publiant un mariage sur crédit. */
  creditAccessUntil?: number | null;
  /** Mariages couverts par le Studio sur l'année en cours. */
  studioWeddingsThisYear?: number;
  /** Plafond d'usage raisonnable du Studio par an. */
  studioFairUse: number;
  /** Instant de référence (rendu serveur). */
  now: number;
  heading: string;
  /** Traducteur du namespace `Pro.main` (rendu serveur). */
  t: Translator;
  locale: string;
}

/**
 * Consommation d'une organisation sur les offres crédits et Studio : ce que
 * l'offre ouvre réellement (crédits restants, mariages couverts, sièges), sans
 * les quotas mensuels de l'ancien abonnement (messages, stockage, mariages
 * simultanés) qui ne s'appliquent pas à ces comptes.
 */
export function OfferUsage(props: OfferUsageProps) {
  const { locale } = props;
  const t = (key: string, values?: Record<string, string | number | Date>) =>
    props.t(`offerUsage.${key}`, values);
  const nf = new Intl.NumberFormat(locale);
  const { kind, seatLimit, now } = props;

  const seats = quotaStatus(props.seatsUsed, seatLimit);
  const studio =
    kind === 'studio' ? quotaStatus(props.studioWeddingsThisYear ?? 0, props.studioFairUse) : null;
  const accessUntil = props.creditAccessUntil ?? 0;
  const dateFmt = new Intl.DateTimeFormat(locale, { dateStyle: 'long' });

  return (
    <section
      data-testid="offer-usage"
      className="flex flex-col gap-4 rounded-2xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5"
    >
      <span className="font-mono text-[10px] tracking-[0.18em] text-[color:var(--color-muted-foreground)] uppercase">
        {props.heading}
      </span>

      {kind === 'credits' ? (
        <Row
          label={t('creditsLeft')}
          value={nf.format(props.credits)}
          note={
            props.credits === 0 && accessUntil > now
              ? t('accessUntil', { date: dateFmt.format(new Date(accessUntil)) })
              : t('creditsValidity')
          }
        />
      ) : null}

      {studio ? (
        <Bar
          label={t('studioWeddings')}
          value={`${nf.format(studio.used)} / ${nf.format(studio.included ?? 0)}`}
          pct={Math.min(100, Math.round(studio.ratio * 100))}
          color={LEVEL_COLOR[studio.level]}
          note={t('studioNote')}
        />
      ) : null}

      <Row
        label={t('activeWeddings')}
        value={nf.format(props.activeWeddings)}
        note={t('activeWeddingsNote')}
      />

      <Bar
        label={t('seats')}
        value={
          seats.unlimited
            ? `${nf.format(seats.used)} · ${t('unlimited')}`
            : `${nf.format(seats.used)} / ${nf.format(seats.included ?? 0)}`
        }
        pct={seats.unlimited ? 0 : Math.min(100, Math.round(seats.ratio * 100))}
        color={LEVEL_COLOR[seats.level]}
        hideBar={seats.unlimited}
      />

      <p className="text-xs text-[color:var(--color-muted-foreground)]">{t('guestsNote')}</p>
    </section>
  );
}

function Row({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="text-[color:var(--color-ink-700)]">{label}</span>
        <span className="font-mono text-[color:var(--color-foreground)] tabular-nums">{value}</span>
      </div>
      {note ? (
        <span className="font-mono text-[10px] text-[color:var(--color-muted-foreground)]">
          {note}
        </span>
      ) : null}
    </div>
  );
}

function Bar({
  label,
  value,
  pct,
  color,
  note,
  hideBar,
}: {
  label: string;
  value: string;
  pct: number;
  color: string;
  note?: string;
  hideBar?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="text-[color:var(--color-ink-700)]">{label}</span>
        <span className="font-mono text-[color:var(--color-foreground)] tabular-nums">{value}</span>
      </div>
      {hideBar ? null : (
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-[color:var(--color-surface-elevated)]"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={label}
        >
          <span
            className="block h-full rounded-full"
            style={{ width: `${pct}%`, background: color }}
          />
        </div>
      )}
      {note ? (
        <span className="font-mono text-[10px] text-[color:var(--color-muted-foreground)]">
          {note}
        </span>
      ) : null}
    </div>
  );
}
