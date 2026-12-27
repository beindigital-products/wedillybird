import { eventHasFeature } from './entitlements';

/**
 * Ce que la page de mariage offre selon la formule de l'event. Un seul endroit
 * à modifier pour déplacer une fonction d'une formule à l'autre.
 *
 * - Textes, programme, lieu, calendrier, itinéraire, tenue, hébergements,
 *   cadeaux, FAQ, contacts, annonce : toutes formules.
 * - Galerie photos du couple : 6 photos en Essentiel (ou avant paiement),
 *   12 dès Signature et sur les events Pro.
 * - Plan de table visible par l'invité : dès Signature (feature `seatingPlan`).
 * - Musique : bibliothèque pour tous ; fichier perso et thèmes d'ouverture dès
 *   Signature (feature `cinematicInvitation`, cf. `invitationDesign.ts`).
 */
export const GALLERY_LIMIT_BASE = 6;
export const GALLERY_LIMIT_FULL = 12;

type PlanEvent = {
  planTier?: 'essential' | 'signature' | 'premium';
  organizationId?: unknown;
};

export function maxGalleryPhotos(event: PlanEvent): number {
  return event.planTier === 'signature' ||
    event.planTier === 'premium' ||
    (!event.planTier && event.organizationId)
    ? GALLERY_LIMIT_FULL
    : GALLERY_LIMIT_BASE;
}

export function invitationLimits(event: PlanEvent) {
  return {
    maxGalleryPhotos: maxGalleryPhotos(event),
    guestSeating: eventHasFeature(event, 'seatingPlan'),
  };
}
