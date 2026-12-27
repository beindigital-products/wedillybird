'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « La Machine à écrire » — une machine à écrire ancienne vert sauge, une
 * feuille engagée. L'invité appuie sur une touche : les touches crépitent et
 * le faire-part apparaît sur la feuille.
 *
 * Positions provisoires, en % du cadre : à mesurer sur la plaque
 * (`public/cinematics/machine/`) dès qu'elle est montée.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'machine',
  dir: 'machine',
  hintKey: 'tapKey',
  foley: 'keys',
  foleyCues: [0.15, 2.3],
  waits: [16, 1800, 2200, 1800, 2400],
  phaseTime: [0, 0.1, 1.8, 4, 5.8, 7],
  tap: { x: 50, y: 78, size: 24 },
  guest: { x: 50, y: 8 },
  text: { x: 50, y: 30, width: 48 },
  tone: 'ink',
};

export function CinematicMachine(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
