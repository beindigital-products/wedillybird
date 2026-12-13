import { Cormorant_Garamond, Playfair_Display } from 'next/font/google';
import type { StationeryType } from '@/lib/invitation/stationery';

// Typographies alternatives de la papeterie. Bodoni Moda (--font-bodoni,
// chargée par le layout) est la police par défaut : rien à charger pour elle. Pas de preload : la
// police n'est téléchargée que si un couple l'a choisie.
const cormorant = Cormorant_Garamond({
  variable: '--font-st-cormorant',
  weight: ['400', '500'],
  style: ['italic'],
  subsets: ['latin'],
  display: 'swap',
  preload: false,
});

const playfair = Playfair_Display({
  variable: '--font-st-playfair',
  weight: ['400', '500'],
  style: ['italic'],
  subsets: ['latin'],
  display: 'swap',
  preload: false,
});

/** Classe qui déclare la variable CSS de la police choisie (vide pour Bodoni). */
export function stationeryFontClass(type: StationeryType): string {
  if (type === 'cormorant') return cormorant.variable;
  if (type === 'playfair') return playfair.variable;
  return '';
}
