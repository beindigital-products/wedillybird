import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import { fetchPhotoSource } from '@/lib/photos/fetch-photo-source';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EXT_BY_CONTENT_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ eventId: string; photoId: string; locale: string }> },
): Promise<Response> {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const { eventId, photoId } = await ctx.params;
  const convex = getAuthedConvexClient();

  // listPhotosForOwner already gates on ownership — we lookup the matching
  // photo there rather than adding a dedicated `getById` query.
  let photo: {
    _id: string;
    url: string | null;
    originalUrl?: string | null;
    variants?: { large?: string; medium?: string };
    contentType: string;
    uploaderName?: string;
  } | null = null;
  try {
    const all = await convex.query(convexApi.listPhotosForOwner, {
      eventId,
    });
    photo = all.find((p) => p._id === photoId) ?? null;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (message.includes('FORBIDDEN')) {
      return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
    }
    if (message.includes('EVENT_NOT_FOUND')) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
    }
    return NextResponse.json({ error: 'UNKNOWN' }, { status: 500 });
  }

  if (
    !photo ||
    (!photo.url && !photo.originalUrl && !photo.variants?.large && !photo.variants?.medium)
  ) {
    return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  }

  const source = await fetchPhotoSource(photo);
  if (!source) {
    return NextResponse.json({ error: 'UPSTREAM_UNAVAILABLE' }, { status: 502 });
  }
  const upstream = source.response;

  const ext = EXT_BY_CONTENT_TYPE[source.contentType] ?? 'jpg';
  const filename = `wedillybird-${photoId}.${ext}`;

  return new Response(upstream.body, {
    status: 200,
    headers: {
      'Content-Type': source.contentType || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}
