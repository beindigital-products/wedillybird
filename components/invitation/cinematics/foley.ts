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
