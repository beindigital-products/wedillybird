import { describe, expect, it } from 'vitest';
import {
  createEventSchema,
  updateEventSchema,
  normalizeCreateEvent,
  weddingStateSchema,
} from '@/lib/validators/events';

const HOUR = 60 * 60 * 1000;

function futureIso(offsetMs: number): string {
  return new Date(Date.now() + offsetMs).toISOString().slice(0, 16);
}

describe('createEventSchema', () => {
  it('accepts a minimal valid event', () => {
    const result = createEventSchema.safeParse({
      title: 'Mariage F & A',
      partnerA: 'Fatou',
      partnerB: 'Amadou',
      eventDate: futureIso(48 * HOUR),
      timezone: 'Europe/Paris',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.partnerA).toBe('Fatou');
      expect(result.data.partnerB).toBe('Amadou');
      expect(typeof result.data.eventDate).toBe('number');
      expect(result.data.eventDate).toBeGreaterThan(Date.now());
    }
  });

  it('rejects a date in the past', () => {
    const result = createEventSchema.safeParse({
      title: 'Past wedding',
      partnerA: 'A',
      partnerB: 'B',
      eventDate: new Date(Date.now() - 24 * HOUR).toISOString().slice(0, 16),
      timezone: 'Europe/Paris',
    });
    expect(result.success).toBe(false);
  });

  it('rejects unknown timezone', () => {
    const result = createEventSchema.safeParse({
      title: 'Wedding',
      partnerA: 'A',
      partnerB: 'B',
      eventDate: futureIso(48 * HOUR),
      timezone: 'Pluto/Nope',
    });
    expect(result.success).toBe(false);
  });

  it('rejects empty partner names', () => {
    const result = createEventSchema.safeParse({
      title: 'Wedding',
      partnerA: '',
      partnerB: 'Amadou',
      eventDate: futureIso(48 * HOUR),
      timezone: 'Europe/Paris',
    });
    expect(result.success).toBe(false);
  });

  it('validates hex colors when provided', () => {
    const ok = createEventSchema.safeParse({
      title: 'Wedding',
      partnerA: 'A',
      partnerB: 'B',
      eventDate: futureIso(48 * HOUR),
      timezone: 'Europe/Paris',
      themePrimary: '#112233',
      themeAccent: '#FF9900',
      themeFont: 'Inter',
    });
    expect(ok.success).toBe(true);

    const ko = createEventSchema.safeParse({
      title: 'Wedding',
      partnerA: 'A',
      partnerB: 'B',
      eventDate: futureIso(48 * HOUR),
      timezone: 'Europe/Paris',
      themePrimary: 'not-a-color',
      themeAccent: '#000',
      themeFont: 'Inter',
    });
    expect(ko.success).toBe(false);
  });
});

describe('normalizeCreateEvent', () => {
  it('omits venue when partial fields', () => {
    const out = normalizeCreateEvent({
      title: 'Wedding',
      partnerA: 'A',
      partnerB: 'B',
      eventDate: Date.now() + 48 * HOUR,
      timezone: 'Europe/Paris',
      venueName: 'Only name',
    });
    expect(out.venue).toBeUndefined();
  });

  it('keeps venue when both name and address present', () => {
    const out = normalizeCreateEvent({
      title: 'Wedding',
      partnerA: 'A',
      partnerB: 'B',
      eventDate: Date.now() + 48 * HOUR,
      timezone: 'Europe/Paris',
      venueName: 'Domaine des Lilas',
      venueAddress: '12 avenue',
    });
    expect(out.venue).toEqual({ name: 'Domaine des Lilas', address: '12 avenue' });
  });

  it('builds theme when all three fields provided', () => {
    const out = normalizeCreateEvent({
      title: 'Wedding',
      partnerA: 'A',
      partnerB: 'B',
      eventDate: Date.now() + 48 * HOUR,
      timezone: 'Europe/Paris',
      themePrimary: '#C4996C',
      themeAccent: '#2B2B2B',
      themeFont: 'Playfair Display',
    });
    expect(out.theme).toEqual({
      primaryColor: '#C4996C',
      accentColor: '#2B2B2B',
      fontFamily: 'Playfair Display',
    });
  });

  it('passes weddingState through when provided', () => {
    const out = normalizeCreateEvent({
      title: 'Wedding',
      partnerA: 'A',
      partnerB: 'B',
      eventDate: Date.now() + 48 * HOUR,
      timezone: 'Europe/Paris',
      weddingState: 'IL',
    });
    expect(out.weddingState).toBe('IL');
  });
});

describe('weddingStateSchema', () => {
  it('accepts a US state code and uppercases it', () => {
    const result = weddingStateSchema.safeParse('il');
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).toBe('IL');
  });

  it('accepts a Canadian province code (CA- prefix)', () => {
    const result = weddingStateSchema.safeParse('ca-qc');
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).toBe('CA-QC');
  });

  it('is optional (undefined passes)', () => {
    expect(weddingStateSchema.safeParse(undefined).success).toBe(true);
  });

  it('rejects a malformed code', () => {
    expect(weddingStateSchema.safeParse('Illinois').success).toBe(false);
    expect(weddingStateSchema.safeParse('U').success).toBe(false);
    expect(weddingStateSchema.safeParse('USA-IL').success).toBe(false);
  });
});

describe('eventDate is read in the event timezone (SEN-001)', () => {
  const base = {
    title: 'Mariage F & A',
    partnerA: 'Fatou',
    partnerB: 'Amadou',
  };

  it('createEventSchema: 15:00 in Paris is 13:00 UTC in summer, whatever the server TZ', () => {
    const r = createEventSchema.safeParse({
      ...base,
      eventDate: '2099-06-12T15:00',
      timezone: 'Europe/Paris',
    });
    expect(r.success && r.data.eventDate).toBe(Date.UTC(2099, 5, 12, 13, 0));
  });

  it('createEventSchema: America/New_York winter', () => {
    const r = createEventSchema.safeParse({
      ...base,
      eventDate: '2099-12-12T18:00',
      timezone: 'America/New_York',
    });
    expect(r.success && r.data.eventDate).toBe(Date.UTC(2099, 11, 12, 23, 0));
  });

  it('createEventSchema: reports the error on the eventDate field', () => {
    const r = createEventSchema.safeParse({
      ...base,
      eventDate: '2020-01-01T10:00',
      timezone: 'Europe/Paris',
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.flatten().fieldErrors.eventDate).toContain('Validation.dateMustBeFuture');
    }
  });

  it('updateEventSchema: converts with the provided timezone', () => {
    const r = updateEventSchema.safeParse({
      eventDate: '2099-06-12T15:00',
      timezone: 'Europe/Paris',
    });
    expect(r.success && r.data.eventDate).toBe(Date.UTC(2099, 5, 12, 13, 0));
  });

  it('updateEventSchema: a date without any timezone is refused (cannot be interpreted)', () => {
    const r = updateEventSchema.safeParse({ eventDate: '2099-06-12T15:00' });
    expect(r.success).toBe(false);
  });

  it('updateEventSchema: no date, no timezone is fine', () => {
    expect(updateEventSchema.safeParse({ title: 'Nouveau titre' }).success).toBe(true);
  });
});
