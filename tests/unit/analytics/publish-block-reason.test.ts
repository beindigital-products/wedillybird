import { describe, expect, it } from 'vitest';
import { publishBlockReason } from '@/lib/analytics/publish-block-reason';

describe('publishBlockReason', () => {
  it('extracts a known code from a Convex error message', () => {
    expect(
      publishBlockReason('[CONVEX M(events:publish)] Uncaught Error: PAYG_CREDIT_REQUIRED'),
    ).toBe('PAYG_CREDIT_REQUIRED');
    expect(publishBlockReason('Error: STUDIO_FAIR_USE_REACHED at handler')).toBe(
      'STUDIO_FAIR_USE_REACHED',
    );
  });

  it('falls back to UNKNOWN without leaking the raw message', () => {
    expect(publishBlockReason('network down for event k17abc')).toBe('UNKNOWN');
  });
});
