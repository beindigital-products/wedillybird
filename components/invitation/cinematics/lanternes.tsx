'use client';

import { PhotoScene, type PhotoSceneConfig } from './photo-scene';
import type { CinematicSceneProps } from './shared';

/**
 * « Les Lanternes » — un lac à l'heure bleue, une lanterne de papier sur le
 * ponton. L'invité l'allume du doigt : la flamme prend lentement, la lanterne
 * s'élève au-dessus de l'eau, puis la caméra la suit vers le ciel où d'autres
 * lanternes montent de la rive. Le faire-part s'écrit dans le ciel dégagé.
 *
 * Plaque de 11 s (`public/cinematics/lanternes/`) :
 *  - 0 → 2,2 s : la flamme prend, la lueur gagne le papier et le ponton ;
 *  - 2,2 → 6,1 s : la lanterne décolle et dérive au-dessus du lac, quelques
 *    lanternes lointaines montent de la rive (plan fixe) ;
 *  - 6,1 → 11 s : lent panoramique vertical vers le ciel, d'autres lanternes
 *    s'élèvent ; image finale = ciel, centre dégagé entre 25 et 52 % du cadre.
 *
 * Positions mesurées sur `poster.jpg` (cible, prénom) et `still.jpg` (texte),
 * en % du cadre.
 */
const CONFIG: PhotoSceneConfig = {
  id: 'lanternes',
  dir: 'lanternes',
  hintKey: 'tapLantern',
  foley: 'lantern',
  // Décollage de la lanterne, puis les autres lanternes qui montent.
  foleyCues: [2.2, 6.4],
  // go · open (décollage) · reveal (ciel dégagé) · named · settled.
  waits: [16, 2184, 7200, 800, 3000],
  phaseTime: [0, 0.1, 2.2, 9.4, 10.2, 10.9],
  tap: { x: 50, y: 80, size: 26 },
  guest: { x: 50, y: 14 },
  text: { x: 50, y: 40 },
  tone: 'light',
};

export function CinematicLanternes(props: CinematicSceneProps) {
  return <PhotoScene {...props} config={CONFIG} />;
}
