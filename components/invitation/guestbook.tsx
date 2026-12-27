'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { Check, Loader2, PenLine } from 'lucide-react';
import type { GuestGuestbook } from '@/convex/lib/guestbook';
import { submitGuestbookAction } from '@/app/[locale]/i/[token]/actions';

const EYEBROW =
  'font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase';
const MAX = 400;

/**
 * Livre d'or : l'invité laisse un mot aux mariés, publié après leur validation.
 * Les messages déjà validés des autres invités sont affichés (prénom seulement).
 */
export function Guestbook({
  token,
  guestbook,
  demo = false,
}: {
  token: string;
  guestbook: GuestGuestbook;
  demo?: boolean;
}) {
  const t = useTranslations('Invitation');
  const [text, setText] = useState(guestbook.mine?.message ?? '');
  const [editing, setEditing] = useState(guestbook.mine === null);
  const [sent, setSent] = useState<'idle' | 'sent' | 'error'>('idle');
  const [pending, start] = useTransition();
  const mine = guestbook.mine;

  function send() {
    if (demo) {
      setSent('sent');
      setEditing(false);
      return;
    }
    start(async () => {
      const res = await submitGuestbookAction(token, text);
      setSent(res.ok ? 'sent' : 'error');
      if (res.ok) setEditing(false);
    });
  }

  return (
    <section
      id="wp-guestbook"
      data-wp-nav={t('navGuestbook')}
      data-testid="guest-guestbook"
      className="inv-suite-card paper-grain flex scroll-mt-20 flex-col gap-6 rounded-3xl border border-[color:var(--color-border)] bg-white p-8 shadow-[var(--shadow-soft)]"
    >
      <header className="flex flex-col items-center gap-2 text-center">
        <span className={EYEBROW}>{t('guestbookEyebrow')}</span>
        <p className="font-display text-xl text-balance italic">{t('guestbookTitle')}</p>
      </header>

      {guestbook.approved.length > 0 ? (
        <ul className="flex flex-col gap-4">
          {guestbook.approved.map((m, i) => (
            <li
              key={i}
              className="flex flex-col gap-1 border-l-2 border-[color:var(--invitation-accent)] pl-4"
            >
              <p className="text-sm break-words whitespace-pre-line">{m.message}</p>
              <span className="text-xs text-[color:var(--color-ink-500)]">{m.name}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {editing ? (
        <div className="flex flex-col gap-3">
          <label className="sr-only" htmlFor="guestbook-text">
            {t('guestbookTitle')}
          </label>
          <textarea
            id="guestbook-text"
            value={text}
            rows={3}
            maxLength={MAX}
            placeholder={t('guestbookPlaceholder')}
            onChange={(e) => {
              setText(e.target.value);
              setSent('idle');
            }}
            className="focus-ring w-full rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-[color:var(--color-ink-500)]">
              {text.length}/{MAX}
            </span>
            <button
              type="button"
              onClick={send}
              disabled={pending || text.trim().length === 0}
              className="focus-ring inline-flex items-center gap-2 rounded-full bg-[color:var(--invitation-accent)] px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {pending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <PenLine className="h-4 w-4" aria-hidden />
              )}
              {t('guestbookSend')}
            </button>
          </div>
          {sent === 'error' ? (
            <p role="alert" className="text-xs text-[color:var(--color-danger)]">
              {t('guestbookError')}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 text-center" role="status">
          <span className="inline-flex items-center gap-2 text-sm">
            <Check className="h-4 w-4 text-[color:var(--invitation-accent)]" aria-hidden />
            {mine?.status === 'approved' && sent !== 'sent'
              ? t('guestbookPublished')
              : t('guestbookPending')}
          </span>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="focus-ring text-xs underline underline-offset-4"
          >
            {t('guestbookEdit')}
          </button>
        </div>
      )}
    </section>
  );
}
