'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « La Flamme » — une bougie flambeau au crépuscule, une carte ivoire appuyée
 * contre le bougeoir. L'invité allume la mèche : la flamme prend et sa lueur
 * réchauffe la carte, où le faire-part s'écrit.
 *
 * Positions provisoires, en % du cadre : à mesurer sur la plaque
 * (`public/cinematics/flamme/`) dès qu'elle est montée.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'flamme',
  dir: 'flamme',
  hintKey: 'tapCandle',
  foley: 'candle',
  foleyCues: [1.2, 2.6],
  waits: [16, 1800, 2200, 1800, 2400],
  phaseTime: [0, 0.1, 1.8, 4, 5.8, 7],
  tap: { x: 50, y: 24, size: 22 },
  guest: { x: 50, y: 9 },
  text: { x: 50, y: 70, width: 46 },
  tone: 'ink',
};

export function CinematicFlamme(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
