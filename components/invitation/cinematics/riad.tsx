'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « Le Riad » — le patio d'un riad à l'heure bleue, une lanterne de laiton près
 * du bassin. L'invité l'allume : les autres s'éclairent une à une et le
 * faire-part s'écrit dans leur lueur.
 *
 * Positions mesurées sur la plaque (`public/cinematics/riad/`), en % du cadre.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'riad',
  dir: 'riad',
  hintKey: 'tapLantern',
  foley: 'lantern',
  foleyCues: [1.2, 2.6],
  waits: [16, 1500, 1700, 1500, 2400],
  phaseTime: [0, 0.1, 1.6, 3.3, 4.8, 6],
  tap: { x: 50, y: 87, size: 24 },
  guest: { x: 50, y: 34 },
  text: { x: 50, y: 35, width: 44 },
  tone: 'light',
  guestTone: 'ink',
};

export function CinematicRiad(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
