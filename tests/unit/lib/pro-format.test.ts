import { describe, expect, it } from 'vitest';
import { formatDateFr, formatEurMinor } from '../../../lib/pro/format';

const norm = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');

describe('pro format locale', () => {
  it('formatEurMinor defaults to fr', () => {
    expect(norm(formatEurMinor(1_800_000))).toBe('18 000 €');
    expect(norm(formatEurMinor(1_800_000, 'fr'))).toBe(norm(formatEurMinor(1_800_000)));
  });
  it('formatEurMinor en uses en-GB style', () => {
    expect(formatEurMinor(1_800_000, 'en')).toBe('€18,000');
    expect(formatEurMinor(125_050, 'en')).toBe('€1,250.50');
    expect(formatEurMinor(null, 'en')).toBe('—');
  });
  it('formatDateFr fr default and en', () => {
    const ms = Date.UTC(2026, 8, 12);
    expect(formatDateFr(ms)).toMatch(/12 sept\.? 2026/);
    expect(formatDateFr(ms, 'en')).toMatch(/^12 Sept? 2026$/);
    expect(formatDateFr(undefined, 'en')).toBe('—');
  });
});
