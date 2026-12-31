'use server';

import { revalidatePath } from 'next/cache';
import { convexApi, getConvexServerClient } from '@/lib/auth/convex-server';

type UploadUrlResult =
  | { ok: true; uploadUrl: string; s3Key: string }
  | {
      ok: false;
      error: 'INVITATION_NOT_FOUND' | 'EVENT_CLOSED' | 'INVALID_TYPE' | 'UNKNOWN';
    };

export async function createGuestUploadUrlAction(
  token: string,
  contentType: string,
  kind?: 'original',
): Promise<UploadUrlResult> {
  try {
    const convex = getConvexServerClient();
    const { uploadUrl, s3Key } = await convex.action(convexApi.createGuestS3UploadUrl, {
      token,
      contentType,
      ...(kind ? { kind } : {}),
    });
    return { ok: true, uploadUrl, s3Key };
  } catch (err) {
    // Log côté serveur (visible dans les logs Vercel) — sinon l'erreur est
    // mappée en `UNKNOWN` → "Une erreur est survenue" générique côté UI et
    // on perd toute trace (cas du fix CSP mai 2026, debuggué via DevTools).
    console.error('[gallery] createGuestUploadUrlAction failed', err);
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (message.includes('INVITATION_NOT_FOUND'))
      return { ok: false, error: 'INVITATION_NOT_FOUND' };
    if (message.includes('EVENT_CLOSED')) return { ok: false, error: 'EVENT_CLOSED' };
    if (message.includes('INVALID_CONTENT_TYPE')) return { ok: false, error: 'INVALID_TYPE' };
    return { ok: false, error: 'UNKNOWN' };
  }
}

type ConfirmUploadResult = { ok: true; id: string } | { ok: false; error: string };

export async function attachGuestOriginalAction(input: {
  token: string;
  s3Key: string;
  originalS3Key: string;
  sizeBytes: number;
}): Promise<{ ok: boolean }> {
  try {
    const convex = getConvexServerClient();
    await convex.mutation(convexApi.attachGuestOriginal, input);
    return { ok: true };
  } catch (err) {
    console.error('[gallery] attachGuestOriginalAction failed', err);
    return { ok: false };
  }
}

export async function confirmGuestUploadAction(input: {
  token: string;
  s3Key: string;
  sizeBytes: number;
  contentType: string;
  width?: number;
  height?: number;
  uploaderName?: string;
}): Promise<ConfirmUploadResult> {
  try {
    const convex = getConvexServerClient();
    const { id } = await convex.mutation(convexApi.confirmGuestUpload, input);
    revalidatePath(`/i/${input.token}/gallery`);
    return { ok: true, id };
  } catch (err) {
    console.error('[gallery] confirmGuestUploadAction failed', err);
    return { ok: false, error: err instanceof Error ? err.message : 'UNKNOWN' };
  }
}

type FaceSearchResult =
  | { ok: true; photoIds: string[]; matchCount: number }
  | { ok: false; error: string };

export async function faceSearchGuestAction(
  token: string,
  selfieBase64: string,
): Promise<FaceSearchResult> {
  try {
    const convex = getConvexServerClient();
    // L'eventId est résolu côté Convex via le guestToken — on délègue
    // l'authentification au token (l'invité n'a pas de session).
    const data = await convex.query(convexApi.getGuestByToken, { token });
    if (!data) return { ok: false, error: 'INVALID_TOKEN' };

    const result = await convex.action(convexApi.searchPhotosByFace, {
      eventId: data.event._id,
      selfieBase64,
      guestToken: token,
    });
    if (result.ok) {
      return { ok: true, photoIds: result.photoIds, matchCount: result.matchCount };
    }
    return { ok: false, error: result.error };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (message.includes('NO_FACE_DETECTED')) return { ok: false, error: 'NO_FACE_DETECTED' };
    if (message.includes('NO_COLLECTION_YET')) return { ok: false, error: 'NO_COLLECTION_YET' };
    if (message.includes('FACE_SEARCH_DISABLED'))
      return { ok: false, error: 'FACE_SEARCH_DISABLED' };
    if (message.includes('RATE_LIMITED')) return { ok: false, error: 'RATE_LIMITED' };
    if (message.includes('INVALID_TOKEN')) return { ok: false, error: 'INVALID_TOKEN' };
    if (message.includes('FORBIDDEN')) return { ok: false, error: 'FORBIDDEN' };
    return { ok: false, error: 'UNKNOWN' };
  }
}
