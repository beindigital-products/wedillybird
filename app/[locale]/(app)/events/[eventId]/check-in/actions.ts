'use server';

import { revalidatePath } from 'next/cache';
import { getSession } from '@/lib/auth/session';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';

export type CheckInResult =
  | {
      ok: true;
      alreadyCheckedIn: boolean;
      checkedInAt: number;
      guest: {
        _id: string;
        fullName: string;
        category?: string;
        plusOnesAllowed: number;
        rsvpStatus: 'pending' | 'attending' | 'declined' | 'maybe';
      };
      /** Pointé à un moment auquel l'invité n'est pas convié. */
      notInvited?: boolean;
      /** Réponse de l'invité pour le moment pointé. */
      momentStatus?: 'pending' | 'attending' | 'declined' | 'maybe';
    }
  | { ok: false; error: 'UNAUTHORIZED' | 'GUEST_NOT_FOUND' | 'GUEST_WRONG_EVENT' | 'UNKNOWN' };

export async function checkInByTokenAction(
  eventId: string,
  token: string,
  momentId?: string,
): Promise<CheckInResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHORIZED' };

  try {
    const convex = getAuthedConvexClient();
    const result = await convex.mutation(convexApi.checkInByToken, {
      token,
      eventId,
      ...(momentId ? { momentId } : {}),
    });
    revalidatePath(`/events/${eventId}/check-in`);
    return {
      ok: true,
      alreadyCheckedIn: result.alreadyCheckedIn,
      checkedInAt: result.checkedInAt,
      guest: result.guest,
      ...(result.notInvited ? { notInvited: true } : {}),
      ...(result.momentStatus ? { momentStatus: result.momentStatus } : {}),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (message === 'GUEST_NOT_FOUND') return { ok: false, error: 'GUEST_NOT_FOUND' };
    if (message === 'GUEST_WRONG_EVENT') return { ok: false, error: 'GUEST_WRONG_EVENT' };
    if (message === 'FORBIDDEN') return { ok: false, error: 'UNAUTHORIZED' };
    return { ok: false, error: 'UNKNOWN' };
  }
}

export async function undoCheckInAction(
  eventId: string,
  guestId: string,
  momentId?: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHORIZED' };

  try {
    const convex = getAuthedConvexClient();
    await convex.mutation(convexApi.undoCheckIn, {
      guestId,
      ...(momentId ? { momentId } : {}),
    });
    revalidatePath(`/events/${eventId}/check-in`);
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    return { ok: false, error: message };
  }
}
