'use server';

import { revalidatePath } from 'next/cache';
import { getSession } from '@/lib/auth/session';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import { captureServer, EVENTS } from '@/lib/analytics/posthog-server';
import { publishBlockReason } from '@/lib/analytics/publish-block-reason';

type WeddingActionResult =
  | { ok: true; status: 'draft' | 'active' | 'archived' | 'cancelled' }
  | { ok: false; error: string };

/** Publie / dépublie un mariage (back-office agence). */
export async function togglePublishAction(
  eventId: string,
  publish: boolean,
): Promise<WeddingActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };
  const convex = getAuthedConvexClient();
  try {
    const r = publish
      ? await convex.mutation(convexApi.publishEvent, { eventId })
      : await convex.mutation(convexApi.unpublishEvent, { eventId });
    revalidatePath(`/pro/weddings/${eventId}`);
    if (publish) {
      await captureServer({
        distinctId: session.userId,
        event: EVENTS.eventPublished,
        properties: { event_id: eventId, surface: 'pro' },
      });
    }
    return { ok: true, status: r.status };
  } catch (e) {
    const message = e instanceof Error ? e.message : 'UNKNOWN';
    if (publish) {
      await captureServer({
        distinctId: session.userId,
        event: EVENTS.eventPublishBlocked,
        properties: { event_id: eventId, surface: 'pro', reason: publishBlockReason(message) },
      });
    }
    return { ok: false, error: message };
  }
}
