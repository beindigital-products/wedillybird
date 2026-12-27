'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « Le Vinyle » — une platine en noyer vue du dessus, un disque crème et, sous
 * la platine, une carte ivoire vierge. L'invité pose le diamant : le disque se
 * met à tourner et le faire-part s'écrit sur la carte.
 *
 * Positions provisoires, en % du cadre : à mesurer sur la plaque
 * (`public/cinematics/vinyle/`) dès qu'elle est montée.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'vinyle',
  dir: 'vinyle',
  hintKey: 'tapNeedle',
  foley: 'needle',
  foleyCues: [0.5, 1.6],
  waits: [16, 1800, 2200, 1800, 2400],
  phaseTime: [0, 0.1, 1.8, 4, 5.8, 7],
  tap: { x: 62, y: 30, size: 24 },
  guest: { x: 50, y: 8 },
  text: { x: 50, y: 78, width: 52 },
  tone: 'ink',
};

export function CinematicVinyle(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
