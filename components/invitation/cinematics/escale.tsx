'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « L'Escale » — le hublot d'un avion, volet baissé. L'invité lève le volet et
 * découvre un ciel doré au-dessus des nuages, où le faire-part s'écrit.
 *
 * Positions provisoires, en % du cadre : à mesurer sur la plaque
 * (`public/cinematics/escale/`) dès qu'elle est montée.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'escale',
  dir: 'escale',
  hintKey: 'tapShade',
  foley: 'shade',
  foleyCues: [0.9, 2.4],
  waits: [16, 1800, 2200, 1800, 2400],
  phaseTime: [0, 0.1, 1.8, 4, 5.8, 7],
  tap: { x: 50, y: 44, size: 28 },
  guest: { x: 50, y: 10 },
  text: { x: 50, y: 48, width: 50 },
  tone: 'ink',
};

export function CinematicEscale(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
