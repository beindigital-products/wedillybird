'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « Le Vitrail » — une vieille chapelle de pierre avant l'aube. L'invité fait
 * entrer la lumière : le soleil se lève derrière un vitrail fleuri, ses
 * couleurs se répandent sur la pierre et le faire-part s'y inscrit.
 *
 * Positions provisoires, en % du cadre : à mesurer sur la plaque
 * (`public/cinematics/vitrail/`) dès qu'elle est montée.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'vitrail',
  dir: 'vitrail',
  hintKey: 'tapLight',
  foley: 'glow',
  foleyCues: [1.2, 3],
  waits: [16, 1800, 2200, 1800, 2400],
  phaseTime: [0, 0.1, 1.8, 4, 5.8, 7],
  tap: { x: 50, y: 34, size: 28 },
  guest: { x: 50, y: 10 },
  text: { x: 50, y: 72 },
  tone: 'light',
};

export function CinematicVitrail(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
