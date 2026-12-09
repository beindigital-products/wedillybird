'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « La Boîte » — une boîte de papier coton nouée d'un ruban de soie. L'invité
 * touche le nœud : le ruban glisse, le couvercle se soulève, le papier de soie
 * s'ouvre sur la carte, où le faire-part s'imprime.
 *
 * Positions mesurées sur la plaque (`public/cinematics/fairepart/`), en % du cadre.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'fairepart',
  dir: 'fairepart',
  hintKey: 'tapBox',
  foley: 'box',
  foleyCues: [1.6, 3.2],
  waits: [16, 1500, 1700, 1500, 2400],
  phaseTime: [0, 0.1, 1.6, 3.3, 4.8, 6],
  tap: { x: 52, y: 49, size: 30 },
  guest: { x: 50, y: 15 },
  text: { x: 53, y: 50, width: 36 },
  tone: 'ink',
};

export function CinematicFairepart(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
