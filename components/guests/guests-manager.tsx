'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PhoneInput } from '@/components/auth/phone-input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';
import { GuestsCsvImport } from '@/components/guests/guests-csv-import';
import { GuestQr } from '@/components/invitation/guest-qr';
import { MomentPicker } from '@/components/guests/moment-picker';
import { invitedMoments, statusForMoment, type Moment } from '@/lib/rsvp/moments';
import { translateZodMessage } from '@/lib/validators/translate-zod';
import {
  addGuestAction,
  removeGuestAction,
  setGuestMomentsAction,
  updateGuestAction,
  type GuestActionResult,
} from '@/app/[locale]/(app)/events/[eventId]/guests/actions';

type RsvpStatus = 'pending' | 'attending' | 'declined' | 'maybe';

export interface GuestItem {
  _id: string;
  fullName: string;
  phone?: string;
  email?: string;
  category?: string;
  plusOnesAllowed: number;
  plusOnesNames?: string[];
  rsvpStatus: RsvpStatus;
  invitationSentAt?: number;
  invitationFailedAt?: number;
  dietaryRestrictions?: string;
  notes?: string;
  customAnswers?: Array<{ questionId: string; values: string[] }>;
  /** Moments auxquels l'invité est convié (absent = tous). */
  momentIds?: string[];
  momentRsvps?: Array<{ momentId: string; status: 'attending' | 'declined' | 'maybe' }>;
  qrCodeToken: string;
  createdAt: number;
  updatedAt: number;
}

interface Props {
  eventId: string;
  initialGuests: GuestItem[];
  /** Quota d'invitations de la formule (`events.maxGuests`) : borne l'import CSV. */
  maxGuests: number;
  /** Questions custom de l'event (id → libellé) pour afficher les réponses. */
  questions?: Array<{ id: string; label: string }>;
  /** Moments du mariage (2 ou plus) : active conviés / réponses par moment. */
  moments?: Moment[];
}

export function GuestsManager({
  eventId,
  initialGuests,
  maxGuests,
  questions = [],
  moments = [],
}: Props) {
  const t = useTranslations('Guests');
  const [guests, setGuests] = useState<GuestItem[]>(initialGuests);
  // Le serveur reste la source de vérité : après un import (ou tout revalidate),
  // la page renvoie une nouvelle liste et on la reprend (cf. « getDerivedStateFromProps »).
  const [seenInitial, setSeenInitial] = useState(initialGuests);
  if (initialGuests !== seenInitial) {
    setSeenInitial(initialGuests);
    setGuests(initialGuests);
  }
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const questionLabels = new Map(questions.map((q) => [q.id, q.label]));
  const multi = moments.length >= 2;
  const [selected, setSelected] = useState<Set<string>>(new Set());

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-semibold">{t('listTitle')}</h2>
        {formOpen || importOpen ? null : (
          <div className="flex items-center gap-2">
            <Button
              onClick={() => setImportOpen(true)}
              size="sm"
              variant="ghost"
              data-testid="open-guests-import"
            >
              {t('import.button')}
            </Button>
            <Button onClick={() => setFormOpen(true)} size="sm">
              {t('addGuest')}
            </Button>
          </div>
        )}
      </div>

      {importOpen ? (
        <GuestsCsvImport
          eventId={eventId}
          existing={guests}
          remaining={Math.max(0, maxGuests - guests.length)}
          onClose={() => setImportOpen(false)}
        />
      ) : null}

      {formOpen ? (
        <AddGuestForm
          eventId={eventId}
          moments={moments}
          onCancel={() => setFormOpen(false)}
          onAdded={(guest) => {
            setGuests((prev) => [guest, ...prev]);
            setFormOpen(false);
          }}
        />
      ) : null}

      {multi && guests.length > 0 ? <MomentsSummary guests={guests} moments={moments} /> : null}

      {multi && selected.size > 0 ? (
        <BulkMomentsBar
          eventId={eventId}
          moments={moments}
          guestIds={[...selected]}
          onDone={(momentIds) => {
            const all = momentIds.length === moments.length;
            setGuests((prev) =>
              prev.map((g) =>
                selected.has(g._id)
                  ? { ...g, momentIds: all ? undefined : momentIds, updatedAt: Date.now() }
                  : g,
              ),
            );
            setSelected(new Set());
          }}
          onClear={() => setSelected(new Set())}
        />
      ) : null}

      {guests.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[color:var(--color-border)] p-8 text-center text-sm text-[color:var(--color-muted)]">
          {t('empty')}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {guests.map((g) => (
            <GuestRow
              key={`${g._id}-${g.updatedAt}`}
              guest={g}
              eventId={eventId}
              questionLabels={questionLabels}
              moments={moments}
              checked={selected.has(g._id)}
              onToggle={
                multi
                  ? () =>
                      setSelected((prev) => {
                        const next = new Set(prev);
                        if (next.has(g._id)) next.delete(g._id);
                        else next.add(g._id);
                        return next;
                      })
                  : undefined
              }
              onRemoved={() => setGuests((prev) => prev.filter((x) => x._id !== g._id))}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

/** Réponses RSVP d'un invité (régime + questions custom) affichées sous le nom. */
function GuestAnswers({
  guest,
  questionLabels,
  dietaryLabel,
}: {
  guest: GuestItem;
  questionLabels: Map<string, string>;
  dietaryLabel: string;
}) {
  const answers = guest.customAnswers ?? [];
  const hasDietary = !!guest.dietaryRestrictions;
  if (!hasDietary && answers.length === 0) return null;
  return (
    <div className="mt-1.5 flex flex-col gap-1 text-xs text-[color:var(--color-muted)]">
      {hasDietary ? (
        <p>
          <span className="font-medium text-[color:var(--color-ink-700)]">{dietaryLabel} : </span>
          {guest.dietaryRestrictions}
        </p>
      ) : null}
      {answers.map((a) => {
        const label = questionLabels.get(a.questionId);
        if (!label || a.values.length === 0) return null;
        return (
          <p key={a.questionId}>
            <span className="font-medium text-[color:var(--color-ink-700)]">{label} : </span>
            {a.values.join(', ')}
          </p>
        );
      })}
    </div>
  );
}

function GuestRow({
  guest,
  eventId,
  questionLabels,
  moments,
  checked,
  onToggle,
  onRemoved,
}: {
  guest: GuestItem;
  eventId: string;
  questionLabels: Map<string, string>;
  moments: Moment[];
  checked: boolean;
  onToggle?: () => void;
  onRemoved: () => void;
}) {
  const t = useTranslations('Guests');
  const tCommon = useTranslations('Common');
  const [pending, startTransition] = useTransition();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [mode, setMode] = useState<'view' | 'edit' | 'link'>('view');
  const [shown, setShown] = useState<GuestItem>(guest);

  function handleRemove() {
    startTransition(async () => {
      const result = await removeGuestAction(guest._id, eventId);
      if (result.ok) {
        onRemoved();
      } else {
        setConfirmRemove(false);
      }
    });
  }

  return (
    <li
      data-testid="guest-row"
      className="flex flex-col gap-3 rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            {onToggle ? (
              <input
                type="checkbox"
                checked={checked}
                onChange={onToggle}
                aria-label={t('momentsSelectGuest', { name: shown.fullName })}
                className="accent-[color:var(--color-ink-900)]"
                data-testid="guest-select"
              />
            ) : null}
            <span className="font-medium">{shown.fullName}</span>
            <Badge variant={rsvpVariant(shown.rsvpStatus)}>{t(rsvpLabel(shown.rsvpStatus))}</Badge>
            {shown.plusOnesAllowed > 0 ? (
              <Badge variant="neutral">+{shown.plusOnesAllowed}</Badge>
            ) : null}
            {shown.invitationFailedAt && !shown.invitationSentAt ? (
              <Badge variant="destructive" data-testid="invitation-failed-badge">
                {t('invitationFailed')}
              </Badge>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-3 text-xs text-[color:var(--color-muted)]">
            {shown.phone ? <span>{shown.phone}</span> : null}
            {shown.email ? <span>{shown.email}</span> : null}
            {shown.category ? <span>• {shown.category}</span> : null}
          </div>
          {moments.length >= 2 ? <GuestMomentChips guest={shown} moments={moments} /> : null}
          <GuestAnswers
            guest={shown}
            questionLabels={questionLabels}
            dietaryLabel={t('answersDietary')}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {confirmRemove ? (
            <>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleRemove}
                disabled={pending}
                data-testid="confirm-remove"
              >
                {pending ? tCommon('loading') : tCommon('delete')}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmRemove(false)}
                disabled={pending}
              >
                {tCommon('cancel')}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setMode(mode === 'link' ? 'view' : 'link')}
                aria-expanded={mode === 'link'}
                data-testid="guest-link-toggle"
              >
                {t('inviteLink')}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setMode(mode === 'edit' ? 'view' : 'edit')}
                aria-expanded={mode === 'edit'}
                data-testid="edit-guest"
              >
                {t('editGuest')}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmRemove(true)}
                data-testid="remove-guest"
              >
                {tCommon('delete')}
              </Button>
            </>
          )}
        </div>
      </div>

      {mode === 'edit' ? (
        <EditGuestForm
          guest={shown}
          eventId={eventId}
          moments={moments}
          onCancel={() => setMode('view')}
          onSaved={(next) => {
            setShown(next);
            setMode('view');
          }}
        />
      ) : null}
      {mode === 'link' ? <InviteLinkPanel guest={shown} /> : null}
    </li>
  );
}

/** Lien d'invitation + QR d'un invité : à copier, ou à faire scanner. */
function InviteLinkPanel({ guest }: { guest: GuestItem }) {
  const t = useTranslations('Guests');
  const [copied, setCopied] = useState(false);
  // Pas de lien tant que l'invité n'a pas son vrai jeton (ligne provisoire).
  // Lien sans préfixe de langue : la langue de l'invité suit son navigateur.
  const ready = !guest.qrCodeToken.startsWith('tmp-');
  const url =
    typeof window === 'undefined' ? '' : `${window.location.origin}/i/${guest.qrCodeToken}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Presse-papiers refusé : le lien reste sélectionnable dans le champ.
    }
  }

  if (!ready) return <p className="text-xs text-[color:var(--color-muted)]">{t('linkPending')}</p>;
  return (
    <div
      className="flex flex-col gap-3 border-t border-[color:var(--color-border)] pt-3 sm:flex-row sm:items-center"
      data-testid="guest-link-panel"
    >
      <GuestQr
        value={guest.qrCodeToken}
        label={t('qrAlt', { name: guest.fullName })}
        className="h-28 w-28 flex-none rounded-lg border border-[color:var(--color-border)]"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Label htmlFor={`link-${guest._id}`}>{t('linkLabel')}</Label>
        <div className="flex gap-2">
          <Input
            id={`link-${guest._id}`}
            readOnly
            value={url}
            onFocus={(e) => e.currentTarget.select()}
          />
          <Button type="button" variant="ghost" size="sm" onClick={() => void copy()}>
            {copied ? t('linkCopied') : t('copyLink')}
          </Button>
        </div>
        <p className="text-xs text-[color:var(--color-muted)]">{t('linkHint')}</p>
      </div>
    </div>
  );
}

/** Modification d'un invité en place : corriger un numéro sans perdre son RSVP. */
function EditGuestForm({
  guest,
  eventId,
  moments,
  onCancel,
  onSaved,
}: {
  guest: GuestItem;
  eventId: string;
  moments: Moment[];
  onCancel: () => void;
  onSaved: (guest: GuestItem) => void;
}) {
  const t = useTranslations('Guests');
  const tCommon = useTranslations('Common');
  const tRoot = useTranslations();
  const [pending, startTransition] = useTransition();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});
  const [error, setError] = useState<string | null>(null);
  const multi = moments.length >= 2;
  const [picked, setPicked] = useState<string[]>(guest.momentIds ?? moments.map((m) => m.id));

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (multi && picked.length === 0) return;
    const formData = new FormData(e.currentTarget);
    setError(null);
    setFieldErrors({});
    startTransition(async () => {
      const result = await updateGuestAction(guest._id, eventId, formData);
      const momentsChanged =
        multi &&
        [...picked].sort().join() !==
          [...(guest.momentIds ?? moments.map((m) => m.id))].sort().join();
      if (result.ok && momentsChanged) {
        const res = await setGuestMomentsAction(eventId, [guest._id], picked);
        if (!res.ok) {
          setError(t('errors.updateFailed'));
          return;
        }
      }
      if (result.ok) {
        const text = (k: string) => ((formData.get(k) as string | null) ?? '').trim();
        const plusOnes = Number.parseInt(text('plusOnesAllowed'), 10);
        onSaved({
          ...guest,
          fullName: text('fullName') || guest.fullName,
          phone: text('phone') || undefined,
          email: text('email').toLowerCase() || undefined,
          category: text('category') || undefined,
          plusOnesAllowed: Number.isFinite(plusOnes) ? plusOnes : guest.plusOnesAllowed,
          notes: text('notes') || undefined,
          ...(multi ? { momentIds: picked.length === moments.length ? undefined : picked } : {}),
        });
        return;
      }
      if (result.fieldErrors) {
        const flat: Record<string, string | undefined> = {};
        for (const [k, v] of Object.entries(result.fieldErrors)) {
          if (v && v.length > 0) flat[k] = translateZodMessage(v[0], tRoot);
        }
        setFieldErrors(flat);
        return;
      }
      setError(t('errors.updateFailed'));
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-4 border-t border-[color:var(--color-border)] pt-4"
      data-testid="edit-guest-form"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          label={t('fullNameLabel')}
          id={`edit-fullName-${guest._id}`}
          name="fullName"
          required
          defaultValue={guest.fullName}
          error={fieldErrors.fullName}
        />
        <div className="flex flex-col gap-2">
          <Label htmlFor={`edit-phone-${guest._id}`}>{t('phoneLabel')}</Label>
          <PhoneInput
            id={`edit-phone-${guest._id}`}
            name="phone"
            defaultValue={guest.phone}
            error={fieldErrors.phone}
          />
        </div>
        <Field
          label={t('emailLabel')}
          id={`edit-email-${guest._id}`}
          name="email"
          type="email"
          defaultValue={guest.email}
          error={fieldErrors.email}
        />
        <Field
          label={t('categoryLabel')}
          id={`edit-category-${guest._id}`}
          name="category"
          defaultValue={guest.category}
          error={fieldErrors.category}
        />
        <div className="flex flex-col gap-2">
          <Label htmlFor={`edit-plus-${guest._id}`}>{t('plusOnesLabel')}</Label>
          <Input
            id={`edit-plus-${guest._id}`}
            name="plusOnesAllowed"
            type="number"
            min={0}
            max={10}
            defaultValue={guest.plusOnesAllowed}
            aria-invalid={!!fieldErrors.plusOnesAllowed}
          />
          {fieldErrors.plusOnesAllowed ? (
            <p className="text-xs text-[color:var(--color-danger-text,var(--color-danger))]">
              {fieldErrors.plusOnesAllowed}
            </p>
          ) : null}
        </div>
        <Field
          label={t('notesLabel')}
          id={`edit-notes-${guest._id}`}
          name="notes"
          defaultValue={guest.notes}
          error={fieldErrors.notes}
        />
      </div>
      {multi ? (
        <MomentPicker
          moments={moments}
          value={picked}
          onChange={setPicked}
          idPrefix={`edit-moment-${guest._id}`}
        />
      ) : null}
      {error ? (
        <p
          role="alert"
          className="text-sm text-[color:var(--color-danger-text,var(--color-danger))]"
        >
          {error}
        </p>
      ) : null}
      <div className="flex items-center justify-end gap-3">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={pending}>
          {tCommon('cancel')}
        </Button>
        <Button type="submit" size="sm" disabled={pending} data-testid="save-guest">
          {pending ? tCommon('loading') : tCommon('save')}
        </Button>
      </div>
    </form>
  );
}

function AddGuestForm({
  eventId,
  moments,
  onCancel,
  onAdded,
}: {
  eventId: string;
  moments: Moment[];
  onCancel: () => void;
  onAdded: (guest: GuestItem) => void;
}) {
  const t = useTranslations('Guests');
  const tCommon = useTranslations('Common');
  const tRoot = useTranslations();
  const [pending, startTransition] = useTransition();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});
  const [error, setError] = useState<string | null>(null);
  const multi = moments.length >= 2;
  const [picked, setPicked] = useState<string[]>(moments.map((m) => m.id));

  // `onSubmit` + FormData (et non `<form action>`) : React 19 vide le formulaire
  // après toute action, même en erreur (INT-008). Ici les saisies restent, seul
  // le champ fautif est signalé.
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (multi && picked.length === 0) return;
    const formData = new FormData(e.currentTarget);
    setError(null);
    setFieldErrors({});
    startTransition(async () => {
      const fullName = (formData.get('fullName') as string | null) ?? '';
      const phone = (formData.get('phone') as string | null) ?? '';
      const email = (formData.get('email') as string | null) ?? '';
      const category = (formData.get('category') as string | null) ?? '';
      const plusOnes = Number.parseInt(
        (formData.get('plusOnesAllowed') as string | null) ?? '0',
        10,
      );

      const result: GuestActionResult = await addGuestAction(eventId, formData);
      const partial = multi && picked.length < moments.length;
      if (result.ok && partial && result.id) {
        await setGuestMomentsAction(eventId, [result.id], picked);
      }
      if (result.ok) {
        onAdded({
          _id: result.id ?? `tmp-${Date.now()}`,
          ...(partial ? { momentIds: picked } : {}),
          fullName: fullName.trim(),
          phone: phone.trim() || undefined,
          email: email.trim().toLowerCase() || undefined,
          category: category.trim() || undefined,
          plusOnesAllowed: Number.isFinite(plusOnes) ? plusOnes : 0,
          rsvpStatus: 'pending',
          qrCodeToken: result.qrCodeToken ?? `tmp-${Date.now()}`,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
        return;
      }
      if (result.fieldErrors) {
        const flat: Record<string, string | undefined> = {};
        for (const [k, v] of Object.entries(result.fieldErrors)) {
          if (v && v.length > 0) flat[k] = translateZodMessage(v[0], tRoot);
        }
        setFieldErrors(flat);
        return;
      }
      if (result.error === 'INVITATION_LIMIT_REACHED') {
        setError(t('errors.limitReached'));
        return;
      }
      if (result.error === 'DUPLICATE_GUEST') {
        setError(t('errors.duplicate'));
        return;
      }
      setError(t('errors.submit'));
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-4 rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5"
      data-testid="add-guest-form"
    >
      <h3 className="font-display text-lg font-semibold">{t('addGuest')}</h3>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          label={t('fullNameLabel')}
          id="fullName"
          name="fullName"
          required
          error={fieldErrors.fullName}
          placeholder={t('fullNamePlaceholder')}
        />
        <div className="flex flex-col gap-2">
          <Label htmlFor="phone">{t('phoneLabel')}</Label>
          <PhoneInput id="phone" name="phone" error={fieldErrors.phone} />
        </div>
        <Field
          label={t('emailLabel')}
          id="email"
          name="email"
          type="email"
          placeholder={t('emailPlaceholder')}
          error={fieldErrors.email}
        />
        <Field
          label={t('categoryLabel')}
          id="category"
          name="category"
          placeholder={t('categoryPlaceholder')}
          error={fieldErrors.category}
        />
        <div className="flex flex-col gap-2">
          <Label htmlFor="plusOnesAllowed">{t('plusOnesLabel')}</Label>
          <Input
            id="plusOnesAllowed"
            name="plusOnesAllowed"
            type="number"
            min={0}
            max={10}
            defaultValue={0}
            aria-invalid={!!fieldErrors.plusOnesAllowed}
          />
          {fieldErrors.plusOnesAllowed ? (
            <p className="text-xs text-[color:var(--color-danger-text,var(--color-danger))]">
              {fieldErrors.plusOnesAllowed}
            </p>
          ) : null}
        </div>
        <Field
          label={t('notesLabel')}
          id="notes"
          name="notes"
          placeholder={t('notesPlaceholder')}
          error={fieldErrors.notes}
        />
      </div>

      {multi ? (
        <MomentPicker moments={moments} value={picked} onChange={setPicked} idPrefix="add-moment" />
      ) : null}

      {error ? (
        <p
          id="add-guest-error"
          role="alert"
          className="text-sm text-[color:var(--color-danger-text,var(--color-danger))]"
        >
          {error}
        </p>
      ) : null}

      <div className="flex items-center justify-end gap-3">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          {tCommon('cancel')}
        </Button>
        <Button type="submit" disabled={pending} data-testid="submit-guest">
          {pending ? t('adding') : t('addGuest')}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  id,
  name,
  type = 'text',
  placeholder,
  required,
  error,
  defaultValue,
}: {
  label: string;
  id: string;
  name: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
  error?: string;
  defaultValue?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-2')}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={name}
        type={type}
        placeholder={placeholder}
        required={required}
        defaultValue={defaultValue}
        aria-invalid={!!error}
      />
      {error ? (
        <p className="text-xs text-[color:var(--color-danger-text,var(--color-danger))]">{error}</p>
      ) : null}
    </div>
  );
}

function rsvpVariant(status: RsvpStatus): 'primary' | 'accent' | 'destructive' | 'neutral' {
  if (status === 'attending') return 'accent';
  if (status === 'declined') return 'destructive';
  if (status === 'maybe') return 'primary';
  return 'neutral';
}

function rsvpLabel(
  status: RsvpStatus,
): 'rsvpPending' | 'rsvpAttending' | 'rsvpDeclined' | 'rsvpMaybe' {
  if (status === 'attending') return 'rsvpAttending';
  if (status === 'declined') return 'rsvpDeclined';
  if (status === 'maybe') return 'rsvpMaybe';
  return 'rsvpPending';
}

const STATUS_GLYPH: Record<string, string> = {
  attending: '✓',
  declined: '✕',
  maybe: '?',
  pending: '…',
};

/** Pastilles par moment : réponse de l'invité à chacun de ses moments. */
function GuestMomentChips({ guest, moments }: { guest: GuestItem; moments: Moment[] }) {
  const t = useTranslations('Guests');
  const invited = invitedMoments(moments, guest.momentIds);
  return (
    <ul className="mt-1 flex flex-wrap gap-1.5" data-testid="guest-moment-chips">
      {invited.map((m) => {
        const status = statusForMoment(guest, moments, m.id) ?? 'pending';
        return (
          <li key={m.id}>
            <Badge variant={rsvpVariant(status)}>
              <span aria-hidden>{STATUS_GLYPH[status]} </span>
              {m.label}
              <span className="sr-only"> — {t(rsvpLabel(status))}</span>
            </Badge>
          </li>
        );
      })}
    </ul>
  );
}

/** Compteurs par moment : qui vient à quoi, parmi les conviés. */
function MomentsSummary({ guests, moments }: { guests: GuestItem[]; moments: Moment[] }) {
  const t = useTranslations('Guests');
  return (
    <ul
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
      data-testid="moments-summary"
    >
      {moments.map((m) => {
        let attending = 0;
        let pending = 0;
        let invited = 0;
        for (const g of guests) {
          const s = statusForMoment(g, moments, m.id);
          if (s === null) continue;
          invited += 1;
          if (s === 'attending') attending += 1 + (g.plusOnesNames?.length ?? 0);
          else if (s === 'pending') pending += 1;
        }
        return (
          <li
            key={m.id}
            className="flex flex-col gap-1 rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3"
          >
            <span className="text-sm font-medium text-[color:var(--color-ink-900)]">{m.label}</span>
            <span className="font-display text-2xl text-[color:var(--color-ink-900)]">
              {attending}
            </span>
            <span className="text-xs text-[color:var(--color-ink-500)]">
              {t('momentsCounts', { invited, pending })}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Barre d'action sur la sélection : convier plusieurs invités aux mêmes moments. */
function BulkMomentsBar({
  eventId,
  moments,
  guestIds,
  onDone,
  onClear,
}: {
  eventId: string;
  moments: Moment[];
  guestIds: string[];
  onDone: (momentIds: string[]) => void;
  onClear: () => void;
}) {
  const t = useTranslations('Guests');
  const tCommon = useTranslations('Common');
  const [picked, setPicked] = useState<string[]>(moments.map((m) => m.id));
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function apply() {
    if (picked.length === 0) return;
    setError(null);
    startTransition(async () => {
      const res = await setGuestMomentsAction(eventId, guestIds, picked);
      if (res.ok) onDone(picked);
      else setError(t('errors.updateFailed'));
    });
  }

  return (
    <div
      className="flex flex-col gap-3 rounded-xl border border-[color:var(--color-border-strong)] bg-[color:var(--color-ivory-100)] p-4"
      data-testid="moments-bulk-bar"
    >
      <p className="text-sm font-medium">{t('momentsBulkTitle', { count: guestIds.length })}</p>
      <MomentPicker moments={moments} value={picked} onChange={setPicked} idPrefix="bulk-moment" />
      {error ? (
        <p
          role="alert"
          className="text-xs text-[color:var(--color-danger-text,var(--color-danger))]"
        >
          {error}
        </p>
      ) : null}
      <div className="flex items-center gap-3">
        <Button size="sm" onClick={apply} disabled={pending || picked.length === 0}>
          {pending ? tCommon('loading') : t('momentsBulkApply')}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClear} disabled={pending}>
          {tCommon('cancel')}
        </Button>
      </div>
    </div>
  );
}
