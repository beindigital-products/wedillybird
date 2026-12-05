import 'server-only';
import { notFound } from 'next/navigation';
import { convexApi, type ConvexCaller } from '@/lib/auth/convex-server';

/**
 * Un identifiant d'event mal formé (`/events/inexistant123`) fait refuser
 * l'argument par Convex (`ArgumentValidationError: Expected ID for table
 * "events"`), ce qui finissait en HTTP 500 (INT-012). Cette erreur-là est une
 * ressource introuvable, pas une panne : 404.
 */
export function isInvalidIdError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return /ArgumentValidationError|Expected ID for table/i.test(message);
}

/** `getEventById` ou 404 : id mal formé, event inconnu ou event d'un tiers. */
export async function loadEventOrNotFound(
  convex: ConvexCaller,
  eventId: string,
  requesterId: string,
) {
  let event;
  try {
    event = await convex.query(convexApi.getEventById, { eventId, requesterId });
  } catch (err) {
    if (isInvalidIdError(err)) notFound();
    throw err;
  }
  if (!event) notFound();
  return event;
}
