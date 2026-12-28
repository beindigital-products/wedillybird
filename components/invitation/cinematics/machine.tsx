'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « La Machine à écrire » — une machine à écrire ancienne vert sauge, une
 * feuille engagée. L'invité appuie sur une touche : les touches crépitent et
 * le faire-part apparaît sur la feuille.
 *
 * Positions mesurées sur la plaque (`public/cinematics/machine/`), en % du cadre.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'machine',
  dir: 'machine',
  hintKey: 'tapKey',
  foley: 'keys',
  foleyCues: [0.6, 3.6],
  waits: [16, 1500, 1700, 1500, 2400],
  phaseTime: [0, 0.1, 1.6, 3.3, 4.8, 6],
  tap: { x: 50, y: 78, size: 28 },
  guest: { x: 56, y: 35 },
  text: { x: 60, y: 34, width: 42 },
  tone: 'ink',
};

export function CinematicMachine(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
