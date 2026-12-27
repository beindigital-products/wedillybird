'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « La Flamme » — une bougie flambeau au crépuscule, une carte ivoire appuyée
 * contre le bougeoir. L'invité allume la mèche : la flamme prend et sa lueur
 * réchauffe la carte, où le faire-part s'écrit.
 *
 * Positions mesurées sur la plaque (`public/cinematics/flamme/`), en % du cadre.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'flamme',
  dir: 'flamme',
  hintKey: 'tapCandle',
  foley: 'candle',
  foleyCues: [0.8, 2.6],
  waits: [16, 1500, 1700, 1500, 2400],
  phaseTime: [0, 0.1, 1.6, 3.3, 4.8, 6],
  tap: { x: 49, y: 10, size: 22 },
  guest: { x: 53, y: 66 },
  text: { x: 53, y: 66, width: 48 },
  tone: 'ink',
};

export function CinematicFlamme(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
