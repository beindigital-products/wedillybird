'use client';

// Section « Papeterie » du modal de personnalisation : papier, encre, typo et
// initiales du cachet de cire de la page d'invitation (suite du Sceau).
// Ouverte à tous les forfaits. Aperçu en direct = mini-carte sur nappe de lin
// qui reprend les vraies teintes (`PAPER_COLOR` / `INK_COLOR`) et polices.
// Enregistrement optimiste via le store, comme le reste du modal.

import { useState, type CSSProperties } from 'react';
import { useTranslations } from 'next-intl';
import { useMonMariage } from '@/stores/mon-mariage';
import {
  INK_COLOR,
  PAPER_COLOR,
  STATIONERY_INITIALS_MAX,
  STATIONERY_INKS,
  STATIONERY_PAPERS,
  STATIONERY_TYPES,
  cleanInitials,
  resolveStationery,
  sealInitials,
  type Stationery,
} from '@/lib/invitation/stationery';
import { stationeryFontClass } from '@/components/invitation/stationery-fonts';
import { Icon } from './icons';

const TYPE_FONT: Record<Stationery['type'], string> = {
  bodoni: 'var(--font-stationery)',
  cormorant: 'var(--font-st-cormorant), Georgia, serif',
  playfair: 'var(--font-st-playfair), Georgia, serif',
};

export function StationeryEditor() {
  const t = useTranslations('InvitationDesign.stationery');
  const event = useMonMariage((s) => s.event);
  const setDesign = useMonMariage((s) => s.setInvitationDesign);
  const stored = event?.invitationStationery ?? null;
  const current = resolveStationery(stored);
  // Brouillon local des initiales, enregistré à la sortie du champ.
  const [draft, setDraft] = useState<string | null>(null);

  if (!event) return null;
  const { partnerA, partnerB } = event.coupleNames;

  function save(patch: Partial<Stationery>) {
    void setDesign({ stationery: { ...current, ...patch } });
  }

  function commitInitials() {
    if (draft === null) return;
    const next = cleanInitials(draft);
    setDraft(null);
    if (next !== current.initials) save({ initials: next });
  }

  const shown = draft !== null ? { ...current, initials: cleanInitials(draft) } : current;
  const seal = sealInitials(shown, partnerA, partnerB);

  return (
    <>
      <div className="mc-field-label mc-cinelabel">{t('section')}</div>
      <div className="mc-stat">
        <div
          className={'mc-stat-preview ' + stationeryFontClass(shown.type)}
          aria-hidden
          style={
            {
              '--st-paper': PAPER_COLOR[shown.paper],
              '--st-ink': INK_COLOR[shown.ink],
              '--st-font': TYPE_FONT[shown.type],
            } as CSSProperties
          }
        >
          <div className="mc-stat-card">
            <span className="mc-stat-wax">{seal}</span>
            <span className="mc-stat-names">
              {partnerA}
              <i>&amp;</i>
              {partnerB}
            </span>
          </div>
          <div className="mc-stat-insert" />
        </div>

        <div className="mc-stat-controls">
          <fieldset className="mc-stat-row">
            <legend>{t('paper')}</legend>
            {STATIONERY_PAPERS.map((id) => (
              <button
                key={id}
                type="button"
                className={'mc-stat-swatch' + (current.paper === id ? ' sel' : '')}
                style={{ background: PAPER_COLOR[id] }}
                aria-pressed={current.paper === id}
                aria-label={t(`papers.${id}`)}
                title={t(`papers.${id}`)}
                onClick={() => current.paper !== id && save({ paper: id })}
              />
            ))}
          </fieldset>

          <fieldset className="mc-stat-row">
            <legend>{t('ink')}</legend>
            {STATIONERY_INKS.map((id) => (
              <button
                key={id}
                type="button"
                className={'mc-stat-swatch ink' + (current.ink === id ? ' sel' : '')}
                style={{ background: INK_COLOR[id] }}
                aria-pressed={current.ink === id}
                aria-label={t(`inks.${id}`)}
                title={t(`inks.${id}`)}
                onClick={() => current.ink !== id && save({ ink: id })}
              />
            ))}
          </fieldset>

          <fieldset className="mc-stat-row">
            <legend>{t('type')}</legend>
            {STATIONERY_TYPES.map((id) => (
              <button
                key={id}
                type="button"
                className={
                  'mc-stat-type ' + stationeryFontClass(id) + (current.type === id ? ' sel' : '')
                }
                style={{ fontFamily: TYPE_FONT[id] }}
                aria-pressed={current.type === id}
                onClick={() => current.type !== id && save({ type: id })}
              >
                {t(`types.${id}`)}
              </button>
            ))}
          </fieldset>

          <label className="mc-stat-row initials">
            <span className="legend">{t('initials')}</span>
            <input
              type="text"
              className="mc-stat-input"
              value={draft ?? current.initials}
              maxLength={STATIONERY_INITIALS_MAX + 4}
              placeholder={sealInitials({ ...current, initials: '' }, partnerA, partnerB)}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitInitials}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
            />
            <span className="hint">
              <Icon name="Info" size={12} stroke={2} />
              {t('initialsHint')}
            </span>
          </label>
        </div>
      </div>
    </>
  );
}
