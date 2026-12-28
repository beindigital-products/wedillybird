/**
 * Bruitages des ouvertures (« Le Sceau » et les scènes filmées) — synthétisés à la volée (Web Audio).
 *
 * Aucun fichier à télécharger : la cire qui craque et le papier qui glisse
 * sont du bruit filtré mis en forme. ~0 octet sur le chemin invité, aucune
 * licence tierce. L'AudioContext DOIT naître dans le geste de l'invité (iOS) :
 * `createSealFoley()` est appelé dans le handler du tap sur le sceau.
 *
 * Volume volontairement bas : la musique de l'invitation (si le couple en a
 * choisi une) démarre sur le même geste et doit rester au premier plan.
 */

type AudioContextCtor = typeof AudioContext;

function noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Une salve de bruit filtrée, avec une enveloppe de gain donnée. */
function burst(
  ctx: AudioContext,
  out: AudioNode,
  {
    at,
    duration,
    type,
    frequency,
    q = 0.8,
    gain,
    curve,
  }: {
    at: number;
    duration: number;
    type: BiquadFilterType;
    frequency: number;
    q?: number;
    gain: number;
    /** Enveloppe normalisée (0..1) étirée sur la durée. */
    curve: number[];
  },
) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, duration);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const amp = ctx.createGain();
  amp.gain.value = 0;
  amp.gain.setValueCurveAtTime(
    Float32Array.from(curve, (v) => v * gain),
    at,
    duration,
  );
  src.connect(filter).connect(amp).connect(out);
  src.start(at);
  src.stop(at + duration + 0.05);
}

/** Enveloppe de froissement : petites irrégularités, attaque et chute douces. */
function rustleCurve(points: number, seed: number): number[] {
  const curve: number[] = [];
  let s = seed;
  for (let i = 0; i < points; i++) {
    s = (s * 9301 + 49297) % 233280;
    const jitter = 0.55 + 0.45 * (s / 233280);
    const shape = Math.sin((Math.PI * i) / (points - 1));
    curve.push(shape * jitter);
  }
  return curve;
}

export interface SealFoley {
  /** Craquement de la cire (immédiat). */
  crack: () => void;
  /** Rabat qui se soulève puis carte qui glisse, calés sur la plaque vidéo. */
  paper: (flapAtSec: number, slideAtSec: number) => void;
  close: () => void;
}

/** AudioContext + bus maître, à créer DANS le geste de l'invité (iOS). */
function openContext(volume: number): { ctx: AudioContext; master: GainNode } | null {
  if (typeof window === 'undefined') return null;
  const Ctor: AudioContextCtor | undefined =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
  if (!Ctor) return null;
  let ctx: AudioContext;
  try {
    ctx = new Ctor();
  } catch {
    return null;
  }
  void ctx.resume().catch(() => {});
  const master = ctx.createGain();
  master.gain.value = volume;
  master.connect(ctx.destination);
  return { ctx, master };
}

export function createSealFoley(): SealFoley | null {
  const opened = openContext(0.32);
  if (!opened) return null;
  const { ctx, master } = opened;

  return {
    crack() {
      const t = ctx.currentTime + 0.01;
      // Trois micro-fractures sèches, très rapprochées.
      [0, 0.028, 0.061].forEach((dt, i) =>
        burst(ctx, master, {
          at: t + dt,
          duration: 0.045,
          type: 'highpass',
          frequency: 2200 + i * 700,
          q: 0.7,
          gain: 1 - i * 0.22,
          curve: [0, 1, 0.35, 0.08, 0],
        }),
      );
      // Corps de la cire : un « toc » bref et mat.
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(190, t);
      osc.frequency.exponentialRampToValueAtTime(70, t + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.55, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.2);
    },
    paper(flapAtSec, slideAtSec) {
      const t = ctx.currentTime;
      // Le rabat se décolle : froissement clair et court.
      burst(ctx, master, {
        at: t + flapAtSec,
        duration: 0.75,
        type: 'bandpass',
        frequency: 3200,
        q: 0.6,
        gain: 0.55,
        curve: rustleCurve(24, 7),
      });
      // La carte glisse hors de l'enveloppe : frottement plus doux et plus long.
      burst(ctx, master, {
        at: t + slideAtSec,
        duration: 1.3,
        type: 'lowpass',
        frequency: 1700,
        q: 0.5,
        gain: 0.42,
        curve: rustleCurve(18, 13).map((v, i, a) => v * (0.6 + (0.4 * i) / a.length)),
      });
    },
    close() {
      void ctx.close().catch(() => {});
    },
  };
}

/** Bruitages des scènes photoréalistes génériques (`photo-scene.tsx`). */
export type SceneFoleyKind =
  | 'bloom'
  | 'box'
  | 'doors'
  | 'lantern'
  | 'needle'
  | 'candle'
  | 'glow'
  | 'shade'
  | 'pour'
  | 'shutters'
  | 'pages'
  | 'keys'
  | 'sparkle';

export interface SceneFoley {
  /** Joue la séquence complète, calée sur la plaque (s après le geste). */
  play: (cues: readonly number[]) => void;
  close: () => void;
}

/**
 * Une séquence de bruitages par univers, déclenchée par le geste :
 *  - bloom : souffle d'air doux, puis harpe effleurée pendant que la fleur s'ouvre ;
 *  - box : le ruban de soie glisse, le couvercle se soulève, le papier de soie s'ouvre ;
 *  - doors : poignée, grincement grave du bois, la salle qui respire ;
 *  - lantern : allumette frottée, flamme qui prend, souffle chaud qui s'élève.
 *  - needle : le diamant se pose, le sillon crépite, un accord chaud et grave ;
 *  - candle : allumette frottée, flamme qui prend, lueur qui s'installe ;
 *  - glow : nappe douce qui monte, puis une note de cloche lointaine ;
 *  - shade : le volet glisse, l'air de la cabine, un carillon à deux notes ;
 *  - pour : le bouchon saute, le champagne coule, les bulles pétillent ;
 *  - shutters : loquet et grincement du bois, puis le ressac au loin ;
 *  - pages : la couverture se pose, deux ou trois pages s'envolent ;
 *  - keys : quelques frappes sèches, puis la clochette du chariot ;
 *  - sparkle : un souffle, puis des éclats aigus qui scintillent.
 * `cues` = instants (s) des événements secondaires dans la plaque.
 */
export function createSceneFoley(kind: SceneFoleyKind): SceneFoley | null {
  const opened = openContext(0.3);
  if (!opened) return null;
  const { ctx, master } = opened;

  function tone(
    at: number,
    from: number,
    to: number,
    dur: number,
    gain: number,
    type: OscillatorType,
  ) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + Math.min(0.05, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(master);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  return {
    play(cues) {
      const t = ctx.currentTime + 0.01;
      const [c1 = 1.5, c2 = 3] = cues;
      if (kind === 'bloom') {
        // La rosée frémit : souffle d'air filtré, qui monte et retombe.
        burst(ctx, master, {
          at: t,
          duration: 2.2,
          type: 'bandpass',
          frequency: 900,
          q: 0.4,
          gain: 0.3,
          curve: [0, 0.4, 0.8, 1, 0.85, 0.5, 0.2, 0],
        });
        // Les pétales s'ouvrent : arpège de harpe (ré majeur pentatonique),
        // accordé pour ne pas heurter la musique du couple.
        const notes = [293.66, 369.99, 440, 587.33, 739.99, 880];
        notes.forEach((f, i) => {
          tone(t + c1 + i * 0.22, f, f, 2.4, 0.16 - i * 0.015, 'triangle');
          tone(t + c1 + i * 0.22, f * 2, f * 2, 1.6, 0.04, 'sine');
        });
        return;
      }
      if (kind === 'box') {
        // Soie qui glisse : frottement aigu et doux.
        burst(ctx, master, {
          at: t,
          duration: 1.1,
          type: 'highpass',
          frequency: 4200,
          q: 0.5,
          gain: 0.32,
          curve: rustleCurve(20, 3),
        });
        // Couvercle : léger « pop » d'air de carton, puis papier.
        tone(t + c1, 160, 90, 0.18, 0.25, 'sine');
        burst(ctx, master, {
          at: t + c1,
          duration: 0.5,
          type: 'bandpass',
          frequency: 1400,
          q: 0.7,
          gain: 0.3,
          curve: rustleCurve(12, 5),
        });
        // Papier de soie qui s'ouvre : froissement clair, long.
        burst(ctx, master, {
          at: t + c2,
          duration: 1.6,
          type: 'bandpass',
          frequency: 3600,
          q: 0.5,
          gain: 0.45,
          curve: rustleCurve(30, 11),
        });
      } else if (kind === 'doors') {
        // Poignée en laiton.
        burst(ctx, master, {
          at: t,
          duration: 0.08,
          type: 'bandpass',
          frequency: 2600,
          q: 4,
          gain: 0.5,
          curve: [0, 1, 0.3, 0],
        });
        tone(t, 880, 820, 0.25, 0.06, 'triangle');
        // Le bois grince, grave et lent.
        tone(t + 0.25, 95, 70, 2.4, 0.16, 'sawtooth');
        burst(ctx, master, {
          at: t + 0.25,
          duration: 2.4,
          type: 'lowpass',
          frequency: 500,
          q: 0.8,
          gain: 0.35,
          curve: rustleCurve(16, 17),
        });
        // La salle s'ouvre : souffle chaud, comme une foule au loin.
        burst(ctx, master, {
          at: t + c1,
          duration: 3.2,
          type: 'bandpass',
          frequency: 700,
          q: 0.3,
          gain: 0.3,
          curve: [0, 0.3, 0.7, 1, 0.9, 0.6, 0.3, 0],
        });
      } else if (kind === 'needle') {
        // Le diamant se pose : « toc » mat et bref.
        tone(t, 150, 60, 0.14, 0.4, 'sine');
        burst(ctx, master, {
          at: t,
          duration: 0.06,
          type: 'lowpass',
          frequency: 900,
          q: 0.7,
          gain: 0.4,
          curve: [0, 1, 0.3, 0],
        });
        // Le sillon : souffle feutré et quelques craquements épars.
        burst(ctx, master, {
          at: t + 0.1,
          duration: 4,
          type: 'bandpass',
          frequency: 2400,
          q: 0.4,
          gain: 0.07,
          curve: [0, 1, 1, 0.9, 0.7, 0.4, 0],
        });
        [0.22, 0.47, 0.81, 1.02, 1.56, 1.93, 2.48, 3.05].forEach((dt, i) =>
          burst(ctx, master, {
            at: t + c1 + dt,
            duration: 0.012,
            type: 'highpass',
            frequency: 2800 + (i % 3) * 900,
            q: 0.7,
            gain: 0.22 - (i % 2) * 0.08,
            curve: [0, 1, 0.2, 0],
          }),
        );
        // La musique s'installe : accord grave et chaud (ré majeur).
        [146.83, 220, 293.66, 369.99].forEach((f, i) =>
          tone(t + c2 + i * 0.06, f, f, 3, 0.09 - i * 0.012, i === 0 ? 'sine' : 'triangle'),
        );
      } else if (kind === 'glow') {
        // La lumière monte : nappe douce (ré, la, ré), très lente.
        [146.83, 220, 293.66].forEach((f, i) => {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = f;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.09 - i * 0.02, t + c1 + 1.2);
          g.gain.exponentialRampToValueAtTime(0.0001, t + c2 + 2.6);
          osc.connect(g).connect(master);
          osc.start(t);
          osc.stop(t + c2 + 2.7);
        });
        burst(ctx, master, {
          at: t,
          duration: c2 + 1.5,
          type: 'bandpass',
          frequency: 1200,
          q: 0.3,
          gain: 0.1,
          curve: [0, 0.3, 0.7, 1, 0.7, 0.3, 0],
        });
        // Une cloche lointaine quand le soleil passe le vitrail.
        tone(t + c2, 587.33, 587.33, 3.2, 0.09, 'sine');
        tone(t + c2, 1174.66, 1174.66, 2, 0.03, 'sine');
      } else if (kind === 'shade') {
        // Le volet de plastique glisse vers le haut.
        burst(ctx, master, {
          at: t,
          duration: 0.6,
          type: 'bandpass',
          frequency: 1800,
          q: 1.2,
          gain: 0.4,
          curve: rustleCurve(14, 9),
        });
        tone(t + 0.58, 210, 120, 0.09, 0.2, 'sine');
        // L'air de la cabine, feutré.
        burst(ctx, master, {
          at: t + c1,
          duration: 3.4,
          type: 'lowpass',
          frequency: 420,
          q: 0.4,
          gain: 0.22,
          curve: [0, 0.6, 1, 0.9, 0.7, 0.4, 0],
        });
        // Carillon de cabine : deux notes descendantes.
        tone(t + c2, 783.99, 783.99, 1.4, 0.09, 'sine');
        tone(t + c2 + 0.45, 587.33, 587.33, 1.8, 0.09, 'sine');
      } else if (kind === 'pour') {
        // Le bouchon saute : « pop » rond et petit souffle.
        tone(t, 420, 140, 0.11, 0.45, 'sine');
        burst(ctx, master, {
          at: t,
          duration: 0.14,
          type: 'bandpass',
          frequency: 1600,
          q: 0.8,
          gain: 0.4,
          curve: [0, 1, 0.4, 0.1, 0],
        });
        // Le champagne coule de coupe en coupe.
        burst(ctx, master, {
          at: t + c1,
          duration: 2.6,
          type: 'bandpass',
          frequency: 2600,
          q: 1.4,
          gain: 0.26,
          curve: rustleCurve(26, 21),
        });
        burst(ctx, master, {
          at: t + c1,
          duration: 2.6,
          type: 'lowpass',
          frequency: 600,
          q: 0.6,
          gain: 0.14,
          curve: [0, 0.8, 1, 0.8, 0.5, 0],
        });
        // Les bulles : pétillement fin, long, qui s'éteint.
        burst(ctx, master, {
          at: t + c2,
          duration: 3,
          type: 'highpass',
          frequency: 6500,
          q: 0.5,
          gain: 0.16,
          curve: rustleCurve(40, 29).map((v, i, a) => v * (1 - (0.5 * i) / a.length)),
        });
      } else if (kind === 'shutters') {
        // Le loquet de bois.
        burst(ctx, master, {
          at: t,
          duration: 0.07,
          type: 'bandpass',
          frequency: 1900,
          q: 3,
          gain: 0.5,
          curve: [0, 1, 0.3, 0],
        });
        tone(t, 240, 150, 0.1, 0.18, 'sine');
        // Les volets grincent en s'ouvrant.
        tone(t + 0.2, 180, 130, 1.1, 0.07, 'sawtooth');
        burst(ctx, master, {
          at: t + 0.2,
          duration: 1.2,
          type: 'bandpass',
          frequency: 850,
          q: 1.1,
          gain: 0.3,
          curve: rustleCurve(14, 23),
        });
        // La mer au loin : deux ressacs aériens.
        [c1, c2].forEach((c, i) =>
          burst(ctx, master, {
            at: t + c,
            duration: 2.8,
            type: 'lowpass',
            frequency: 1100 - i * 200,
            q: 0.3,
            gain: 0.24 - i * 0.05,
            curve: [0, 0.3, 0.8, 1, 0.7, 0.4, 0.15, 0],
          }),
        );
      } else if (kind === 'pages') {
        // La couverture se pose : « toc » feutré.
        tone(t, 130, 70, 0.16, 0.35, 'sine');
        burst(ctx, master, {
          at: t,
          duration: 0.12,
          type: 'lowpass',
          frequency: 700,
          q: 0.6,
          gain: 0.4,
          curve: [0, 1, 0.4, 0],
        });
        // Les pages s'envolent, une par repère.
        (cues.length > 0 ? cues : [0.9, 1.6, 2.3]).forEach((c, i) =>
          burst(ctx, master, {
            at: t + c,
            duration: 0.42,
            type: 'bandpass',
            frequency: 3000 + i * 350,
            q: 0.6,
            gain: 0.4 - i * 0.05,
            curve: rustleCurve(12, 31 + i * 6),
          }),
        );
      } else if (kind === 'keys') {
        // Frappes sèches, au rythme irrégulier d'une dactylo.
        [0, 0.17, 0.31, 0.52, 0.66, 0.85, 1.07, 1.2, 1.42, 1.61, 1.78].forEach((dt, i) => {
          burst(ctx, master, {
            at: t + c1 + dt,
            duration: 0.035,
            type: 'bandpass',
            frequency: 2300 + (i % 4) * 260,
            q: 1.6,
            gain: 0.5 - (i % 3) * 0.08,
            curve: [0, 1, 0.3, 0.05, 0],
          });
          tone(t + c1 + dt, 170, 95, 0.05, 0.1, 'sine');
        });
        // Fin de ligne : la clochette du chariot.
        tone(t + c2, 2093, 2093, 1.3, 0.07, 'sine');
        tone(t + c2, 4186, 4186, 0.7, 0.02, 'sine');
      } else if (kind === 'sparkle') {
        // La fête démarre : un souffle qui monte.
        burst(ctx, master, {
          at: t,
          duration: 1.2,
          type: 'bandpass',
          frequency: 1500,
          q: 0.5,
          gain: 0.26,
          curve: [0, 0.2, 0.5, 1, 0.5, 0],
        });
        // Les éclats de la boule : notes hautes, espacées, qui scintillent.
        const glints = [1318.51, 1760, 2349.32, 1975.53, 2637.02, 1760, 3135.96, 2349.32];
        glints.forEach((f, i) => {
          const at = t + (i < 4 ? c1 : c2) + (i % 4) * 0.27;
          tone(at, f, f, 1.3, 0.05 - (i % 4) * 0.006, 'sine');
        });
      } else {
        // lantern, candle — allumette frottée.
        burst(ctx, master, {
          at: t,
          duration: 0.22,
          type: 'highpass',
          frequency: 3000,
          q: 0.6,
          gain: 0.7,
          curve: [0, 1, 0.6, 0.9, 0.3, 0],
        });
        // La flamme prend : « fff » grave.
        burst(ctx, master, {
          at: t + 0.2,
          duration: 1.2,
          type: 'lowpass',
          frequency: 700,
          q: 0.6,
          gain: 0.45,
          curve: [0, 1, 0.7, 0.5, 0.3, 0],
        });
        if (kind === 'candle') {
          // La flamme s'installe : souffle court, puis une note chaude.
          burst(ctx, master, {
            at: t + c1,
            duration: 2.2,
            type: 'bandpass',
            frequency: 420,
            q: 0.4,
            gain: 0.18,
            curve: [0, 0.5, 1, 0.7, 0.4, 0],
          });
          tone(t + c2, 440, 440, 2.8, 0.07, 'sine');
          tone(t + c2, 659.25, 659.25, 2.2, 0.035, 'sine');
          return;
        }
        // Les lanternes s'élèvent : souffle chaud + deux notes de cloche lointaines.
        burst(ctx, master, {
          at: t + c1,
          duration: 3.5,
          type: 'bandpass',
          frequency: 500,
          q: 0.3,
          gain: 0.25,
          curve: [0, 0.4, 0.8, 1, 0.8, 0.4, 0],
        });
        tone(t + c2, 659.25, 659.25, 2.6, 0.08, 'sine');
        tone(t + c2 + 0.4, 987.77, 987.77, 2.6, 0.06, 'sine');
      }
    },
    close() {
      void ctx.close().catch(() => {});
    },
  };
}
