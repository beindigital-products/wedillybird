import { describe, expect, it } from 'vitest';
import { formatEventDate } from '../../../lib/reminders/window';

describe('formatEventDate', () => {
  const ts = Date.UTC(2027, 5, 12, 12, 0, 0);
  it('français par défaut', () => {
    expect(formatEventDate(ts)).toBe('12 juin 2027');
  });
  it('anglais quand la locale est en', () => {
    expect(formatEventDate(ts, 'en')).toBe('12 June 2027');
  });
  it('respecte le fuseau de l’événement', () => {
    const lateEvening = Date.UTC(2027, 5, 12, 23, 30, 0);
    expect(formatEventDate(lateEvening, 'fr', 'Europe/Paris')).toBe('13 juin 2027');
    expect(formatEventDate(lateEvening, 'fr', 'America/New_York')).toBe('12 juin 2027');
  });
});
