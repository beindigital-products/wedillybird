/**
 * Plafond d'invitations (fiches invité) d'un event, selon la grille canonique
 * (CLAUDE.md, pricing v2) : Essentiel 100, Premium 250, event d'agence 150.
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

export const GUEST_CAP_ESSENTIAL = 100;
export const GUEST_CAP_PREMIUM = 250;
export const GUEST_CAP_PRO_EVENT = 150;

export interface GuestCapSubject {
  planTier?: 'essential' | 'premium';
  pendingPlanTier?: 'essential' | 'premium';
  organizationId?: unknown;
}

/**
 * Précédence alignée sur `eventHasFeature` : le forfait particulier payé prime,
 * puis l'organisation (event pro), puis le forfait choisi à la création, enfin
 * le plancher Essentiel pour un event pas encore rattaché à un forfait.
 */
export function guestCapForEvent(event: GuestCapSubject): number {
  if (event.planTier === 'premium') return GUEST_CAP_PREMIUM;
  if (event.planTier === 'essential') return GUEST_CAP_ESSENTIAL;
  if (event.organizationId) return GUEST_CAP_PRO_EVENT;
  return event.pendingPlanTier === 'premium' ? GUEST_CAP_PREMIUM : GUEST_CAP_ESSENTIAL;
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
 * Garde « forfait payé » (FON2-001) : un event Premium choisi accepte 250
 * invités tant que rien n'est payé ; un Essentiel payé ensuite doit être
 * ramené à 100 avant de publier ou d'envoyer. Throw `INVITATION_LIMIT_EXCEEDED`.
 */
export async function assertWithinPaidGuestCap(
  ctx: QueryCtx,
  event: GuestCapSubject & { _id: Id<'events'> },
): Promise<void> {
  const count = await countEventGuests(ctx, event._id);
  if (count > guestCapForEvent(event)) throw new Error('INVITATION_LIMIT_EXCEEDED');
}
