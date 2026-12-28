'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « Le Vinyle » — une platine en noyer vue du dessus, un disque crème et, sous
 * la platine, une carte ivoire vierge. L'invité pose le diamant : le disque se
 * met à tourner et le faire-part s'écrit sur la carte.
 *
 * Positions mesurées sur la plaque (`public/cinematics/vinyle/`), en % du cadre.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'vinyle',
  dir: 'vinyle',
  hintKey: 'tapNeedle',
  foley: 'needle',
  foleyCues: [0.9, 2.4],
  waits: [16, 1500, 1700, 1500, 2400],
  phaseTime: [0, 0.1, 1.6, 3.3, 4.8, 6],
  tap: { x: 52, y: 20, size: 26 },
  guest: { x: 37, y: 68 },
  text: { x: 37, y: 69, width: 50 },
  tone: 'ink',
};

export function CinematicVinyle(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
