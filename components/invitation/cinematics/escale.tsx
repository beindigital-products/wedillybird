'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « L'Escale » — le hublot d'un avion, volet baissé. L'invité lève le volet et
 * découvre un ciel doré au-dessus des nuages, où le faire-part s'écrit.
 *
 * Positions mesurées sur la plaque (`public/cinematics/escale/`), en % du cadre.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'escale',
  dir: 'escale',
  hintKey: 'tapShade',
  foley: 'shade',
  foleyCues: [1.2, 3.2],
  waits: [16, 1500, 1700, 1500, 2400],
  phaseTime: [0, 0.1, 1.6, 3.3, 4.8, 6],
  tap: { x: 50, y: 47, size: 30 },
  guest: { x: 50, y: 45 },
  text: { x: 50, y: 42, width: 46 },
  tone: 'ink',
};

export function CinematicEscale(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
