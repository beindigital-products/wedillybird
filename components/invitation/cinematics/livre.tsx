'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « Le Livre » — un livre relié de lin ivoire, vu du dessus. L'invité l'ouvre :
 * les pages tournent, s'arrêtent sur une page blanche, et le faire-part s'y
 * écrit.
 *
 * Positions mesurées sur la plaque (`public/cinematics/livre/`), en % du cadre.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'livre',
  dir: 'livre',
  hintKey: 'tapBook',
  foley: 'pages',
  foleyCues: [1.2, 2.2, 3.2],
  waits: [16, 1500, 1700, 1500, 2400],
  phaseTime: [0, 0.1, 1.6, 3.3, 4.8, 6],
  tap: { x: 42, y: 45, size: 30 },
  guest: { x: 42, y: 45 },
  text: { x: 51, y: 50, width: 42 },
  tone: 'ink',
};

export function CinematicLivre(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
