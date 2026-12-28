import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import { createZipStream, safeZipEntryName, type ZipStreamEntry } from '@/lib/photos/zip-stream';
import { canDownloadGalleryZip } from '@/lib/gallery/zip-access';
import { fetchPhotoSource } from '@/lib/photos/fetch-photo-source';
import { sortForZip, splitIntoZipParts } from '@/lib/photos/zip-parts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Vercel Fluid Compute caps Next 16 routes at 300 s by default. We accept
// that limit for galleries up to ~1 000 photos; larger archives will need
// to be moved to a Lambda/Step Function (see BACKLOG.md).
export const maxDuration = 300;

const EXT_BY_CONTENT_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

interface ApprovedPhoto {
  _id: string;
  url: string | null;
  originalUrl?: string | null;
  variants?: { large?: string; medium?: string };
  uploaderName?: string;
  contentType: string;
  createdAt: number;
  bytes: number;
}

export async function GET(
  req: Request,
  ctx: { params: Promise<{ eventId: string; locale: string }> },
): Promise<Response> {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const { eventId } = await ctx.params;
  const convex = getAuthedConvexClient();

  let event;
  try {
    event = await convex.query(convexApi.getEventById, {
      eventId,
    });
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
  if (!event) {
    return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  }

  // Gate par formule : le téléchargement ZIP de la galerie est une feature
  // Premium (cf. PREMIUM_EXTRA_FEATURES dans lib/payments/plans.ts), aussi
  // débloquée par l'upsell HD post-event (+29 €) pour un Essentiel. Sans ce
  // check, l'archive serait accessible via l'URL directe alors que l'UI la
  // réserve à ces formules. Cohérent avec `eventHasFeature` côté Convex.
  if (!canDownloadGalleryZip(event)) {
    return NextResponse.json({ error: 'FEATURE_NOT_IN_PLAN' }, { status: 403 });
  }

  let photos: ApprovedPhoto[];
  try {
    const all = await convex.query(convexApi.listPhotosForOwner, {
      eventId,
      status: 'approved',
    });
    photos = all.flatMap((p) => {
      if (!p.url && !p.originalUrl && !p.variants?.large && !p.variants?.medium) return [];
      return [
        {
          _id: p._id,
          url: p.url,
          originalUrl: p.originalUrl,
          variants: p.variants,
          uploaderName: p.uploaderName,
          contentType: p.contentType,
          createdAt: p.createdAt,
          bytes: p.originalSizeBytes ?? p.sizeBytes,
        },
      ];
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (message.includes('FORBIDDEN')) {
      return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
    }
    return NextResponse.json({ error: 'UNKNOWN' }, { status: 500 });
  }

  if (photos.length === 0) {
    return NextResponse.json({ error: 'NO_APPROVED_PHOTOS' }, { status: 404 });
  }

  // Un seul ZIP ne tient pas dans les 300 s d'une route quand la galerie pèse
  // plusieurs Go (originaux) : on sert une partie à la fois. Sans `?part=`, une
  // petite galerie part en un ZIP ; une grande renvoie vers la page galerie,
  // qui liste les parties.
  const parts = splitIntoZipParts(photos);
  const partParam = new URL(req.url).searchParams.get('part');
  if (partParam === null && parts.length > 1) {
    const { locale } = await ctx.params;
    return NextResponse.redirect(new URL(`/${locale}/events/${eventId}/gallery`, req.url), 303);
  }
  const partNumber = partParam === null ? 1 : Number(partParam);
  if (!Number.isInteger(partNumber) || partNumber < 1 || partNumber > parts.length) {
    return NextResponse.json({ error: 'PART_NOT_FOUND' }, { status: 404 });
  }
  const offset = parts.slice(0, partNumber - 1).reduce((n, part) => n + part.length, 0);
  const suffix = parts.length > 1 ? `-partie-${partNumber}-sur-${parts.length}` : '';
  const zipName = `${event.slug || 'galerie'}-photos${suffix}.zip`;
  const stream = createZipStream(toZipEntries(parts[partNumber - 1]!, offset));

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${zipName}"`,
      'Cache-Control': 'no-store',
    },
  });
}

async function* toZipEntries(
  photos: ApprovedPhoto[],
  offset: number,
): AsyncIterable<ZipStreamEntry> {
  // Build a stable, collision-free filename for each photo. Sorted by
  // createdAt ascending so the archive lists oldest first (chronological).
  const sorted = sortForZip(photos);
  const used = new Set<string>();
  const missing: string[] = [];

  for (const [index, photo] of sorted.entries()) {
    const ext = EXT_BY_CONTENT_TYPE[photo.contentType] ?? 'jpg';
    const prefix = String(offset + index + 1).padStart(4, '0');
    const author = photo.uploaderName
      ? `_${safeZipEntryName(photo.uploaderName, 'invite').slice(0, 40)}`
      : '';
    let name = `${prefix}${author}.${ext}`;
    let suffix = 1;
    while (used.has(name)) {
      name = `${prefix}${author}_${suffix}.${ext}`;
      suffix += 1;
    }
    used.add(name);

    const source = await fetchPhotoSource(photo);
    if (!source) {
      // Never drop a photo silently: list it in MISSING.txt inside the archive.
      missing.push(name);
      continue;
    }
    // A variant is WebP: fix the extension so the file opens correctly.
    const entryName = source.fromVariant ? name.replace(/\.[^.]+$/, '.webp') : name;

    yield { name: entryName, body: source.response.body! };
  }

  if (missing.length > 0) {
    const text =
      `Ces ${missing.length} photo(s) n'ont pas pu être récupérées et ne sont pas dans l'archive :\n` +
      missing.map((n) => `- ${n}`).join('\n') +
      '\nContactez le support : contact@wedillybird.com\n';
    yield { name: 'MISSING.txt', body: streamOf(text) };
  }
}

function streamOf(text: string): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
}
