import { describe, expect, it } from 'vitest';
import { utcMsToZonedLocal, zonedLocalToUtcMs } from '@/lib/events/zoned-time';

describe('zonedLocalToUtcMs', () => {
  it('reads the wall-clock time in the event timezone, not the server one (Paris, summer)', () => {
    // 15:00 à Paris en juin (UTC+2) = 13:00 UTC
    expect(zonedLocalToUtcMs('2027-06-12T15:00', 'Europe/Paris')).toBe(
      Date.UTC(2027, 5, 12, 13, 0),
    );
  });

  it('handles winter time (Paris, UTC+1)', () => {
    expect(zonedLocalToUtcMs('2027-01-16T15:00', 'Europe/Paris')).toBe(
      Date.UTC(2027, 0, 16, 14, 0),
    );
  });

  it('handles America/New_York in summer and winter', () => {
    expect(zonedLocalToUtcMs('2027-07-10T17:30', 'America/New_York')).toBe(
      Date.UTC(2027, 6, 10, 21, 30),
    );
    expect(zonedLocalToUtcMs('2027-12-11T17:30', 'America/New_York')).toBe(
      Date.UTC(2027, 11, 11, 22, 30),
    );
  });

  it('is correct on the day Europe/Paris changes to summer time (after the jump)', () => {
    // 2027-03-28 : 02:00 -> 03:00. 15:00 est déjà en UTC+2.
    expect(zonedLocalToUtcMs('2027-03-28T15:00', 'Europe/Paris')).toBe(
      Date.UTC(2027, 2, 28, 13, 0),
    );
    // Avant le saut : 01:30 est en UTC+1.
    expect(zonedLocalToUtcMs('2027-03-28T01:30', 'Europe/Paris')).toBe(
      Date.UTC(2027, 2, 28, 0, 30),
    );
  });

  it('is correct on the day Europe/Paris returns to winter time', () => {
    // 2027-10-31 : 03:00 -> 02:00. 15:00 est en UTC+1.
    expect(zonedLocalToUtcMs('2027-10-31T15:00', 'Europe/Paris')).toBe(
      Date.UTC(2027, 9, 31, 14, 0),
    );
  });

  it('is the identity for UTC and Africa/Dakar', () => {
    expect(zonedLocalToUtcMs('2027-06-12T15:00', 'UTC')).toBe(Date.UTC(2027, 5, 12, 15, 0));
    expect(zonedLocalToUtcMs('2027-06-12T15:00', 'Africa/Dakar')).toBe(
      Date.UTC(2027, 5, 12, 15, 0),
    );
  });

  it('returns null for malformed input or unknown timezone', () => {
    expect(zonedLocalToUtcMs('pas une date', 'UTC')).toBeNull();
    expect(zonedLocalToUtcMs('2027-13-45T99:00', 'UTC')).toBeNull();
    expect(zonedLocalToUtcMs('2027-06-12T15:00', 'Pluto/Nope')).toBeNull();
  });
});

describe('utcMsToZonedLocal', () => {
  it('formats for <input type="datetime-local"> in the event timezone', () => {
    expect(utcMsToZonedLocal(Date.UTC(2027, 5, 12, 13, 0), 'Europe/Paris')).toBe(
      '2027-06-12T15:00',
    );
    expect(utcMsToZonedLocal(Date.UTC(2027, 11, 11, 22, 30), 'America/New_York')).toBe(
      '2027-12-11T17:30',
    );
  });

  it('round-trips: saving the edit form without changes does not shift the time', () => {
    for (const tz of ['Europe/Paris', 'America/New_York', 'UTC', 'Africa/Dakar']) {
      for (const ms of [
        Date.UTC(2027, 2, 28, 13, 0),
        Date.UTC(2027, 9, 31, 14, 0),
        Date.UTC(2027, 5, 12, 13, 0),
        Date.UTC(2028, 0, 1, 0, 0),
      ]) {
        expect(zonedLocalToUtcMs(utcMsToZonedLocal(ms, tz), tz)).toBe(ms);
      }
    }
  });
});
