'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « Le Riad » — le patio d'un riad à l'heure bleue, une lanterne de laiton près
 * du bassin. L'invité l'allume : les autres s'éclairent une à une et le
 * faire-part s'écrit dans leur lueur.
 *
 * Positions provisoires, en % du cadre : à mesurer sur la plaque
 * (`public/cinematics/riad/`) dès qu'elle est montée.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'riad',
  dir: 'riad',
  hintKey: 'tapLantern',
  foley: 'lantern',
  foleyCues: [1.4, 2.8],
  waits: [16, 1800, 2200, 1800, 2400],
  phaseTime: [0, 0.1, 1.8, 4, 5.8, 7],
  tap: { x: 50, y: 74, size: 24 },
  guest: { x: 50, y: 12 },
  text: { x: 50, y: 40 },
  tone: 'light',
};

export function CinematicRiad(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
