'use client';

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import { asCinematicId, type CinematicId } from './registry';
import { CinematicSceau } from './sceau';
import type { CinematicSceneProps } from './shared';

/**
 * Sélectionne et rend la cinématique choisie par le couple/l'agence.
 *
 * Chaque thème est chargé dynamiquement : l'invité ne télécharge que le
 * thème de SON invitation. `seal` (défaut) est « Le Sceau » photoréaliste,
 * importé statiquement — c'est le chemin le plus fréquent. (L'enveloppe CSS
 * v3, `Cinematic2`, reste utilisée par la landing.)
 */
const THEMES: Record<Exclude<CinematicId, 'seal'>, ComponentType<CinematicSceneProps>> = {
  fairepart: dynamic(() => import('./fairepart').then((m) => m.CinematicFairepart)),
  royal: dynamic(() => import('./royal').then((m) => m.CinematicRoyal)),
  floral: dynamic(() => import('./floral').then((m) => m.CinematicFloral)),
  cake: dynamic(() => import('./cake').then((m) => m.CinematicCake)),
  voyage: dynamic(() => import('./voyage').then((m) => m.CinematicVoyage)),
  theatre: dynamic(() => import('./theatre').then((m) => m.CinematicTheatre)),
  etoiles: dynamic(() => import('./etoiles').then((m) => m.CinematicEtoiles)),
  lanternes: dynamic(() => import('./lanternes').then((m) => m.CinematicLanternes)),
  rivage: dynamic(() => import('./rivage').then((m) => m.CinematicRivage)),
  feux: dynamic(() => import('./feux').then((m) => m.CinematicFeux)),
  deco: dynamic(() => import('./deco').then((m) => m.CinematicDeco)),
  'jardin-japonais': dynamic(() =>
    import('./jardin-japonais').then((m) => m.CinematicJardinJaponais),
  ),
};

export type CinematicPlayerProps = CinematicSceneProps & {
  /** Id de cinématique (`invitationCinematic` de l'event) — défaut sceau. */
  cinematic?: string | null;
};

export function CinematicPlayer({ cinematic, ...props }: CinematicPlayerProps) {
  const id = asCinematicId(cinematic);
  if (id === 'seal') return <CinematicSceau {...props} />;
  const Theme = THEMES[id];
  return <Theme {...props} />;
}
