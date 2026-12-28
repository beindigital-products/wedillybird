'use client';

// Sélecteur d'univers d'ouverture — une « vitrine » : à gauche, un téléphone
// qui rejoue en boucle la vraie plaque filmée de l'univers regardé ; à droite,
// son nom, sa promesse et l'action ; dessous, la pellicule des univers.
// Toucher une vignette la montre dans le téléphone et, si l'univers est
// accessible, le choisit aussitôt (application optimiste via le store).
// Un univers Premium se regarde librement ; seul le choix est verrouillé.
// La pellicule défile à l'horizontale (magnétisme sur chaque vignette) et se
// recentre sur l'univers regardé ; les flèches le font défiler sans le choisir.

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useReducedMotion } from 'motion/react';
import {
  AVAILABLE_CINEMATIC_IDS,
  type CinematicId,
} from '@/components/invitation/cinematics/registry';
import { THEME_SWATCH } from '@/components/invitation/cinematics/theme-visuals';
import { Icon } from './icons';

/** Dossier des médias filmés (`public/cinematics/<dir>/`) par univers. */
const MEDIA_DIR: Partial<Record<CinematicId, string>> = {
  seal: 'sceau',
  floral: 'floral',
  fairepart: 'fairepart',
  royal: 'royal',
  lanternes: 'lanternes',
  vinyle: 'vinyle',
  flamme: 'flamme',
  vitrail: 'vitrail',
  escale: 'escale',
  champagne: 'champagne',
  riviera: 'riviera',
  riad: 'riad',
  livre: 'livre',
  machine: 'machine',
  disco: 'disco',
};

function poster(id: CinematicId): string | null {
  const dir = MEDIA_DIR[id];
  return dir ? `/cinematics/${dir}/poster.jpg` : null;
}

interface CinematicPickerProps {
  selected: CinematicId;
  unlocked: boolean;
  onChoose: (id: CinematicId) => void;
  previewHref: (id: CinematicId) => string;
}

export function CinematicPicker({
  selected,
  unlocked,
  onChoose,
  previewHref,
}: CinematicPickerProps) {
  const t = useTranslations('InvitationDesign');
  const reduced = useReducedMotion();
  const [focus, setFocus] = useState<CinematicId>(selected);
  const videoRef = useRef<HTMLVideoElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);

  const ids = AVAILABLE_CINEMATIC_IDS;
  const index = Math.max(0, ids.indexOf(focus));
  const isLocked = (id: CinematicId) => !unlocked && id !== 'seal';
  const dir = MEDIA_DIR[focus];

  // Nouvel univers regardé : la plaque repart du début.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || reduced) return;
    v.currentTime = 0;
    void v.play().catch(() => {});
  }, [focus, reduced]);

  // La pellicule suit l'univers regardé : sa vignette revient au centre. On
  // déplace la pellicule elle-même (pas `scrollIntoView`, qui ferait aussi
  // défiler la fenêtre de personnalisation).
  useEffect(() => {
    const strip = stripRef.current;
    const thumb = strip?.querySelector<HTMLElement>('[data-focus="true"]');
    if (!strip || !thumb) return;
    const stripBox = strip.getBoundingClientRect();
    const thumbBox = thumb.getBoundingClientRect();
    const delta = thumbBox.left + thumbBox.width / 2 - (stripBox.left + stripBox.width / 2);
    strip.scrollTo({ left: strip.scrollLeft + delta, behavior: reduced ? 'auto' : 'smooth' });
  }, [focus, reduced]);

  function step(by: number) {
    setFocus(ids[(index + by + ids.length) % ids.length] ?? focus);
  }

  function pick(id: CinematicId) {
    setFocus(id);
    if (!isLocked(id) && id !== selected) onChoose(id);
  }

  const chosen = focus === selected;
  const locked = isLocked(focus);

  return (
    <div className="mc-vit">
      <div className="mc-vit-stage">
        <div className="mc-vit-phone">
          {dir ? (
            reduced ? (
              <span
                className="mc-vit-media"
                style={{
                  backgroundImage: `url("/cinematics/${dir}/still.jpg"), ${THEME_SWATCH[focus]}`,
                }}
                aria-hidden
              />
            ) : (
              <video
                key={focus}
                ref={videoRef}
                className="mc-vit-media"
                src={`/cinematics/${dir}/plate.mp4`}
                poster={`/cinematics/${dir}/poster.jpg`}
                style={{ backgroundImage: THEME_SWATCH[focus] }}
                muted
                loop
                autoPlay
                playsInline
                preload="metadata"
                aria-hidden
              />
            )
          ) : (
            <span
              className="mc-vit-media"
              style={{ background: THEME_SWATCH[focus] }}
              aria-hidden
            />
          )}
          <span className="mc-vit-notch" aria-hidden />
        </div>

        <div className="mc-vit-info" aria-live="polite">
          <div className="mc-vit-nav">
            <button
              type="button"
              className="mc-vit-step"
              onClick={() => step(-1)}
              aria-label={t('pickerPrev')}
            >
              <Icon name="ChevronLeft" size={14} stroke={2} />
            </button>
            <span className="mc-vit-count">
              {t('pickerCount', { n: index + 1, total: ids.length })}
            </span>
            <button
              type="button"
              className="mc-vit-step"
              onClick={() => step(1)}
              aria-label={t('pickerNext')}
            >
              <Icon name="ChevronRight" size={14} stroke={2} />
            </button>
          </div>
          <h3 className="mc-vit-name">{t(`themes.${focus}.name`)}</h3>
          <p className="mc-vit-desc">{t(`themes.${focus}.desc`)}</p>

          <div className="mc-vit-actions">
            {chosen ? (
              <span className="mc-vit-chosen">
                <Icon name="Check" size={14} stroke={2.4} />
                {t('pickerChosen')}
              </span>
            ) : locked ? (
              <span className="mc-vit-premium">
                <Icon name="Crown" size={14} stroke={2} />
                {t('pickerPremium')}
              </span>
            ) : (
              <button type="button" className="mc-vit-choose" onClick={() => onChoose(focus)}>
                {t('pickerChoose')}
              </button>
            )}
            <a className="mc-vit-full" href={previewHref(focus)} target="_blank" rel="noreferrer">
              <Icon name="Eye" size={14} stroke={2} />
              {t('pickerFull')}
            </a>
          </div>
        </div>
      </div>

      <div
        ref={stripRef}
        className="mc-vit-strip"
        role="radiogroup"
        aria-label={t('cinematicSection')}
      >
        {ids.map((id) => {
          const src = poster(id);
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={id === selected}
              data-focus={id === focus}
              className={
                'mc-vit-thumb' +
                (id === focus ? ' focus' : '') +
                (id === selected ? ' sel' : '') +
                (isLocked(id) ? ' locked' : '')
              }
              onClick={() => pick(id)}
            >
              <span
                className="mc-vit-thumbimg"
                style={
                  src
                    ? { backgroundImage: `url("${src}"), ${THEME_SWATCH[id]}` }
                    : { background: THEME_SWATCH[id] }
                }
                aria-hidden
              >
                {id === selected && (
                  <span className="mc-vit-tick">
                    <Icon name="Check" size={11} stroke={2.6} />
                  </span>
                )}
                {isLocked(id) && (
                  <span className="mc-vit-lock">
                    <Icon name="Crown" size={11} stroke={2.2} />
                  </span>
                )}
              </span>
              <span className="mc-vit-thumbname">{t(`themes.${id}.name`)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
