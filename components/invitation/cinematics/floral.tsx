'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « L'Éclosion » — une pivoine en bouton dans un soliflore, sur une nappe de
 * lin, au-dessus d'une carte vierge. L'invité touche le bouton : la fleur
 * s'ouvre en un seul plan, quelques pétales tombent près de la carte, et le
 * faire-part s'écrit sur la carte.
 *
 * Positions mesurées sur la plaque (`public/cinematics/floral/`), en % du cadre.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'floral',
  dir: 'floral',
  hintKey: 'tapRose',
  foley: 'bloom',
  foleyCues: [0.8],
  waits: [16, 1800, 2200, 1800, 2400],
  phaseTime: [0, 0.1, 1.8, 4, 5.8, 7],
  tap: { x: 50, y: 30, size: 30 },
  guest: { x: 50, y: 9 },
  text: { x: 50, y: 70, width: 44 },
  tone: 'ink',
};

export function CinematicFloral(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
