'use client';

import { useRef, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { GuestAlertsCard } from '@/components/events/guest-alerts-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/cn';
import { compressForUpload, isAllowedContentType, MAX_UPLOAD_BYTES } from '@/lib/photos/compress';
import {
  MAX_COLORS,
  MAX_CONTACTS,
  MAX_FAQ,
  MAX_LODGINGS,
  SECTION_IDS,
  resolveSectionOrder,
  type InvitationSections,
  type SectionId,
} from '@/convex/lib/invitationSections';
import {
  createEventGalleryUploadUrlAction,
  moderateGuestbookAction,
  setInvitationGalleryAction,
  setInvitationSectionsAction,
} from '@/app/[locale]/(app)/events/actions';

interface GuestbookEntry {
  _id: string;
  authorName: string;
  message: string;
  status: 'pending' | 'approved';
}

interface EditorPhoto {
  s3Key: string;
  url: string;
  width?: number;
  height?: number;
}

const TEXTAREA =
  'focus-ring flex w-full rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm text-[color:var(--color-foreground)] placeholder:text-[color:var(--color-muted-foreground)]';

/** Ordre complet (visibles puis masquées) pour l'édition. */
function fullOrder(s: InvitationSections | null): SectionId[] {
  const visible = resolveSectionOrder(s);
  return [...visible, ...SECTION_IDS.filter((id) => !visible.includes(id))];
}

/**
 * Éditeur de la « page de mariage » vue par les invités : annonce, plan de
 * table partagé, galerie photos, histoire, tenue, hébergements, cadeaux, FAQ,
 * contacts, avec choix des rubriques affichées et de leur ordre. Le programme
 * et la musique restent dans le formulaire ci-dessus. Formulaire autonome :
 * les textes s'enregistrent d'un coup, la galerie à chaque ajout / retrait.
 */
export function WeddingPageEditor({
  eventId,
  initialSections,
  initialGallery,
  maxPhotos,
  guestSeating,
  unplacedCount,
  scheduleCount,
  upgradeHref,
  initialGuestbook,
}: {
  eventId: string;
  initialSections: InvitationSections | null;
  initialGallery: EditorPhoto[];
  maxPhotos: number;
  /** Plan de table partageable (formule Signature et au-dessus). */
  guestSeating: boolean;
  /** Invités confirmés sans table. */
  unplacedCount: number;
  scheduleCount: number;
  upgradeHref: string;
  initialGuestbook: GuestbookEntry[];
}) {
  const t = useTranslations('InvitationContent');
  const [draft, setDraft] = useState<InvitationSections>(initialSections ?? {});
  const [order, setOrder] = useState<SectionId[]>(() => fullOrder(initialSections));
  const [hidden, setHidden] = useState<Set<string>>(new Set(initialSections?.hidden ?? []));
  const [open, setOpen] = useState<SectionId | null>(null);
  const [gallery, setGallery] = useState<EditorPhoto[]>(initialGallery);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<'type' | 'size' | 'network' | 'limit' | null>(
    null,
  );
  const [status, setStatus] = useState<'idle' | 'saved' | 'error'>('idle');
  const [pending, startTransition] = useTransition();
  const [entries, setEntries] = useState<GuestbookEntry[]>(initialGuestbook);
  const [modError, setModError] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  function patch(p: Partial<InvitationSections>) {
    setStatus('idle');
    setDraft((d) => ({ ...d, ...p }));
  }

  function move(id: SectionId, delta: number) {
    setStatus('idle');
    setOrder((o) => {
      const i = o.indexOf(id);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= o.length) return o;
      const next = [...o];
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });
  }

  function toggle(id: SectionId) {
    setStatus('idle');
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function save() {
    startTransition(async () => {
      const res = await setInvitationSectionsAction(eventId, {
        ...draft,
        order,
        hidden: [...hidden],
      });
      setStatus(res.ok ? 'saved' : 'error');
    });
  }

  async function persistGallery(next: EditorPhoto[]): Promise<boolean> {
    const res = await setInvitationGalleryAction(
      eventId,
      next.map((p) => ({ s3Key: p.s3Key, width: p.width, height: p.height })),
    );
    if (res.ok) setGallery(next);
    return res.ok;
  }

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    setUploadError(null);
    setUploading(true);
    try {
      let current = gallery;
      for (const file of files) {
        if (current.length >= maxPhotos) {
          setUploadError('limit');
          break;
        }
        if (!isAllowedContentType(file.type)) {
          setUploadError('type');
          continue;
        }
        if (file.size > MAX_UPLOAD_BYTES) {
          setUploadError('size');
          continue;
        }
        const { file: blob, width, height, contentType } = await compressForUpload(file);
        const pres = await createEventGalleryUploadUrlAction(eventId, contentType);
        if (!pres.ok) {
          setUploadError('network');
          break;
        }
        const put = await fetch(pres.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': contentType },
          body: blob,
        });
        if (!put.ok) {
          setUploadError('network');
          break;
        }
        const next = [
          ...current,
          { s3Key: pres.s3Key, url: URL.createObjectURL(blob), width, height },
        ];
        if (!(await persistGallery(next))) {
          setUploadError('network');
          break;
        }
        current = next;
      }
    } catch {
      setUploadError('network');
    } finally {
      setUploading(false);
    }
  }

  function moveGallery(i: number, delta: number) {
    const j = i + delta;
    if (j < 0 || j >= gallery.length) return;
    const next = [...gallery];
    [next[i], next[j]] = [next[j]!, next[i]!];
    void persistGallery(next);
  }

  async function moderate(id: string, action: 'approve' | 'delete') {
    setModError(false);
    const res = await moderateGuestbookAction(eventId, id, action);
    if (!res.ok) {
      setModError(true);
      return;
    }
    setEntries((list) =>
      action === 'delete'
        ? list.filter((e) => e._id !== id)
        : list.map((e) => (e._id === id ? { ...e, status: 'approved' as const } : e)),
    );
  }

  function summary(id: SectionId): string {
    switch (id) {
      case 'schedule':
        return t('count', { n: scheduleCount });
      case 'gallery':
        return t('count', { n: gallery.length });
      case 'story':
        return draft.story?.text ? t('filled') : t('empty');
      case 'attire':
        return draft.attire?.text || draft.attire?.colors?.length ? t('filled') : t('empty');
      case 'lodging':
        return t('count', { n: draft.lodging?.length ?? 0 });
      case 'gifts':
        return draft.gifts && Object.values(draft.gifts).some(Boolean) ? t('filled') : t('empty');
      case 'faq':
        return t('count', { n: draft.faq?.length ?? 0 });
      case 'contacts':
        return t('count', { n: draft.contacts?.length ?? 0 });
    }
  }

  return (
    <section className="flex flex-col gap-6" data-testid="wedding-page-editor">
      <div className="flex flex-col gap-1.5">
        <h2
          className="font-display"
          style={{
            fontSize: 'clamp(1.25rem, 1.8vw, 1.5rem)',
            lineHeight: 1.2,
            letterSpacing: '-0.018em',
            color: 'var(--color-ink-900)',
          }}
        >
          {t('title')}
        </h2>
        <p className="text-sm text-[color:var(--color-ink-500)]">{t('intro')}</p>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="wp-announce">{t('announce.title')}</Label>
        <textarea
          id="wp-announce"
          className={TEXTAREA}
          rows={2}
          maxLength={400}
          value={draft.announcement?.text ?? ''}
          placeholder={t('announce.placeholder')}
          onChange={(e) => patch({ announcement: { text: e.target.value } })}
        />
        <p className="text-xs text-[color:var(--color-ink-500)]">{t('announce.hint')}</p>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-[color:var(--color-border)] p-5">
        <h3 className="text-base font-medium">{t('seating.title')}</h3>
        {guestSeating ? (
          <>
            <p className="text-sm text-[color:var(--color-ink-500)]">{t('seating.hint')}</p>
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={draft.seating?.shared === true}
                onChange={(e) =>
                  patch({
                    seating: {
                      shared: e.target.checked,
                      showNeighbors: draft.seating?.showNeighbors,
                    },
                  })
                }
              />
              {t('seating.share')}
            </label>
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                disabled={draft.seating?.shared !== true}
                checked={draft.seating?.showNeighbors === true}
                onChange={(e) =>
                  patch({ seating: { shared: true, showNeighbors: e.target.checked } })
                }
              />
              {t('seating.neighbors')}
            </label>
            <p className="text-xs text-[color:var(--color-ink-500)]">
              {t('seating.unplaced', { n: unplacedCount })}
            </p>
          </>
        ) : (
          <p className="text-sm text-[color:var(--color-ink-500)]">
            {t('seating.locked')}{' '}
            <Link href={upgradeHref as never} className="underline underline-offset-4">
              {t('seating.upgrade')}
            </Link>
          </p>
        )}
      </div>

      <GuestAlertsCard
        eventId={eventId}
        canSeating={guestSeating && initialSections?.seating?.shared === true}
        canAnnouncement={Boolean(initialSections?.announcement?.text?.trim())}
      />

      <div className="flex flex-col gap-3 rounded-2xl border border-[color:var(--color-border)] p-5">
        <h3 className="text-base font-medium">{t('guestbook.title')}</h3>
        <p className="text-sm text-[color:var(--color-ink-500)]">{t('guestbook.hint')}</p>
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={draft.guestbook?.enabled === true}
            onChange={(e) => patch({ guestbook: { enabled: e.target.checked } })}
          />
          {t('guestbook.enable')}
        </label>
        {draft.guestbook?.enabled ? (
          entries.length === 0 ? (
            <p className="text-xs text-[color:var(--color-ink-500)]">{t('guestbook.empty')}</p>
          ) : (
            <ul className="flex flex-col gap-3" data-testid="guestbook-moderation">
              {entries.map((e) => (
                <li
                  key={e._id}
                  className="flex flex-col gap-2 rounded-xl border border-[color:var(--color-border)] p-3"
                >
                  <p className="text-sm break-words whitespace-pre-line">{e.message}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-medium">{e.authorName}</span>
                    {e.status === 'pending' ? (
                      <span className="rounded-full bg-[color:var(--color-gold-100,#f3e7d3)] px-2 py-0.5">
                        {t('guestbook.pending')}
                      </span>
                    ) : null}
                    <span className="ml-auto flex gap-2">
                      {e.status === 'pending' ? (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => void moderate(e._id, 'approve')}
                        >
                          {t('guestbook.approve')}
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void moderate(e._id, 'delete')}
                      >
                        {t('guestbook.delete')}
                      </Button>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )
        ) : null}
        {modError ? (
          <p role="alert" className="text-xs text-[color:var(--color-danger)]">
            {t('guestbook.error')}
          </p>
        ) : null}
      </div>

      <ul className="flex flex-col gap-2">
        {order.map((id, idx) => {
          const isOpen = open === id;
          const shown = !hidden.has(id);
          return (
            <li
              key={id}
              className={cn(
                'rounded-2xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)]',
                !shown && 'opacity-60',
              )}
            >
              <div className="flex items-center gap-2 py-2 pr-3 pl-4">
                <button
                  type="button"
                  className="focus-ring flex flex-1 items-center gap-3 py-2 text-left"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : id)}
                >
                  <b className="text-sm font-medium">{t(`sections.${id}`)}</b>
                  <span className="hidden text-xs text-[color:var(--color-ink-500)] sm:inline">
                    {summary(id)}
                  </span>
                  <ChevronDown
                    className={cn('ml-auto h-4 w-4 transition-transform', isOpen && 'rotate-180')}
                    aria-hidden
                  />
                </button>
                <label className="flex items-center gap-1.5 text-xs whitespace-nowrap text-[color:var(--color-ink-500)]">
                  <input type="checkbox" checked={shown} onChange={() => toggle(id)} />
                  {t('visible')}
                </label>
                <button
                  type="button"
                  className="focus-ring rounded-lg border border-[color:var(--color-border)] p-1.5 disabled:opacity-30"
                  disabled={idx === 0}
                  onClick={() => move(id, -1)}
                  aria-label={t('moveUp')}
                >
                  <ChevronUp className="h-4 w-4" aria-hidden />
                </button>
                <button
                  type="button"
                  className="focus-ring rounded-lg border border-[color:var(--color-border)] p-1.5 disabled:opacity-30"
                  disabled={idx === order.length - 1}
                  onClick={() => move(id, 1)}
                  aria-label={t('moveDown')}
                >
                  <ChevronDown className="h-4 w-4" aria-hidden />
                </button>
              </div>

              {isOpen ? (
                <div className="flex flex-col gap-4 border-t border-[color:var(--color-border)] p-5">
                  {id === 'schedule' && (
                    <p className="text-sm text-[color:var(--color-ink-500)]">{t('scheduleHint')}</p>
                  )}

                  {id === 'gallery' && (
                    <div className="flex flex-col gap-3">
                      <p className="text-sm text-[color:var(--color-ink-500)]">
                        {t('galleryHint', { max: maxPhotos })}
                      </p>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                        {gallery.map((p, i) => (
                          <div
                            key={p.s3Key}
                            className="relative aspect-[4/5] overflow-hidden rounded-lg border border-[color:var(--color-border)]"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element -- URL CDN / aperçu local */}
                            <img src={p.url} alt="" className="h-full w-full object-cover" />
                            <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-gradient-to-t from-black/60 to-transparent p-1">
                              <button
                                type="button"
                                disabled={i === 0}
                                onClick={() => moveGallery(i, -1)}
                                aria-label={t('photoEarlier')}
                                className="rounded-full bg-white/90 p-1 disabled:opacity-40"
                              >
                                <ChevronUp className="h-3 w-3 -rotate-90" aria-hidden />
                              </button>
                              <button
                                type="button"
                                disabled={i === gallery.length - 1}
                                onClick={() => moveGallery(i, 1)}
                                aria-label={t('photoLater')}
                                className="rounded-full bg-white/90 p-1 disabled:opacity-40"
                              >
                                <ChevronDown className="h-3 w-3 -rotate-90" aria-hidden />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void persistGallery(gallery.filter((_, k) => k !== i))
                                }
                                aria-label={t('photoRemove')}
                                className="rounded-full bg-white/90 p-1"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={uploading || gallery.length >= maxPhotos}
                          onClick={() => fileRef.current?.click()}
                        >
                          {uploading ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                          ) : (
                            <Upload className="h-4 w-4" aria-hidden />
                          )}
                          {uploading ? t('uploading') : t('addPhotos')}
                        </Button>
                      </div>
                      {gallery.length >= maxPhotos ? (
                        <p className="text-xs text-[color:var(--color-ink-500)]">
                          {t('galleryLimit', { n: maxPhotos })}
                        </p>
                      ) : null}
                      {uploadError ? (
                        <p role="alert" className="text-xs text-[color:var(--color-danger)]">
                          {t(`uploadErrors.${uploadError}`)}
                        </p>
                      ) : null}
                      <input
                        ref={fileRef}
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        hidden
                        data-testid="wp-gallery-input"
                        onChange={(e) => void onFiles(e)}
                      />
                    </div>
                  )}

                  {id === 'story' && (
                    <>
                      <Field label={t('story.title')}>
                        <Input
                          value={draft.story?.title ?? ''}
                          maxLength={80}
                          placeholder={t('story.titlePlaceholder')}
                          onChange={(e) =>
                            patch({
                              story: { title: e.target.value, text: draft.story?.text ?? '' },
                            })
                          }
                        />
                      </Field>
                      <Field label={t('story.text')}>
                        <textarea
                          className={TEXTAREA}
                          rows={5}
                          maxLength={2000}
                          value={draft.story?.text ?? ''}
                          placeholder={t('story.textPlaceholder')}
                          onChange={(e) =>
                            patch({ story: { title: draft.story?.title, text: e.target.value } })
                          }
                        />
                      </Field>
                    </>
                  )}

                  {id === 'attire' && (
                    <>
                      <Field label={t('attire.text')}>
                        <textarea
                          className={TEXTAREA}
                          rows={3}
                          maxLength={600}
                          value={draft.attire?.text ?? ''}
                          placeholder={t('attire.textPlaceholder')}
                          onChange={(e) =>
                            patch({
                              attire: { text: e.target.value, colors: draft.attire?.colors },
                            })
                          }
                        />
                      </Field>
                      <div className="flex flex-col gap-2">
                        <Label>{t('attire.colors')}</Label>
                        <div className="flex flex-wrap items-center gap-3">
                          {(draft.attire?.colors ?? []).map((c, i) => (
                            <span key={i} className="relative inline-flex">
                              <input
                                type="color"
                                value={c}
                                aria-label={t('attire.colorAria', { n: i + 1 })}
                                className="h-10 w-10 cursor-pointer rounded-full border border-[color:var(--color-border)]"
                                onChange={(e) =>
                                  patch({
                                    attire: {
                                      text: draft.attire?.text,
                                      colors: (draft.attire?.colors ?? []).map((x, k) =>
                                        k === i ? e.target.value : x,
                                      ),
                                    },
                                  })
                                }
                              />
                              <button
                                type="button"
                                aria-label={t('remove')}
                                className="absolute -top-1 -right-1 rounded-full bg-[color:var(--color-ink-900)] p-0.5 text-white"
                                onClick={() =>
                                  patch({
                                    attire: {
                                      text: draft.attire?.text,
                                      colors: (draft.attire?.colors ?? []).filter(
                                        (_, k) => k !== i,
                                      ),
                                    },
                                  })
                                }
                              >
                                <X className="h-3 w-3" aria-hidden />
                              </button>
                            </span>
                          ))}
                          {(draft.attire?.colors?.length ?? 0) < MAX_COLORS && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                patch({
                                  attire: {
                                    text: draft.attire?.text,
                                    colors: [...(draft.attire?.colors ?? []), '#c9a96e'],
                                  },
                                })
                              }
                            >
                              <Plus className="h-4 w-4" aria-hidden />
                              {t('attire.addColor')}
                            </Button>
                          )}
                        </div>
                      </div>
                    </>
                  )}

                  {id === 'lodging' && (
                    <ListEditor
                      rows={draft.lodging ?? []}
                      max={MAX_LODGINGS}
                      blank={{ name: '' }}
                      addLabel={t('lodging.add')}
                      removeLabel={t('remove')}
                      onChange={(lodging) => patch({ lodging })}
                      render={(row, set) => (
                        <>
                          <Input
                            value={row.name}
                            maxLength={120}
                            placeholder={t('lodging.name')}
                            aria-label={t('lodging.name')}
                            onChange={(e) => set({ ...row, name: e.target.value })}
                          />
                          <Input
                            value={row.note ?? ''}
                            maxLength={300}
                            placeholder={t('lodging.note')}
                            aria-label={t('lodging.note')}
                            onChange={(e) => set({ ...row, note: e.target.value })}
                          />
                          <Input
                            value={row.url ?? ''}
                            maxLength={500}
                            placeholder={t('lodging.url')}
                            aria-label={t('lodging.url')}
                            onChange={(e) => set({ ...row, url: e.target.value })}
                          />
                        </>
                      )}
                    />
                  )}

                  {id === 'gifts' && (
                    <>
                      <p className="text-sm text-[color:var(--color-ink-500)]">{t('gifts.hint')}</p>
                      <Field label={t('gifts.message')}>
                        <textarea
                          className={TEXTAREA}
                          rows={3}
                          maxLength={600}
                          value={draft.gifts?.message ?? ''}
                          placeholder={t('gifts.messagePlaceholder')}
                          onChange={(e) =>
                            patch({ gifts: { ...draft.gifts, message: e.target.value } })
                          }
                        />
                      </Field>
                      <Field label={t('gifts.holder')}>
                        <Input
                          value={draft.gifts?.holder ?? ''}
                          maxLength={120}
                          onChange={(e) =>
                            patch({ gifts: { ...draft.gifts, holder: e.target.value } })
                          }
                        />
                      </Field>
                      <Field label={t('gifts.account')}>
                        <Input
                          value={draft.gifts?.account ?? ''}
                          maxLength={80}
                          onChange={(e) =>
                            patch({ gifts: { ...draft.gifts, account: e.target.value } })
                          }
                        />
                      </Field>
                      <Field label={t('gifts.url')}>
                        <Input
                          value={draft.gifts?.url ?? ''}
                          maxLength={500}
                          placeholder="https://"
                          onChange={(e) =>
                            patch({ gifts: { ...draft.gifts, url: e.target.value } })
                          }
                        />
                      </Field>
                    </>
                  )}

                  {id === 'faq' && (
                    <ListEditor
                      rows={draft.faq ?? []}
                      max={MAX_FAQ}
                      blank={{ q: '', a: '' }}
                      addLabel={t('faq.add')}
                      removeLabel={t('remove')}
                      onChange={(faq) => patch({ faq })}
                      render={(row, set) => (
                        <>
                          <Input
                            value={row.q}
                            maxLength={160}
                            placeholder={t('faq.question')}
                            aria-label={t('faq.question')}
                            onChange={(e) => set({ ...row, q: e.target.value })}
                          />
                          <textarea
                            className={TEXTAREA}
                            rows={2}
                            maxLength={800}
                            value={row.a}
                            placeholder={t('faq.answer')}
                            aria-label={t('faq.answer')}
                            onChange={(e) => set({ ...row, a: e.target.value })}
                          />
                        </>
                      )}
                    />
                  )}

                  {id === 'contacts' && (
                    <ListEditor
                      rows={draft.contacts ?? []}
                      max={MAX_CONTACTS}
                      blank={{ name: '', phone: '' }}
                      addLabel={t('contacts.add')}
                      removeLabel={t('remove')}
                      onChange={(contacts) => patch({ contacts })}
                      render={(row, set) => (
                        <>
                          <Input
                            value={row.name}
                            maxLength={80}
                            placeholder={t('contacts.name')}
                            aria-label={t('contacts.name')}
                            onChange={(e) => set({ ...row, name: e.target.value })}
                          />
                          <Input
                            value={row.role ?? ''}
                            maxLength={80}
                            placeholder={t('contacts.role')}
                            aria-label={t('contacts.role')}
                            onChange={(e) => set({ ...row, role: e.target.value })}
                          />
                          <Input
                            value={row.phone}
                            maxLength={24}
                            inputMode="tel"
                            placeholder={t('contacts.phone')}
                            aria-label={t('contacts.phone')}
                            onChange={(e) => set({ ...row, phone: e.target.value })}
                          />
                        </>
                      )}
                    />
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      <div className="flex items-center gap-4">
        <Button type="button" onClick={save} disabled={pending}>
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Save className="h-4 w-4" aria-hidden />
          )}
          {t('save')}
        </Button>
        {status === 'saved' ? (
          <span
            role="status"
            className="inline-flex items-center gap-1.5 text-sm text-[color:var(--color-sage-700,green)]"
          >
            <Check className="h-4 w-4" aria-hidden />
            {t('saved')}
          </span>
        ) : null}
        {status === 'error' ? (
          <span role="alert" className="text-sm text-[color:var(--color-danger)]">
            {t('saveError')}
          </span>
        ) : null}
      </div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

/** Liste de lignes éditables avec ajout / suppression (FAQ, hébergements, contacts). */
function ListEditor<T>({
  rows,
  max,
  blank,
  addLabel,
  removeLabel,
  onChange,
  render,
}: {
  rows: T[];
  max: number;
  blank: T;
  addLabel: string;
  removeLabel: string;
  onChange: (rows: T[]) => void;
  render: (row: T, set: (next: T) => void) => React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      {rows.map((row, i) => (
        <div key={i} className="flex items-start gap-2">
          <div className="flex flex-1 flex-col gap-2">
            {render(row, (next) => onChange(rows.map((r, k) => (k === i ? next : r))))}
          </div>
          <button
            type="button"
            className="focus-ring mt-1 rounded-lg border border-[color:var(--color-border)] p-2.5"
            onClick={() => onChange(rows.filter((_, k) => k !== i))}
            aria-label={removeLabel}
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        </div>
      ))}
      {rows.length < max ? (
        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange([...rows, { ...blank }])}
          >
            <Plus className="h-4 w-4" aria-hidden />
            {addLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
