'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « Le Livre » — un livre relié de lin ivoire, vu du dessus. L'invité l'ouvre :
 * les pages tournent, s'arrêtent sur une page blanche, et le faire-part s'y
 * écrit.
 *
 * Positions provisoires, en % du cadre : à mesurer sur la plaque
 * (`public/cinematics/livre/`) dès qu'elle est montée.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'livre',
  dir: 'livre',
  hintKey: 'tapBook',
  foley: 'pages',
  foleyCues: [0.9, 1.6, 2.3],
  waits: [16, 1800, 2200, 1800, 2400],
  phaseTime: [0, 0.1, 1.8, 4, 5.8, 7],
  tap: { x: 50, y: 50, size: 30 },
  guest: { x: 50, y: 9 },
  text: { x: 62, y: 52, width: 40 },
  tone: 'ink',
};

export function CinematicLivre(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
