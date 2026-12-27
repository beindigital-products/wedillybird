'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « La Riviera » — la pénombre d'une chambre de villa, des volets vert sauge
 * clos. L'invité les pousse : ils s'ouvrent sur la Méditerranée et le
 * faire-part s'écrit dans la lumière.
 *
 * Positions mesurées sur la plaque (`public/cinematics/riviera/`), en % du cadre.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'riviera',
  dir: 'riviera',
  hintKey: 'tapShutters',
  foley: 'shutters',
  foleyCues: [1.8, 3.8],
  waits: [16, 1500, 1700, 1500, 2400],
  phaseTime: [0, 0.1, 1.6, 3.3, 4.8, 6],
  tap: { x: 50, y: 40, size: 30 },
  guest: { x: 50, y: 28 },
  text: { x: 61, y: 25.4, width: 40 },
  tone: 'ink',
};

export function CinematicRiviera(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
