'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « La Cascade » — une pyramide de coupes en cristal, une carte posée devant.
 * L'invité verse le champagne : il ruisselle de coupe en coupe et le
 * faire-part s'écrit sur la carte.
 *
 * Positions provisoires, en % du cadre : à mesurer sur la plaque
 * (`public/cinematics/champagne/`) dès qu'elle est montée.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'champagne',
  dir: 'champagne',
  hintKey: 'tapPour',
  foley: 'pour',
  foleyCues: [0.5, 2.2],
  waits: [16, 1800, 2200, 1800, 2400],
  phaseTime: [0, 0.1, 1.8, 4, 5.8, 7],
  tap: { x: 50, y: 20, size: 24 },
  guest: { x: 50, y: 8 },
  text: { x: 50, y: 76, width: 46 },
  tone: 'ink',
};

export function CinematicChampagne(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
