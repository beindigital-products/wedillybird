'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « Les Portes » — les grandes portes d'un château, la nuit. L'invité touche
 * les poignées : les battants s'ouvrent sur la salle de bal aux chandelles, où
 * le faire-part s'inscrit à l'encre dans la lumière.
 *
 * Positions mesurées sur la plaque (`public/cinematics/royal/`), en % du cadre.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'royal',
  dir: 'royal',
  hintKey: 'tapDoors',
  foley: 'doors',
  foleyCues: [2],
  waits: [16, 1500, 1700, 1500, 2400],
  phaseTime: [0, 0.1, 1.6, 3.3, 4.8, 6],
  tap: { x: 50, y: 44, size: 34 },
  guest: { x: 50, y: 24 },
  text: { x: 50, y: 50, width: 32 },
  tone: 'ink',
};

export function CinematicRoyal(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
