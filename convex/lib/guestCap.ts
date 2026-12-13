/**
 * Plafond d'invitations (fiches invité) d'un event, selon la grille canonique
 * (grille v3) : Essentiel 120, Signature 250, Prestige (`premium`) 400,
 * mariage d'agence 200, plus les invités achetés en dépassement (blocs de 50).
 *
 * Le plafond est DÉRIVÉ du forfait à chaque lecture, jamais lu dans
 * `events.maxGuests` (valeur historique 5000 posée à la création, FON-010). Il
 * suit donc le forfait dès le paiement, sans migration ni écriture.
 *
 * Volontairement convex-local (le bundler Convex ne suit pas `lib/payments`) :
 * garder en phase avec `lib/payments/plans.ts` (`maxGuests`) et
 * `subscriptions.ts`.
 */

import type { QueryCtx } from '../_generated/server';
import type { Id } from '../_generated/dataModel';

export const GUEST_CAP_ESSENTIAL = 120;
export const GUEST_CAP_SIGNATURE = 250;
export const GUEST_CAP_PREMIUM = 400;
export const GUEST_CAP_PRO_EVENT = 200;

type CouplePlanTier = 'essential' | 'signature' | 'premium';

const CAP_BY_TIER: Record<CouplePlanTier, number> = {
  essential: GUEST_CAP_ESSENTIAL,
  signature: GUEST_CAP_SIGNATURE,
  premium: GUEST_CAP_PREMIUM,
};

export interface GuestCapSubject {
  planTier?: CouplePlanTier;
  pendingPlanTier?: CouplePlanTier;
  organizationId?: unknown;
  /** Invités achetés au-delà des 200 d'un mariage d'agence. */
  extraGuestSlots?: number;
}

/**
 * Précédence alignée sur `eventHasFeature` : le forfait particulier payé prime,
 * puis l'organisation (event pro), puis le forfait choisi à la création, enfin
 * le plancher Essentiel pour un event pas encore rattaché à un forfait.
 */
export function guestCapForEvent(event: GuestCapSubject): number {
  if (event.planTier) return CAP_BY_TIER[event.planTier];
  if (event.organizationId) return GUEST_CAP_PRO_EVENT + Math.max(0, event.extraGuestSlots ?? 0);
  return event.pendingPlanTier ? CAP_BY_TIER[event.pendingPlanTier] : GUEST_CAP_ESSENTIAL;
}

/** Nombre de fiches invité d'un event. */
export async function countEventGuests(ctx: QueryCtx, eventId: Id<'events'>): Promise<number> {
  const guests = await ctx.db
    .query('guests')
    .withIndex('by_event', (q) => q.eq('eventId', eventId))
    .collect();
  return guests.length;
}

/**
 * Garde « forfait payé » (FON2-001) : un event Prestige choisi accepte 400
 * invités tant que rien n'est payé ; un Essentiel payé ensuite doit être
 * ramené à 120 avant de publier ou d'envoyer. Throw `INVITATION_LIMIT_EXCEEDED`.
 */
export async function assertWithinPaidGuestCap(
  ctx: QueryCtx,
  event: GuestCapSubject & { _id: Id<'events'> },
): Promise<void> {
  const count = await countEventGuests(ctx, event._id);
  if (count > guestCapForEvent(event)) throw new Error('INVITATION_LIMIT_EXCEEDED');
}
