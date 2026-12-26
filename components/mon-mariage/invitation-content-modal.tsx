'use client';

// Modal « Contenu de la page » — rubriques de la page invité : programme,
// galerie photos, histoire, tenue, hébergements, cadeaux, FAQ, contacts. Le
// couple active / masque chaque rubrique et les réordonne ; les textes sont
// enregistrés d'un coup (bouton Enregistrer), la galerie et le programme
// persistent à chaque action. Ouvert à tous les forfaits.

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMonMariage } from '@/stores/mon-mariage';
import { compressForUpload, isAllowedContentType, MAX_UPLOAD_BYTES } from '@/lib/photos/compress';
import { mmCreateInvitationGalleryUploadUrlAction } from '@/app/[locale]/(app)/mon-mariage/actions';
import {
  MAX_COLORS,
  MAX_CONTACTS,
  MAX_FAQ,
  MAX_GALLERY_PHOTOS,
  MAX_LODGINGS,
  SECTION_IDS,
  resolveSectionOrder,
  type InvitationSections,
  type SectionId,
} from '@/convex/lib/invitationSections';
import { Icon } from './icons';
import { McModal, McField, McInput, McTextarea } from './modal';
import { McBtn } from './parts';
import { CeremonyScheduleEditor } from './ceremony-schedule-editor';

/** Ordre complet (visibles puis masquées) pour l'édition. */
function fullOrder(s: InvitationSections | null): SectionId[] {
  const visible = resolveSectionOrder(s);
  return [...visible, ...SECTION_IDS.filter((id) => !visible.includes(id))];
}

export function InvitationContentModal({
  eventId,
  onClose,
}: {
  eventId: string;
  onClose: () => void;
}) {
  const t = useTranslations('InvitationContent');
  const event = useMonMariage((s) => s.event);
  const demo = useMonMariage((s) => s.demo);
  const setSections = useMonMariage((s) => s.setInvitationSections);
  const setGallery = useMonMariage((s) => s.setInvitationGallery);

  const [draft, setDraft] = useState<InvitationSections>(() => event?.invitationSections ?? {});
  const [order, setOrder] = useState<SectionId[]>(() =>
    fullOrder(event?.invitationSections ?? null),
  );
  const [hidden, setHidden] = useState<Set<string>>(
    () => new Set(event?.invitationSections?.hidden ?? []),
  );
  const [open, setOpen] = useState<SectionId | null>('schedule');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<'type' | 'size' | 'network' | 'limit' | null>(
    null,
  );
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!event) return null;
  const gallery = event.invitationGallery;

  function patch(p: Partial<InvitationSections>) {
    setDraft((d) => ({ ...d, ...p }));
  }

  function move(id: SectionId, delta: number) {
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
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function save() {
    await setSections({ ...draft, order, hidden: [...hidden] });
    onClose();
  }

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    setUploadError(null);
    setUploading(true);
    try {
      let current = useMonMariage.getState().event?.invitationGallery ?? [];
      for (const file of files) {
        if (current.length >= MAX_GALLERY_PHOTOS) {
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
        const url = URL.createObjectURL(blob);
        if (demo) {
          current = [
            ...current,
            { s3Key: `invitation/demo/${current.length}`, url, width, height },
          ];
          await setGallery(current);
          continue;
        }
        const pres = await mmCreateInvitationGalleryUploadUrlAction({ eventId, contentType });
        if (!pres.ok) {
          URL.revokeObjectURL(url);
          setUploadError('network');
          break;
        }
        const put = await fetch(pres.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': contentType },
          body: blob,
        });
        if (!put.ok) {
          URL.revokeObjectURL(url);
          setUploadError('network');
          break;
        }
        current = [...current, { s3Key: pres.s3Key, url, width, height }];
        await setGallery(current);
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
    void setGallery(next);
  }

  function summary(id: SectionId): string {
    switch (id) {
      case 'schedule':
        return t('count', { n: event!.ceremonySchedule.length });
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
    <McModal
      title={t('title')}
      eyebrow={t('eyebrow')}
      onClose={onClose}
      wide
      footer={
        <McBtn variant="primary" onClick={() => void save()}>
          {t('save')}
        </McBtn>
      }
    >
      <p className="mc-sched-hint">{t('intro')}</p>

      <ul className="mc-csec-list">
        {order.map((id, idx) => {
          const isOpen = open === id;
          const shown = !hidden.has(id);
          return (
            <li key={id} className={'mc-csec' + (isOpen ? ' open' : '') + (shown ? '' : ' off')}>
              <div className="mc-csec-head">
                <button
                  type="button"
                  className="mc-csec-title"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : id)}
                >
                  <b>{t(`sections.${id}`)}</b>
                  <span>{summary(id)}</span>
                  <Icon name="ChevronDown" size={15} stroke={2} />
                </button>
                <label className="mc-csec-vis">
                  <input type="checkbox" checked={shown} onChange={() => toggle(id)} />
                  {t('visible')}
                </label>
                <button
                  type="button"
                  className="mc-sched-del"
                  disabled={idx === 0}
                  onClick={() => move(id, -1)}
                  aria-label={t('moveUp')}
                >
                  <span style={{ display: 'flex', transform: 'rotate(180deg)' }}>
                    <Icon name="ChevronDown" size={14} stroke={2} />
                  </span>
                </button>
                <button
                  type="button"
                  className="mc-sched-del"
                  disabled={idx === order.length - 1}
                  onClick={() => move(id, 1)}
                  aria-label={t('moveDown')}
                >
                  <Icon name="ChevronDown" size={14} stroke={2} />
                </button>
              </div>

              {isOpen && (
                <div className="mc-csec-body">
                  {id === 'schedule' && <CeremonyScheduleEditor />}

                  {id === 'gallery' && (
                    <div className="mc-gal">
                      <p className="mc-sched-hint">
                        {t('galleryHint', { max: MAX_GALLERY_PHOTOS })}
                      </p>
                      <div className="mc-gal-grid">
                        {gallery.map((p, i) => (
                          <div key={p.s3Key} className="mc-gal-item">
                            {/* eslint-disable-next-line @next/next/no-img-element -- URL CDN / aperçu local */}
                            <img src={p.url} alt="" />
                            <div className="mc-gal-actions">
                              <button
                                type="button"
                                onClick={() => moveGallery(i, -1)}
                                disabled={i === 0}
                                aria-label={t('photoEarlier')}
                              >
                                <Icon name="ChevronLeft" size={13} stroke={2.2} />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveGallery(i, 1)}
                                disabled={i === gallery.length - 1}
                                aria-label={t('photoLater')}
                              >
                                <Icon name="ChevronRight" size={13} stroke={2.2} />
                              </button>
                              <button
                                type="button"
                                onClick={() => void setGallery(gallery.filter((_, k) => k !== i))}
                                aria-label={t('photoRemove')}
                              >
                                <Icon name="Trash2" size={13} stroke={2} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                      <McBtn
                        variant="outline"
                        size="sm"
                        disabled={uploading || gallery.length >= MAX_GALLERY_PHOTOS}
                        onClick={() => fileRef.current?.click()}
                      >
                        <Icon name={uploading ? 'Loader' : 'Upload'} size={14} stroke={2} />
                        {uploading ? t('uploading') : t('addPhotos')}
                      </McBtn>
                      {uploadError && (
                        <p className="mc-sched-hint">{t(`uploadErrors.${uploadError}`)}</p>
                      )}
                      <input
                        ref={fileRef}
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        hidden
                        onChange={(e) => void onFiles(e)}
                      />
                    </div>
                  )}

                  {id === 'story' && (
                    <div className="mc-csec-form">
                      <McField label={t('story.title')}>
                        <McInput
                          value={draft.story?.title ?? ''}
                          maxLength={80}
                          placeholder={t('story.titlePlaceholder')}
                          onChange={(e) =>
                            patch({
                              story: { title: e.target.value, text: draft.story?.text ?? '' },
                            })
                          }
                        />
                      </McField>
                      <McField label={t('story.text')} full>
                        <McTextarea
                          rows={5}
                          maxLength={2000}
                          value={draft.story?.text ?? ''}
                          placeholder={t('story.textPlaceholder')}
                          onChange={(e) =>
                            patch({
                              story: { title: draft.story?.title, text: e.target.value },
                            })
                          }
                        />
                      </McField>
                    </div>
                  )}

                  {id === 'attire' && (
                    <div className="mc-csec-form">
                      <McField label={t('attire.text')} full>
                        <McTextarea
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
                      </McField>
                      <div className="mc-field-label">{t('attire.colors')}</div>
                      <div className="mc-colors">
                        {(draft.attire?.colors ?? []).map((c, i) => (
                          <span key={i} className="mc-color">
                            <input
                              type="color"
                              value={c}
                              aria-label={t('attire.colorAria', { n: i + 1 })}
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
                              onClick={() =>
                                patch({
                                  attire: {
                                    text: draft.attire?.text,
                                    colors: (draft.attire?.colors ?? []).filter((_, k) => k !== i),
                                  },
                                })
                              }
                              aria-label={t('remove')}
                            >
                              <Icon name="X" size={11} stroke={2.4} />
                            </button>
                          </span>
                        ))}
                        {(draft.attire?.colors?.length ?? 0) < MAX_COLORS && (
                          <McBtn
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
                            <Icon name="Plus" size={14} stroke={2.2} />
                            {t('attire.addColor')}
                          </McBtn>
                        )}
                      </div>
                    </div>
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
                          <McInput
                            value={row.name}
                            maxLength={120}
                            placeholder={t('lodging.name')}
                            onChange={(e) => set({ ...row, name: e.target.value })}
                          />
                          <McInput
                            value={row.note ?? ''}
                            maxLength={300}
                            placeholder={t('lodging.note')}
                            onChange={(e) => set({ ...row, note: e.target.value })}
                          />
                          <McInput
                            value={row.url ?? ''}
                            maxLength={500}
                            placeholder={t('lodging.url')}
                            onChange={(e) => set({ ...row, url: e.target.value })}
                          />
                        </>
                      )}
                    />
                  )}

                  {id === 'gifts' && (
                    <div className="mc-csec-form">
                      <p className="mc-sched-hint">{t('gifts.hint')}</p>
                      <McField label={t('gifts.message')} full>
                        <McTextarea
                          rows={3}
                          maxLength={600}
                          value={draft.gifts?.message ?? ''}
                          placeholder={t('gifts.messagePlaceholder')}
                          onChange={(e) =>
                            patch({ gifts: { ...draft.gifts, message: e.target.value } })
                          }
                        />
                      </McField>
                      <McField label={t('gifts.holder')}>
                        <McInput
                          value={draft.gifts?.holder ?? ''}
                          maxLength={120}
                          onChange={(e) =>
                            patch({ gifts: { ...draft.gifts, holder: e.target.value } })
                          }
                        />
                      </McField>
                      <McField label={t('gifts.account')}>
                        <McInput
                          value={draft.gifts?.account ?? ''}
                          maxLength={80}
                          onChange={(e) =>
                            patch({ gifts: { ...draft.gifts, account: e.target.value } })
                          }
                        />
                      </McField>
                      <McField label={t('gifts.url')}>
                        <McInput
                          value={draft.gifts?.url ?? ''}
                          maxLength={500}
                          placeholder="https://"
                          onChange={(e) =>
                            patch({ gifts: { ...draft.gifts, url: e.target.value } })
                          }
                        />
                      </McField>
                    </div>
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
                          <McInput
                            value={row.q}
                            maxLength={160}
                            placeholder={t('faq.question')}
                            onChange={(e) => set({ ...row, q: e.target.value })}
                          />
                          <McTextarea
                            rows={2}
                            maxLength={800}
                            value={row.a}
                            placeholder={t('faq.answer')}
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
                          <McInput
                            value={row.name}
                            maxLength={80}
                            placeholder={t('contacts.name')}
                            onChange={(e) => set({ ...row, name: e.target.value })}
                          />
                          <McInput
                            value={row.role ?? ''}
                            maxLength={80}
                            placeholder={t('contacts.role')}
                            onChange={(e) => set({ ...row, role: e.target.value })}
                          />
                          <McInput
                            value={row.phone}
                            maxLength={24}
                            inputMode="tel"
                            placeholder={t('contacts.phone')}
                            onChange={(e) => set({ ...row, phone: e.target.value })}
                          />
                        </>
                      )}
                    />
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </McModal>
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
    <div className="mc-sched">
      <div className="mc-sched-list">
        {rows.map((row, i) => (
          <div key={i} className="mc-sched-row mc-list-row">
            <div className="mc-list-fields">
              {render(row, (next) => onChange(rows.map((r, k) => (k === i ? next : r))))}
            </div>
            <button
              type="button"
              className="mc-sched-del"
              onClick={() => onChange(rows.filter((_, k) => k !== i))}
              aria-label={removeLabel}
            >
              <Icon name="Trash2" size={14} stroke={2} />
            </button>
          </div>
        ))}
      </div>
      {rows.length < max && (
        <McBtn variant="outline" size="sm" onClick={() => onChange([...rows, { ...blank }])}>
          <Icon name="Plus" size={14} stroke={2.2} />
          {addLabel}
        </McBtn>
      )}
    </div>
  );
}
