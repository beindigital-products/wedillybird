'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « Les Lanternes » — un lac à l'heure bleue, une lanterne de papier sur le
 * ponton. L'invité l'allume du doigt : elle s'élève, des dizaines d'autres la
 * suivent, et le faire-part s'écrit dans le ciel.
 *
 * Positions mesurées sur la plaque (`public/cinematics/lanternes/`), en % du cadre.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'lanternes',
  dir: 'lanternes',
  hintKey: 'tapLantern',
  foley: 'lantern',
  foleyCues: [1.4, 2.6],
  waits: [16, 1500, 1700, 1500, 2400],
  phaseTime: [0, 0.1, 1.6, 3.3, 4.8, 6],
  tap: { x: 50, y: 80, size: 26 },
  guest: { x: 50, y: 14 },
  text: { x: 50, y: 66 },
  tone: 'light',
};

export function CinematicLanternes(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
