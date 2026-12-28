import { describe, expect, it, vi } from 'vitest';
import { MAX_ORIGINAL_UPLOAD_BYTES, uploadOriginalBestEffort } from '@/lib/photos/upload-original';

const urlOk = () =>
  Promise.resolve({
    ok: true as const,
    uploadUrl: 'https://s3/put',
    s3Key: 'originals/e/u.jpg',
  });

function base(overrides: Partial<Parameters<typeof uploadOriginalBestEffort>[0]> = {}) {
  return {
    file: new Blob(['x'.repeat(10)], { type: 'image/jpeg' }),
    contentType: 'image/jpeg',
    workingS3Key: 'incoming/e/w.jpg',
    getUploadUrl: urlOk,
    attach: vi.fn().mockResolvedValue({ ok: true }),
    fetchImpl: vi.fn().mockResolvedValue({ ok: true }) as unknown as typeof fetch,
    ...overrides,
  };
}

describe('uploadOriginalBestEffort', () => {
  it('uploads the original and attaches it to the working copy', async () => {
    const input = base();
    expect(await uploadOriginalBestEffort(input)).toBe(true);
    expect(input.attach).toHaveBeenCalledWith({
      s3Key: 'incoming/e/w.jpg',
      originalS3Key: 'originals/e/u.jpg',
      sizeBytes: 10,
    });
  });

  it('returns false and never throws when the network fails', async () => {
    const input = base({ fetchImpl: vi.fn().mockRejectedValue(new Error('offline')) as never });
    expect(await uploadOriginalBestEffort(input)).toBe(false);
    expect(input.attach).not.toHaveBeenCalled();
  });

  it('aborts when the upload exceeds the timeout', async () => {
    const fetchImpl = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const input = base({ fetchImpl: fetchImpl as never, timeoutMs: 20 });
    expect(await uploadOriginalBestEffort(input)).toBe(false);
    expect(input.attach).not.toHaveBeenCalled();
  });

  it('skips files above the original size cap', async () => {
    const big = { size: MAX_ORIGINAL_UPLOAD_BYTES + 1 } as Blob;
    const input = base({ file: big });
    expect(await uploadOriginalBestEffort(input)).toBe(false);
    expect(input.fetchImpl).not.toHaveBeenCalled();
  });

  it('returns false when the S3 PUT is refused', async () => {
    const input = base({ fetchImpl: vi.fn().mockResolvedValue({ ok: false }) as never });
    expect(await uploadOriginalBestEffort(input)).toBe(false);
  });
});
