import { describe, expect, it } from 'vitest';
import { splitIntoZipParts, ZIP_PART_MAX_BYTES, ZIP_PART_MAX_FILES } from '@/lib/photos/zip-parts';

const photo = (i: number, bytes: number) => ({
  _id: `p${String(i).padStart(4, '0')}`,
  createdAt: i,
  bytes,
});

describe('splitIntoZipParts', () => {
  it('keeps a small gallery in one part', () => {
    expect(splitIntoZipParts([photo(1, 1000), photo(2, 1000)])).toHaveLength(1);
  });

  it('returns no part for an empty gallery', () => {
    expect(splitIntoZipParts([])).toEqual([]);
  });

  it('splits 1000 originals of 5 MB into parts under both caps', () => {
    const items = Array.from({ length: 1000 }, (_, i) => photo(i, 5 * 1024 * 1024));
    const parts = splitIntoZipParts(items);
    expect(parts.length).toBeGreaterThan(10);
    for (const part of parts) {
      expect(part.length).toBeLessThanOrEqual(ZIP_PART_MAX_FILES);
      expect(part.reduce((n, p) => n + p.bytes, 0)).toBeLessThanOrEqual(ZIP_PART_MAX_BYTES);
    }
    expect(parts.flat()).toHaveLength(1000);
  });

  it('is chronological and does not depend on input order', () => {
    const parts = splitIntoZipParts([photo(3, 1), photo(1, 1), photo(2, 1)]);
    expect(parts[0]!.map((p) => p.createdAt)).toEqual([1, 2, 3]);
  });

  it('puts a photo heavier than the cap in its own part', () => {
    const parts = splitIntoZipParts([photo(1, 10), photo(2, ZIP_PART_MAX_BYTES + 1), photo(3, 10)]);
    expect(parts.map((p) => p.length)).toEqual([1, 1, 1]);
  });
});
