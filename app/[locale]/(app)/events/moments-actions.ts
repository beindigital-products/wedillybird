'use server';

import { revalidatePath } from 'next/cache';
import { getSession } from '@/lib/auth/session';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import { sanitizeMoments, type Moment } from '@/lib/rsvp/moments';

export type UpdateMomentsResult =
  | { ok: true; moments: Moment[] }
  | { ok: false; error: 'UNAUTHENTICATED' | 'FEATURE_LOCKED' | 'FORBIDDEN' | 'UNKNOWN' };

/**
 * Enregistre les moments du mariage (cérémonie, dîner, brunch…). Nettoyés
 * app-side ; la mutation Convex fait autorité (`FEATURE_LOCKED` avant Signature).
 */
export async function updateMomentsAction(
  eventId: string,
  moments: Moment[],
): Promise<UpdateMomentsResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };

  const clean = sanitizeMoments(moments);
  const convex = getAuthedConvexClient();
  try {
    const res = await convex.mutation(convexApi.updateEventMoments, { eventId, moments: clean });
    revalidatePath(`/fr/events/${eventId}`);
    revalidatePath(`/en/events/${eventId}`);
    return { ok: true, moments: res.moments };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (message.includes('FEATURE_LOCKED')) return { ok: false, error: 'FEATURE_LOCKED' };
    if (message.includes('FORBIDDEN')) return { ok: false, error: 'FORBIDDEN' };
    return { ok: false, error: 'UNKNOWN' };
  }
}
