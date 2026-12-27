'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « La Cascade » — une pyramide de coupes en cristal sur une nappe blanche.
 * L'invité verse le champagne : il ruisselle de coupe en coupe et le
 * faire-part s'écrit sur le tombé de la nappe.
 *
 * Positions mesurées sur la plaque (`public/cinematics/champagne/`), en % du cadre.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'champagne',
  dir: 'champagne',
  hintKey: 'tapPour',
  foley: 'pour',
  foleyCues: [0.3, 2.4],
  waits: [16, 1500, 1700, 1500, 2400],
  phaseTime: [0, 0.1, 1.6, 3.3, 4.8, 6],
  tap: { x: 50, y: 14, size: 26 },
  guest: { x: 50, y: 70 },
  text: { x: 50, y: 72, width: 60 },
  tone: 'ink',
};

export function CinematicChampagne(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
