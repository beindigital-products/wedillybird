/**
 * Bruitages des ouvertures (« Le Sceau », « L'Éclosion ») — synthétisés à la volée (Web Audio).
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

export interface BloomFoley {
  /** Souffle de rosée puis pétales qui s'ouvrent, calés sur la plaque (s après le geste). */
  bloom: (openAtSec: number) => void;
  close: () => void;
}

/**
 * « L'Éclosion » : un souffle d'air doux, puis une harpe effleurée
 * (pentatonique, notes qui s'égrènent) pendant que la rose s'ouvre.
 * Volume bas, accordé en ré majeur pour ne pas heurter la musique du couple.
 */
export function createBloomFoley(): BloomFoley | null {
  const opened = openContext(0.28);
  if (!opened) return null;
  const { ctx, master } = opened;

  function pluck(at: number, freq: number, gain: number) {
    // Harpe : fondamentale + octave légère, attaque nette, longue extinction.
    [1, 2].forEach((mult, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.value = freq * mult;
      const g = ctx.createGain();
      const peak = gain * (i === 0 ? 1 : 0.28);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(peak, at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 2.4);
      osc.connect(g).connect(master);
      osc.start(at);
      osc.stop(at + 2.5);
    });
  }

  return {
    bloom(openAtSec) {
      const t = ctx.currentTime + 0.01;
      // La rosée frémit : souffle d'air filtré, qui monte et retombe.
      burst(ctx, master, {
        at: t,
        duration: 2.2,
        type: 'bandpass',
        frequency: 900,
        q: 0.4,
        gain: 0.35,
        curve: [0, 0.4, 0.8, 1, 0.85, 0.5, 0.2, 0],
      });
      // Les pétales s'ouvrent : arpège ascendant de harpe (ré majeur pentatonique).
      const notes = [293.66, 369.99, 440, 587.33, 739.99, 880];
      notes.forEach((f, i) => pluck(t + openAtSec + i * 0.16, f, 0.22 - i * 0.02));
    },
    close() {
      void ctx.close().catch(() => {});
    },
  };
}

/** Bruitages des scènes photoréalistes génériques (`photo-scene.tsx`). */
export type SceneFoleyKind = 'box' | 'doors' | 'lantern';

export interface SceneFoley {
  /** Joue la séquence complète, calée sur la plaque (s après le geste). */
  play: (cues: readonly number[]) => void;
  close: () => void;
}

/**
 * Une séquence de bruitages par univers, déclenchée par le geste :
 *  - box : le ruban de soie glisse, le couvercle se soulève, le papier de soie s'ouvre ;
 *  - doors : poignée, grincement grave du bois, la salle qui respire ;
 *  - lantern : allumette frottée, flamme qui prend, souffle chaud qui s'élève.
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
      } else {
        // Allumette frottée.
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
