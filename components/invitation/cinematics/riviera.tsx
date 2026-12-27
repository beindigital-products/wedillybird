'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « La Riviera » — la pénombre d'une chambre de villa, des volets vert sauge
 * clos. L'invité les pousse : ils s'ouvrent sur la Méditerranée et le
 * faire-part s'écrit dans la lumière.
 *
 * Positions provisoires, en % du cadre : à mesurer sur la plaque
 * (`public/cinematics/riviera/`) dès qu'elle est montée.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'riviera',
  dir: 'riviera',
  hintKey: 'tapShutters',
  foley: 'shutters',
  foleyCues: [1.3, 3],
  waits: [16, 1800, 2200, 1800, 2400],
  phaseTime: [0, 0.1, 1.8, 4, 5.8, 7],
  tap: { x: 50, y: 48, size: 28 },
  guest: { x: 50, y: 10 },
  text: { x: 50, y: 40, width: 56 },
  tone: 'ink',
};

export function CinematicRiviera(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
