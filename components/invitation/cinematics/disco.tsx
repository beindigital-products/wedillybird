'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « La Boule à facettes » — une salle de bal plongée dans le noir. L'invité
 * lance la fête : la boule à facettes se met à tourner, la lumière se
 * disperse sur les murs et le faire-part s'écrit dans ses éclats.
 *
 * Positions provisoires, en % du cadre : à mesurer sur la plaque
 * (`public/cinematics/disco/`) dès qu'elle est montée.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'disco',
  dir: 'disco',
  hintKey: 'tapParty',
  foley: 'sparkle',
  foleyCues: [0.9, 2.4],
  waits: [16, 1800, 2200, 1800, 2400],
  phaseTime: [0, 0.1, 1.8, 4, 5.8, 7],
  tap: { x: 50, y: 28, size: 28 },
  guest: { x: 50, y: 9 },
  text: { x: 50, y: 68 },
  tone: 'light',
};

export function CinematicDisco(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
