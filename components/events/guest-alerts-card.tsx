'use client';

import { useEffect, useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  guestAlertStatusAction,
  sendGuestAlertAction,
  type GuestAlertStatus,
} from '@/app/[locale]/(app)/events/actions';

type Kind = 'seating' | 'announcement';

/**
 * « Prévenir les invités » : envoie à la main, aux invités présents, une alerte
 * « plan de table disponible » ou « nouvelle annonce ». Le quota de messages
 * WhatsApp/SMS par formule est affiché ; au-delà, l'alerte part par email.
 */
export function GuestAlertsCard({
  eventId,
  canSeating,
  canAnnouncement,
}: {
  eventId: string;
  /** Plan de table partagé ET enregistré. */
  canSeating: boolean;
  /** Annonce renseignée ET enregistrée. */
  canAnnouncement: boolean;
}) {
  const t = useTranslations('GuestAlerts');
  const locale = useLocale();
  const [status, setStatus] = useState<GuestAlertStatus | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [now] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    void guestAlertStatusAction(eventId).then((res) => {
      if (!cancelled && res.ok) setStatus(res.status);
    });
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  function send(kind: Kind) {
    setMessage(null);
    startTransition(async () => {
      const res = await sendGuestAlertAction(eventId, kind);
      if (res.ok) {
        const total = res.whatsapp + res.sms + res.email;
        setMessage(
          total === 0
            ? t('noneSent')
            : t('sent', { total, messages: res.whatsapp + res.sms, emails: res.email }),
        );
        const next = await guestAlertStatusAction(eventId);
        if (next.ok) setStatus(next.status);
      } else {
        setMessage(
          res.error === 'TOO_SOON'
            ? t('errors.tooSoon')
            : res.error === 'NOTHING_TO_ALERT'
              ? t('errors.nothing')
              : res.error === 'EVENT_NOT_PUBLISHED'
                ? t('errors.notPublished')
                : t('errors.unknown'),
        );
      }
    });
  }

  const fmt = (ms: number | null) =>
    ms
      ? new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(ms)
      : null;

  const row = (kind: Kind, enabled: boolean, nextAt: number | null | undefined) => {
    const wait = nextAt && nextAt > now ? fmt(nextAt) : null;
    return (
      <div className="flex flex-col gap-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!enabled || pending || Boolean(wait)}
          onClick={() => send(kind)}
          data-testid={`guest-alert-${kind}`}
        >
          {t(kind === 'seating' ? 'sendSeating' : 'sendAnnouncement')}
        </Button>
        {!enabled ? (
          <p className="text-xs text-[color:var(--color-ink-500)]">
            {t(kind === 'seating' ? 'needSeating' : 'needAnnouncement')}
          </p>
        ) : wait ? (
          <p className="text-xs text-[color:var(--color-ink-500)]">
            {t('nextAllowed', { date: wait })}
          </p>
        ) : null}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[color:var(--color-border)] p-5">
      <h3 className="text-base font-medium">{t('title')}</h3>
      <p className="text-sm text-[color:var(--color-ink-500)]">{t('hint')}</p>
      {status ? (
        <p className="text-xs text-[color:var(--color-ink-500)]">
          {status.quota === 0
            ? t('quotaEmailOnly')
            : t('quota', { remaining: status.remaining, quota: status.quota })}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-4">
        {row('seating', canSeating, status?.seatingNextAllowedAt)}
        {row('announcement', canAnnouncement, status?.announcementNextAllowedAt)}
      </div>
      {message ? (
        <p role="status" className="text-sm">
          {message}
        </p>
      ) : null}
    </div>
  );
}
