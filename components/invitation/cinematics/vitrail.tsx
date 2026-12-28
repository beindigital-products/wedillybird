'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « Le Vitrail » — une vieille chapelle de pierre avant l'aube. L'invité fait
 * entrer la lumière : le soleil se lève derrière un vitrail fleuri, ses
 * couleurs se répandent sur la pierre et le faire-part s'y inscrit.
 *
 * Positions mesurées sur la plaque (`public/cinematics/vitrail/`), en % du cadre.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'vitrail',
  dir: 'vitrail',
  hintKey: 'tapLight',
  foley: 'glow',
  foleyCues: [1.2, 3.4],
  waits: [16, 1500, 1700, 1500, 2400],
  phaseTime: [0, 0.1, 1.6, 3.3, 4.8, 6],
  tap: { x: 50, y: 30, size: 30 },
  guest: { x: 50, y: 66 },
  text: { x: 50, y: 67, width: 64 },
  tone: 'light',
};

export function CinematicVitrail(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
