'use client';

import { useTranslations } from 'next-intl';
import { useReducedMotion } from 'motion/react';
import { Pinyon_Script } from 'next/font/google';
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { createSealFoley, type SealFoley } from './foley';
import {
  CinematicSkip,
  useCinematicTimeline,
  useSceneParallax,
  type CinematicSceneProps,
} from './shared';
import './sceau.css';

/**
 * « Le Sceau » — une vraie enveloppe, ouverte du doigt.
 *
 * Plaque photoréaliste (papier coton, cire coulée à la main, lumière de fin
 * de journée) au lieu d'une enveloppe dessinée en CSS. L'invité n'est plus
 * spectateur : l'enveloppe l'attend, son prénom calligraphié dessus, et c'est
 * LUI qui brise le sceau. Le tap déclenche à la fois :
 *  - la plaque vidéo (le rabat se soulève, la carte sort) ;
 *  - les bruitages synthétisés (cire qui craque, papier) — voir `foley.ts` ;
 *  - une vibration brève (Android ; iOS l'ignore) ;
 *  - la musique du couple via `onUserGesture` : ce tap remplace la porte
 *    « Ouvrir l'invitation » du shell, un seul geste suffit.
 * Puis la caméra plonge dans la carte, qui se fond dans le papier ivoire de
 * la page : pas de coupure entre l'ouverture et l'invitation.
 *
 * Phases : 0 scellée (attend le geste) · 1 broken (cire brisée, la plaque
 *          joue) · 2 open (rabat levé) · 3 emerged (la carte sort)
 *          · 4 named (prénoms, date, lieu imprimés sur la carte)
 *          · 5 settled (plongée dans la carte → page).
 *
 * Les positions (sceau, prénom de l'invité, zone de la carte) sont des
 * variables CSS exprimées en % du cadre 9:16 de la plaque : le cadre garde le
 * ratio de l'image, donc les calques restent alignés sur toutes les tailles.
 *
 * Garde-fous : vidéo muette + `playsInline`, poster = image de l'enveloppe
 * scellée (aucun écran noir), `prefers-reduced-motion` → image fixe de la
 * carte ouverte sans geste requis, `holdPhase` cale la plaque (vignettes).
 */

const PLATE_SRC = '/cinematics/sceau/plate.mp4';
/** Enveloppe scellée — 1ʳᵉ image de la plaque, affichée en attendant le geste. */
const POSTER_SRC = '/cinematics/sceau/poster.jpg';
/** Carte sortie — dernière image, fond fixe en mouvement réduit. */
const STILL_SRC = '/cinematics/sceau/still.jpg';

// ms avant chaque phase, à partir du geste (calées sur la plaque, voir PLATE_START) :
// cire brisée · rabat levé 1,70 s · carte qui sort 3,35 s · carte posée 4,75 s · plongée.
const WAITS = [16, 1430, 1650, 1450, 2500] as const;
const FINAL = WAITS.length;
const PHASE_CLASSES = ['broken', 'open', 'emerged', 'named', 'settled'] as const;
/** Position (s) de chaque phase dans la plaque — utilisée quand on fige. */
const PHASE_TIME = [0, 0.3, 1.7, 3.35, 4.8, 5.85] as const;
/**
 * La cire se fend à 0,30 s dans la plaque : au geste, la lecture démarre juste
 * avant, pour que la fracture réponde au doigt sans latence perçue.
 */
const PLATE_START = 0.25;
/** Bruitages calés sur la plaque (s après le geste) : rabat 1,70 s, carte 3,35 s. */
const FLAP_AT = 1.7 - PLATE_START;
const SLIDE_AT = 3.35 - PLATE_START;

const script = Pinyon_Script({ weight: '400', subsets: ['latin'], display: 'swap' });

/** Poussières dorées dans le rai de lumière, étagées en profondeur. */
const MOTES: ReadonlyArray<{ x: number; y: number; z: number; s: number; d: number }> = [
  { x: 18, y: 22, z: 70, s: 3, d: 0 },
  { x: 72, y: 14, z: 30, s: 2.5, d: 2.2 },
  { x: 30, y: 64, z: 110, s: 4, d: 1.1 },
  { x: 84, y: 52, z: 60, s: 3, d: 3.4 },
  { x: 54, y: 34, z: 140, s: 2, d: 0.6 },
  { x: 10, y: 80, z: 40, s: 3.5, d: 2.8 },
  { x: 64, y: 84, z: 90, s: 2.5, d: 1.7 },
];

const subscribeMount = () => () => {};
const getMounted = () => true;
const getMountedOnServer = () => false;

function moteStyle(m: (typeof MOTES)[number]): CSSProperties {
  return {
    left: `${m.x}%`,
    top: `${m.y}%`,
    width: m.s,
    height: m.s,
    '--mz': `${m.z}px`,
    '--md': `${m.d}s`,
  } as CSSProperties;
}

/** Prénom d'adressage : le premier mot du nom complet (« Camille Durand » → « Camille »). */
function addressName(fullName?: string): string | null {
  const first = fullName?.trim().split(/\s+/)[0];
  return first ? first : null;
}

export function CinematicSceau({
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
}: CinematicSceneProps) {
  const t = useTranslations('Invitation');
  const prefersReduced = useReducedMotion();
  const mounted = useSyncExternalStore(subscribeMount, getMounted, getMountedOnServer);
  const isReduced = reduced || (mounted && !!prefersReduced);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const foleyRef = useRef<SealFoley | null>(null);
  /** Le geste de l'invité — clé du rejeu, remise à zéro par `playKey`. */
  const [brokenKey, setBrokenKey] = useState<number | null>(null);
  const broken = brokenKey != null && brokenKey === (playKey ?? 0);

  // Tant que le sceau n'est pas brisé, la scène est tenue en phase 0 : la
  // timeline partagée ne démarre qu'au geste (hold → auto relance le run).
  const { effectivePhase, skipToEnd } = useCinematicTimeline({
    waits: WAITS,
    playKey,
    holdPhase: holdPhase ?? (broken ? null : 0),
    isReduced,
    onDone,
  });
  const { onPointerMove, onPointerLeave } = useSceneParallax(stageRef, {
    enabled: parallax && !isReduced,
    intensity: 0.8,
  });

  // Vignettes / storyboard : cale la plaque sur le temps de la phase figée.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || isReduced || holdPhase == null) return;
    v.pause();
    v.currentTime = PHASE_TIME[Math.min(holdPhase, FINAL)] ?? 0;
  }, [holdPhase, isReduced]);

  // Rejeu : la plaque repart de l'enveloppe scellée.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || holdPhase != null) return;
    v.pause();
    v.currentTime = 0;
  }, [playKey, holdPhase]);

  useEffect(() => () => foleyRef.current?.close(), []);

  function breakSeal() {
    if (broken || holdPhase != null || isReduced) return;
    setBrokenKey(playKey ?? 0);
    onUserGesture?.();
    // Tout ce qui suit DOIT rester dans le handler du geste (iOS).
    foleyRef.current?.close();
    foleyRef.current = createSealFoley();
    foleyRef.current?.crack();
    foleyRef.current?.paper(FLAP_AT, SLIDE_AT);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([14, 40, 22]);
      } catch {
        // Vibration refusée : sans conséquence.
      }
    }
    const v = videoRef.current;
    if (v) {
      v.currentTime = PLATE_START;
      // Lecture refusée (économie d'énergie iOS) : la timeline avance quand
      // même, le texte se pose sur le poster.
      void v.play().catch(() => {});
    }
  }

  const name = addressName(guestName);
  const phase = isReduced ? FINAL : effectivePhase;
  const stageCls = [
    'cineSc-stage',
    live && 'cineSc-live',
    isReduced && 'cineSc-reduced',
    ...PHASE_CLASSES.slice(0, phase).map((c) => `cineSc-${c}`),
  ]
    .filter(Boolean)
    .join(' ');
  const stageStyle = accentColor ? ({ '--sc-accent': accentColor } as CSSProperties) : undefined;
  const waiting = phase === 0 && holdPhase == null && !isReduced;

  return (
    <div
      ref={stageRef}
      className={stageCls}
      data-phase={phase}
      style={stageStyle}
      onPointerMove={isReduced ? undefined : onPointerMove}
      onPointerLeave={isReduced ? undefined : onPointerLeave}
      onClick={waiting ? breakSeal : undefined}
      role="presentation"
    >
      {/* Fond : la plaque floutée remplit les bords quand l'écran est plus
          large que 9:16 (desktop, tablette paysage). */}
      <div
        className="cineSc-backdrop"
        style={{ backgroundImage: `url("${isReduced ? STILL_SRC : POSTER_SRC}")` }}
        aria-hidden
      />

      <div className="cineSc-frame">
        <div className="cineSc-cam">
          {isReduced ? (
            <div
              className="cineSc-plate"
              style={{ backgroundImage: `url("${STILL_SRC}")` }}
              aria-hidden
            />
          ) : (
            <video
              ref={videoRef}
              className="cineSc-plate"
              muted
              playsInline
              preload="auto"
              poster={POSTER_SRC}
              aria-hidden
            >
              <source src={PLATE_SRC} type="video/mp4" />
            </video>
          )}

          {/* Rai de lumière qui glisse lentement sur le papier. */}
          <div className="cineSc-light" aria-hidden />

          {/* Le prénom de l'invité, calligraphié à l'encre sur l'enveloppe. */}
          {name && !isReduced && (
            <span className={`cineSc-guest ${script.className}`} aria-hidden>
              {name}
            </span>
          )}

          {/* Le faire-part, imprimé sur la carte sortie de l'enveloppe. */}
          <div className="cineSc-card">
            <span className="cineSc-eyebrow">{t('weddingLabel')}</span>
            {/* Pas de h1 : la scène attend le geste et reste montée au-dessus
                de la page, qui porte le seul titre de niveau 1. */}
            <p className="cineSc-names">
              <span className="cineSc-name">{partnerA}</span>
              <span className="cineSc-amp" aria-hidden>
                &amp;
              </span>
              <span className="cineSc-name">{partnerB}</span>
            </p>
            <span className="cineSc-rule" aria-hidden />
            <span className="cineSc-date">{formattedDate}</span>
            {venueName && <span className="cineSc-venue">{venueName}</span>}
          </div>

          {/* Le sceau : la cible du geste. */}
          {waiting && (
            <button
              type="button"
              className="cineSc-seal focus-ring"
              onClick={(e) => {
                e.stopPropagation();
                breakSeal();
              }}
              aria-label={t('tapSeal')}
            >
              <span className="cineSc-seal-ring" aria-hidden />
            </button>
          )}
          <span className="cineSc-shock" aria-hidden />
        </div>
      </div>

      {!isReduced && (
        <div className="cineSc-motes" aria-hidden>
          {MOTES.map((m, i) => (
            <span key={i} className="cineSc-mote" style={moteStyle(m)} />
          ))}
        </div>
      )}

      {waiting && (
        <span className="cineSc-hint" aria-hidden>
          {t('tapSeal')}
        </span>
      )}

      {/* Le papier de la carte devient le papier de la page. */}
      <div className="cineSc-wash" aria-hidden />

      {/* En dernier : au-dessus des calques plein cadre de la scène. */}
      {live && holdPhase == null && !isReduced && phase < FINAL && (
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
