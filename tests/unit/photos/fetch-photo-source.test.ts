import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchPhotoSource } from '@/lib/photos/fetch-photo-source';

const ok = () => new Response(new Uint8Array([1, 2, 3]), { status: 200 });
const gone = () => new Response('', { status: 404 });

afterEach(() => vi.unstubAllGlobals());

describe('fetchPhotoSource', () => {
  it('prefers the full-resolution original over the working copy', async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok());
    vi.stubGlobal('fetch', fetchMock);
    const src = await fetchPhotoSource({
      originalUrl: 'https://cdn/originals/a.jpg',
      url: 'https://cdn/incoming/a.jpg',
      contentType: 'image/jpeg',
    });
    expect(fetchMock.mock.calls[0]![0]).toBe('https://cdn/originals/a.jpg');
    expect(src?.fromVariant).toBe(false);
  });

  it('serves the uploaded file while it exists', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok()));
    const src = await fetchPhotoSource({
      url: 'https://cdn/incoming/a.jpg',
      variants: { large: 'https://cdn/processed/a/large.webp' },
      contentType: 'image/jpeg',
    });
    expect(src?.fromVariant).toBe(false);
    expect(src?.contentType).toBe('image/jpeg');
  });

  it('falls back to the large variant once the upload is expired', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation((url: string) =>
        Promise.resolve(url.includes('incoming') ? gone() : ok()),
      );
    vi.stubGlobal('fetch', fetchMock);
    const src = await fetchPhotoSource({
      url: 'https://cdn/incoming/a.jpg',
      variants: { large: 'https://cdn/processed/a/large.webp' },
      contentType: 'image/jpeg',
    });
    expect(src?.fromVariant).toBe(true);
    expect(src?.contentType).toBe('image/webp');
  });

  it('returns null when nothing is reachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network')));
    expect(
      await fetchPhotoSource({ url: 'https://cdn/x.jpg', contentType: 'image/jpeg' }),
    ).toBeNull();
  });
});
