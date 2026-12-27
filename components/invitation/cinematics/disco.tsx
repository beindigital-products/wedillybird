'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « La Boule à facettes » — une salle de bal plongée dans le noir. L'invité
 * lance la fête : la boule à facettes se met à tourner, la lumière se
 * disperse sur les murs et le faire-part s'écrit dans ses éclats.
 *
 * Positions mesurées sur la plaque (`public/cinematics/disco/`), en % du cadre.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'disco',
  dir: 'disco',
  hintKey: 'tapParty',
  foley: 'sparkle',
  foleyCues: [1.0, 2.8],
  waits: [16, 1500, 1700, 1500, 2400],
  phaseTime: [0, 0.1, 1.6, 3.3, 4.8, 6],
  tap: { x: 50, y: 18, size: 30 },
  guest: { x: 50, y: 55 },
  text: { x: 50, y: 56, width: 64 },
  tone: 'light',
};

export function CinematicDisco(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
