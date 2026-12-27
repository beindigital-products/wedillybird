'use client';

import { useTranslations } from 'next-intl';
import { useReducedMotion } from 'motion/react';
import { Pinyon_Script } from 'next/font/google';
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { createSceneFoley, type SceneFoley, type SceneFoleyKind } from './foley';
import {
  CinematicSkip,
  useCinematicTimeline,
  useSceneParallax,
  type CinematicSceneProps,
} from './shared';
import './photo-scene.css';

/**
 * Scène photoréaliste « ouverte au doigt » — le modèle du Sceau, généralisé.
 *
 * Une plaque vidéo 9:16 (poster = état fermé, still = état ouvert) attend le
 * geste de l'invité : son prénom calligraphié, une cible qui pulse et une
 * consigne. Le tap déclenche la plaque, les bruitages de l'univers (Web
 * Audio, `foley.ts`), une vibration brève et la musique du couple
 * (`onUserGesture`). Le faire-part s'inscrit ensuite dans la zone de texte de
 * l'image, puis la caméra plonge dedans et la scène se fond dans la page.
 *
 * Phases : 0 attend le geste · 1 go · 2 open · 3 reveal · 4 named (texte)
 *          · 5 settled (plongée + fondu vers la page).
 *
 * Toutes les positions (cible, prénom, zone de texte) sont en % du cadre 9:16
 * de la plaque : les calques restent alignés à toutes les tailles d'écran.
 */

const script = Pinyon_Script({ weight: '400', subsets: ['latin'], display: 'swap' });

const PHASE_CLASSES = ['go', 'open', 'reveal', 'named', 'settled'] as const;

const subscribeMount = () => () => {};
const getMounted = () => true;
const getMountedOnServer = () => false;

/** Prénom d'adressage : le premier mot du nom complet. */
function addressName(fullName?: string): string | null {
  const first = fullName?.trim().split(/\s+/)[0];
  return first ? first : null;
}

interface Zone {
  x: number;
  y: number;
}

export interface PhotoSceneConfig {
  /** Préfixe des classes de variante (`ps-<id>`) et dossier des médias. */
  id: string;
  /** Dossier dans `public/cinematics/`. */
  dir: string;
  /** Clé i18n de la consigne (`Invitation.<hintKey>`). */
  hintKey:
    | 'tapRose'
    | 'tapBox'
    | 'tapDoors'
    | 'tapLantern'
    | 'tapNeedle'
    | 'tapCandle'
    | 'tapLight'
    | 'tapShade'
    | 'tapPour'
    | 'tapShutters'
    | 'tapBook'
    | 'tapKey'
    | 'tapParty';
  foley: SceneFoleyKind;
  /** Instants (s, après le geste) des bruitages secondaires. */
  foleyCues: readonly number[];
  /** ms avant chaque phase, à partir du geste (5 valeurs). */
  waits: readonly [number, number, number, number, number];
  /** Position (s) de chaque phase dans la plaque, pour les vignettes figées. */
  phaseTime: readonly [number, number, number, number, number, number];
  /** Cible du geste (centre, % du cadre) et diamètre (% de la largeur). */
  tap: Zone & { size: number };
  /** Prénom de l'invité (centre, % du cadre). */
  guest: Zone;
  /** Centre de la zone de texte (% du cadre) — la caméra y plonge — et sa
   *  largeur (% du cadre, 70 par défaut). */
  text: Zone & { width?: number };
  /** Texte clair sur fond sombre (Royal, Lanternes) ou encre sur papier. */
  tone: 'light' | 'ink';
  /** Ton du prénom de l'invité quand l'image d'attente diffère de l'image
   *  finale (patio clair avant la nuit, salle sombre avant la lumière). */
  guestTone?: 'light' | 'ink';
}

export function PhotoScene({
  config,
  partnerA,
  partnerB,
  formattedDate,
  venueName,
  accentColor,
  guestName,
  reduced,
  parallax = true,
  holdPhase = null,
  playKey,
  onDone,
  onUserGesture,
  live = false,
}: CinematicSceneProps & { config: PhotoSceneConfig }) {
  const t = useTranslations('Invitation');
  const prefersReduced = useReducedMotion();
  const mounted = useSyncExternalStore(subscribeMount, getMounted, getMountedOnServer);
  const isReduced = reduced || (mounted && !!prefersReduced);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const foleyRef = useRef<SceneFoley | null>(null);
  const [openedKey, setOpenedKey] = useState<number | null>(null);
  const opened = openedKey != null && openedKey === (playKey ?? 0);
  const final = config.waits.length;

  const { effectivePhase, skipToEnd } = useCinematicTimeline({
    waits: config.waits,
    playKey,
    holdPhase: holdPhase ?? (opened ? null : 0),
    isReduced,
    onDone,
  });
  const { onPointerMove, onPointerLeave } = useSceneParallax(stageRef, {
    enabled: parallax && !isReduced,
    intensity: 0.8,
  });

  // Vignettes : cale la plaque sur la phase figée ; rejeu : revient au début.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || isReduced) return;
    v.pause();
    v.currentTime = holdPhase != null ? (config.phaseTime[Math.min(holdPhase, final)] ?? 0) : 0;
  }, [playKey, holdPhase, isReduced, config.phaseTime, final]);

  useEffect(() => () => foleyRef.current?.close(), []);

  function open() {
    if (opened || holdPhase != null || isReduced) return;
    setOpenedKey(playKey ?? 0);
    onUserGesture?.();
    // Tout ce qui suit DOIT rester dans le handler du geste (iOS).
    foleyRef.current?.close();
    foleyRef.current = createSceneFoley(config.foley);
    foleyRef.current?.play(config.foleyCues);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(14);
      } catch {
        // Vibration refusée : sans conséquence.
      }
    }
    // Lecture refusée : la timeline avance quand même sur le poster.
    void videoRef.current?.play().catch(() => {});
  }

  const name = addressName(guestName);
  const phase = isReduced ? final : effectivePhase;
  const waiting = phase === 0 && holdPhase == null && !isReduced;
  const base = `/cinematics/${config.dir}`;
  const stageCls = [
    'ps-stage',
    `ps-${config.id}`,
    `ps-tone-${config.tone}`,
    config.guestTone && `ps-guest-${config.guestTone}`,
    isReduced && 'ps-reduced',
    ...PHASE_CLASSES.slice(0, phase).map((c) => `ps-${c}`),
  ]
    .filter(Boolean)
    .join(' ');
  const stageStyle = {
    '--ps-tap-x': `${config.tap.x}%`,
    '--ps-tap-y': `${config.tap.y}%`,
    '--ps-tap-size': `${config.tap.size}%`,
    '--ps-guest-x': `${config.guest.x}%`,
    '--ps-guest-y': `${config.guest.y}%`,
    '--ps-text-x': `${config.text.x}%`,
    '--ps-text-y': `${config.text.y}%`,
    '--ps-text-w': `${config.text.width ?? 70}%`,
    ...(accentColor ? { '--ps-accent': accentColor } : {}),
  } as CSSProperties;

  return (
    <div
      ref={stageRef}
      className={stageCls}
      data-phase={phase}
      style={stageStyle}
      onPointerMove={isReduced ? undefined : onPointerMove}
      onPointerLeave={isReduced ? undefined : onPointerLeave}
      onClick={waiting ? open : undefined}
      role="presentation"
    >
      <div
        className="ps-backdrop"
        style={{ backgroundImage: `url("${base}/${isReduced ? 'still' : 'poster'}.jpg")` }}
        aria-hidden
      />

      <div className="ps-frame">
        <div className="ps-cam">
          {isReduced ? (
            <div
              className="ps-plate"
              style={{ backgroundImage: `url("${base}/still.jpg")` }}
              aria-hidden
            />
          ) : (
            <video
              ref={videoRef}
              className="ps-plate"
              muted
              playsInline
              preload="auto"
              poster={`${base}/poster.jpg`}
              aria-hidden
            >
              <source src={`${base}/plate.mp4`} type="video/mp4" />
            </video>
          )}

          <div className="ps-veil" aria-hidden />

          {name && !isReduced && (
            <span className={`ps-guest ${script.className}`} aria-hidden>
              {name}
            </span>
          )}

          {/* Le faire-part : mariage · le couple · la date · le lieu. Pas de h1 :
              la page, en dessous, porte le seul titre de niveau 1. */}
          <div className="ps-text">
            <span className="ps-eyebrow">{t('weddingLabel')}</span>
            <p className="ps-names">
              <span className="ps-name">{partnerA}</span>
              <span className="ps-amp" aria-hidden>
                &amp;
              </span>
              <span className="ps-name">{partnerB}</span>
            </p>
            <span className="ps-rule" aria-hidden />
            <span className="ps-date">{formattedDate}</span>
            {venueName && <span className="ps-venue">{venueName}</span>}
          </div>

          {waiting && (
            <button
              type="button"
              className="ps-tap focus-ring"
              onClick={(e) => {
                e.stopPropagation();
                open();
              }}
              aria-label={t(config.hintKey)}
            >
              <span className="ps-tap-ring" aria-hidden />
            </button>
          )}
        </div>
      </div>

      {waiting && (
        <span className="ps-hint" aria-hidden>
          {t(config.hintKey)}
        </span>
      )}

      {/* La scène se fond dans la page. */}
      <div className="ps-wash" aria-hidden />

      {live && holdPhase == null && !isReduced && phase < final && (
        <CinematicSkip
          onSkip={() => {
            skipToEnd();
            onDone?.();
          }}
        />
      )}
    </div>
  );
}
