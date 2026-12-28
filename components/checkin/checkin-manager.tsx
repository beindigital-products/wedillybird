'use client';

import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations, useLocale } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { CameraProblem } from '@/components/checkin/qr-scanner';
import { statusForMoment, type Moment } from '@/lib/rsvp/moments';
import { cn } from '@/lib/cn';
import {
  checkInByTokenAction,
  undoCheckInAction,
  type CheckInResult,
} from '@/app/[locale]/(app)/events/[eventId]/check-in/actions';
import {
  cacheGuestsForEvent,
  findGuestByToken,
  getCacheMeta,
  markCachedCheckedIn,
} from '@/lib/offline/guests-db';
import { countPendingCheckIns, drainPendingCheckIns, enqueueCheckIn } from '@/lib/checkin/queue';

const QrScanner = dynamic(() => import('./qr-scanner').then((m) => m.QrScanner), {
  ssr: false,
});

type ToastStatus = 'success' | 'already' | 'error' | 'offline';

interface Toast {
  id: string;
  status: ToastStatus;
  guestName: string;
  guestId?: string;
  plusOnesAllowed: number;
  timestamp: number;
  momentId?: string;
  /** Pointé à un moment auquel l'invité n'est pas convié. */
  notInvited?: boolean;
}

interface GuestForCheckIn {
  _id: string;
  fullName: string;
  category?: string;
  plusOnesAllowed: number;
  rsvpStatus: 'pending' | 'attending' | 'declined' | 'maybe';
  qrCodeToken: string;
  checkedInAt?: number;
  momentIds?: string[];
  momentRsvps?: Array<{ momentId: string; status: 'attending' | 'declined' | 'maybe' }>;
  momentCheckIns?: Array<{ momentId: string; at: number }>;
}

interface Props {
  eventId: string;
  initialGuests: GuestForCheckIn[];
  /** Moments du mariage (2 ou plus) : le pointage se fait moment par moment. */
  moments?: Moment[];
}

/** Minuscules sans accents, pour comparer « Élodie » et « elodie ». */
function foldText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const UNDO_WINDOW_MS = 30_000;
const COOLDOWN_MS = 2_000;

export function CheckInManager({ eventId, initialGuests, moments = [] }: Props) {
  const t = useTranslations('Checkin');
  const locale = useLocale();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [paused, setPaused] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [manualInput, setManualInput] = useState('');
  const [cameraProblem, setCameraProblem] = useState<CameraProblem | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());
  const [pending, startTransition] = useTransition();
  const [pendingQueueCount, setPendingQueueCount] = useState(0);
  const [queueSyncedAt, setQueueSyncedAt] = useState<number | null>(null);
  const [queueSyncedCount, setQueueSyncedCount] = useState<number | null>(null);
  const multi = moments.length >= 2;
  const [momentId, setMomentId] = useState<string | undefined>(multi ? moments[0]!.id : undefined);
  // Arrivées pointées pendant cette session, par moment (en plus de celles déjà en base).
  const [scannedNow, setScannedNow] = useState<Set<string>>(new Set());
  const draining = useRef(false);
  const lastScannedRef = useRef<{ token: string; at: number } | null>(null);

  const refreshQueueCount = useCallback(async () => {
    try {
      const count = await countPendingCheckIns(eventId);
      setPendingQueueCount(count);
    } catch {
      // ignore (Dexie indisponible côté SSR ou storage refusé)
    }
  }, [eventId]);

  const drainQueue = useCallback(async () => {
    if (draining.current) return;
    draining.current = true;
    try {
      const result = await drainPendingCheckIns(eventId);
      if (result.synced > 0) {
        setQueueSyncedAt(Date.now());
        setQueueSyncedCount(result.synced);
      }
      await refreshQueueCount();
    } catch {
      // silencieux : on retentera au prochain online ou au prochain scan online
    } finally {
      draining.current = false;
    }
  }, [eventId, refreshQueueCount]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    // Le cache hors-ligne est un confort, pas une dépendance : IndexedDB peut
    // être indisponible (navigation privée, quota atteint, stockage désactivé
    // par l'utilisateur) et le scan doit continuer de fonctionner en ligne.
    // Sans `catch`, cet échec remontait en rejet de promesse NON GÉRÉ ; sans
    // `cancelled`, un démontage pendant l'écriture déclenchait un setState sur
    // un composant disparu. Le `drainQueue` juste au-dessus applique déjà la
    // même règle.
    let cancelled = false;
    (async () => {
      try {
        await cacheGuestsForEvent(eventId, initialGuests);
        const meta = await getCacheMeta(eventId);
        if (!cancelled && meta) setLastSyncedAt(meta.lastSyncedAt);
      } catch {
        // pas de cache : on reste sur les données rendues par le serveur
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId, initialGuests]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const update = () => {
      const next = navigator.onLine;
      setIsOnline(next);
      if (next) void drainQueue();
    };
    // Initial check + queue count différés via microtask pour éviter de
    // déclencher setState dans le body de l'effect (cascading renders).
    const init = window.setTimeout(() => {
      update();
      void refreshQueueCount();
    }, 0);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.clearTimeout(init);
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, [drainQueue, refreshQueueCount]);

  const pushToast = useCallback((toast: Toast) => {
    setToasts((prev) => [toast, ...prev].slice(0, 5));
  }, []);

  const handleResult = useCallback(
    (result: CheckInResult, token: string) => {
      if (result.ok) {
        const toast: Toast = {
          id: `${token}-${Date.now()}`,
          status: result.alreadyCheckedIn ? 'already' : 'success',
          guestName: result.guest.fullName,
          guestId: result.guest._id,
          plusOnesAllowed: result.guest.plusOnesAllowed,
          timestamp: result.checkedInAt,
          momentId,
          notInvited: result.notInvited,
        };
        pushToast(toast);
        if (momentId) setScannedNow((prev) => new Set(prev).add(`${result.guest._id}|${momentId}`));
        void markCachedCheckedIn(eventId, token, result.checkedInAt);
        return;
      }
      pushToast({
        id: `${token}-err-${Date.now()}`,
        status: 'error',
        guestName: result.error === 'GUEST_NOT_FOUND' ? t('unknownGuest') : t('errorGeneric'),
        plusOnesAllowed: 0,
        timestamp: Date.now(),
      });
    },
    [eventId, momentId, pushToast, t],
  );

  const handleOfflineScan = useCallback(
    async (token: string) => {
      const cached = await findGuestByToken(eventId, token);
      if (!cached) {
        pushToast({
          id: `${token}-offline-404-${Date.now()}`,
          status: 'offline',
          guestName: t('unknownGuestOffline'),
          plusOnesAllowed: 0,
          timestamp: Date.now(),
        });
        return;
      }
      const scannedAt = Date.now();
      try {
        await enqueueCheckIn({ eventId, token, scannedAt, ...(momentId ? { momentId } : {}) });
        if (momentId) setScannedNow((prev) => new Set(prev).add(`${cached._id}|${momentId}`));
        await markCachedCheckedIn(eventId, token, scannedAt);
        await refreshQueueCount();
      } catch {
        // On affiche le toast quand même : l'opérateur a la trace visuelle même
        // si la persistance Dexie échoue (storage plein, mode privé bloquant).
      }
      pushToast({
        id: `${token}-offline-${scannedAt}`,
        status: 'offline',
        guestName: cached.fullName,
        plusOnesAllowed: cached.plusOnesAllowed,
        timestamp: scannedAt,
      });
    },
    [eventId, momentId, pushToast, refreshQueueCount, t],
  );

  const submit = useCallback(
    (token: string) => {
      const now = Date.now();
      const last = lastScannedRef.current;
      if (last && last.token === token && now - last.at < COOLDOWN_MS) return;
      lastScannedRef.current = { token, at: now };

      setPaused(true);
      setTimeout(() => setPaused(false), COOLDOWN_MS);

      if (!navigator.onLine) {
        void handleOfflineScan(token);
        return;
      }

      startTransition(async () => {
        const result = await checkInByTokenAction(eventId, token, momentId);
        handleResult(result, token);
      });
    },
    [eventId, momentId, handleOfflineScan, handleResult],
  );

  // Repli saisie manuelle : le code OU le nom de l'invité (liste déjà en cache).
  const nameMatches = (() => {
    const q = foldText(manualInput);
    if (q.length < 2) return [];
    return initialGuests.filter((g) => foldText(g.fullName).includes(q)).slice(0, 6);
  })();

  function onManualSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const token = manualInput.trim();
    if (!token) return;
    // Un seul invité correspond au nom saisi : on le valide directement.
    submit(nameMatches.length === 1 ? nameMatches[0]!.qrCodeToken : token);
    setManualInput('');
  }

  /** L'invité est-il déjà pointé (à ce moment, en mode multi-moments) ? */
  function arrivedAt(g: GuestForCheckIn): boolean {
    if (!momentId) return Boolean(g.checkedInAt);
    return (
      Boolean(g.momentCheckIns?.some((c) => c.momentId === momentId)) ||
      scannedNow.has(`${g._id}|${momentId}`)
    );
  }

  // Arrivés / attendus par moment (attendus = présents ou peut-être, conviés au moment).
  const momentCounts: Record<string, { arrived: number; expected: number }> = {};
  for (const m of moments) {
    let arrived = 0;
    let expected = 0;
    for (const g of initialGuests) {
      const s = statusForMoment(g, moments, m.id);
      if (s === 'attending' || s === 'maybe') expected += 1;
      if (
        g.momentCheckIns?.some((c) => c.momentId === m.id) ||
        scannedNow.has(`${g._id}|${m.id}`)
      ) {
        arrived += 1;
      }
    }
    momentCounts[m.id] = { arrived, expected };
  }

  function handleUndo(toast: Toast) {
    if (!toast.guestId) return;
    startTransition(async () => {
      const result = await undoCheckInAction(eventId, toast.guestId!, toast.momentId);
      if (result.ok) {
        if (toast.momentId) {
          setScannedNow((prev) => {
            const next = new Set(prev);
            next.delete(`${toast.guestId}|${toast.momentId}`);
            return next;
          });
        }
        setToasts((prev) => prev.filter((x) => x.id !== toast.id));
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[color:var(--color-muted)]">
        <span data-testid="connection-status">
          {isOnline ? t('online') : t('offline')} ·{' '}
          {lastSyncedAt
            ? t('lastSync', {
                time: new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(
                  new Date(lastSyncedAt),
                ),
              })
            : t('neverSynced')}
        </span>
        <span>{t('guestsCached', { count: initialGuests.length })}</span>
      </div>

      {pendingQueueCount > 0 ? (
        <div
          className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3 text-xs"
          data-testid="pending-queue-badge"
          data-count={pendingQueueCount}
        >
          <span>{t('pendingQueue', { count: pendingQueueCount })}</span>
          {isOnline ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void drainQueue()}
              data-testid="pending-queue-sync"
            >
              {t('pendingQueueSyncNow')}
            </Button>
          ) : null}
        </div>
      ) : null}

      {queueSyncedCount && queueSyncedAt && now - queueSyncedAt < 6_000 ? (
        <div
          className="rounded-xl border border-[color:var(--color-accent)] bg-[color:var(--color-surface)] p-3 text-xs"
          data-testid="pending-queue-synced"
        >
          {t('pendingQueueSynced', { count: queueSyncedCount })}
        </div>
      ) : null}

      {multi ? (
        <MomentTabs
          moments={moments}
          value={momentId}
          onChange={setMomentId}
          counts={momentCounts}
        />
      ) : null}

      <QrScanner onScan={submit} paused={paused || pending} onUnavailable={setCameraProblem} />

      <form onSubmit={onManualSubmit} className="flex flex-col gap-2" data-testid="manual-form">
        <label
          htmlFor="manual-token"
          className={
            cameraProblem
              ? 'text-sm font-medium text-[color:var(--color-ink-900)]'
              : 'text-xs text-[color:var(--color-muted)]'
          }
        >
          {t('manualLabel')}
        </label>
        <div className="flex gap-2">
          <Input
            id="manual-token"
            placeholder={t('manualPlaceholder')}
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            autoComplete="off"
            data-testid="manual-token"
          />
          <Button type="submit" variant="ghost" disabled={pending} data-testid="manual-submit">
            {t('manualSubmit')}
          </Button>
        </div>
        {nameMatches.length > 0 ? (
          <ul className="flex flex-col gap-1" data-testid="manual-matches">
            {nameMatches.map((g) => (
              <li key={g._id}>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    submit(g.qrCodeToken);
                    setManualInput('');
                  }}
                  className="focus-ring flex w-full items-center justify-between gap-3 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-left text-sm hover:bg-[color:var(--color-ivory-100)]"
                >
                  <span className="font-medium">{g.fullName}</span>
                  <span className="text-xs text-[color:var(--color-muted)]">
                    {arrivedAt(g) ? t('matchAlready') : (g.category ?? t('matchValidate'))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </form>

      <ul className="flex flex-col gap-2" data-testid="toast-list">
        {toasts.map((toast) => {
          const undoable =
            toast.status === 'success' && toast.guestId && now - toast.timestamp < UNDO_WINDOW_MS;
          return (
            <li
              key={toast.id}
              className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-sm ${
                toast.status === 'success'
                  ? 'border-[color:var(--color-accent)] bg-[color:var(--color-surface)]'
                  : toast.status === 'already'
                    ? 'border-[color:var(--color-border)] bg-[color:var(--color-surface)]'
                    : toast.status === 'offline'
                      ? 'border-dashed border-[color:var(--color-border)] bg-[color:var(--color-surface)]'
                      : 'border-[color:var(--color-destructive)] bg-[color:var(--color-surface)]'
              }`}
              data-testid="toast"
              data-status={toast.status}
            >
              <div className="flex flex-col">
                <span className="font-medium">{toast.guestName}</span>
                <span className="text-xs text-[color:var(--color-muted)]">
                  {toast.notInvited ? `${t('toastNotInvited')} · ` : ''}
                  {toast.status === 'success' && t('toastSuccess')}
                  {toast.status === 'already' && t('toastAlready')}
                  {toast.status === 'offline' && t('toastOffline')}
                  {toast.status === 'error' && t('toastError')}
                  {toast.plusOnesAllowed > 0 ? ` · +${toast.plusOnesAllowed}` : ''}
                </span>
              </div>
              {undoable ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleUndo(toast)}
                  data-testid="undo-check-in"
                >
                  {t('undo')}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Choix du moment pointé : un onglet par moment, avec arrivés / attendus. */
function MomentTabs({
  moments,
  value,
  onChange,
  counts,
}: {
  moments: Moment[];
  value: string | undefined;
  onChange: (id: string) => void;
  counts: Record<string, { arrived: number; expected: number }>;
}) {
  const t = useTranslations('Checkin');
  return (
    <div
      role="tablist"
      aria-label={t('momentsLabel')}
      className="flex flex-wrap gap-2"
      data-testid="checkin-moments"
    >
      {moments.map((m) => {
        const on = m.id === value;
        const c = counts[m.id];
        return (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(m.id)}
            data-testid={`checkin-moment-${m.id}`}
            className={cn(
              'focus-ring flex flex-col items-start rounded-xl border px-4 py-2 text-left text-sm transition-colors',
              on
                ? 'border-[color:var(--color-ink-900)] bg-[color:var(--color-ivory-100)]'
                : 'border-[color:var(--color-border)] text-[color:var(--color-ink-500)]',
            )}
          >
            <span className="font-medium text-[color:var(--color-ink-900)]">{m.label}</span>
            {c ? (
              <span className="text-xs">
                {t('momentArrivals', { arrived: c.arrived, expected: c.expected })}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
