import { describe, expect, it } from 'vitest';
import * as client from '@/lib/invitation/stationery';
import * as server from '../../../convex/lib/invitationDesign';

describe('papeterie — miroir client / Convex', () => {
  it('les listes d’ids sont identiques des deux côtés', () => {
    expect(server.STATIONERY_PAPERS).toEqual(client.STATIONERY_PAPERS);
    expect(server.STATIONERY_INKS).toEqual(client.STATIONERY_INKS);
    expect(server.STATIONERY_TYPES).toEqual(client.STATIONERY_TYPES);
    expect(server.STATIONERY_INITIALS_MAX).toBe(client.STATIONERY_INITIALS_MAX);
  });

  it('chaque papier et chaque encre a sa teinte', () => {
    for (const id of client.STATIONERY_PAPERS) expect(client.PAPER_COLOR[id]).toMatch(/^oklch/);
    for (const id of client.STATIONERY_INKS) expect(client.INK_COLOR[id]).toMatch(/^oklch/);
  });
});

describe('normalizeStationery (Convex)', () => {
  it('garde les ids connus et nettoie les initiales', () => {
    expect(
      server.normalizeStationery({
        paper: 'blush',
        ink: 'marine',
        type: 'playfair',
        initials: ' l & a ',
      }),
    ).toEqual({ paper: 'blush', ink: 'marine', type: 'playfair', initials: 'L&A' });
  });

  it('borne les initiales à 3 caractères, accents compris', () => {
    expect(server.normalizeStationery({ initials: 'éloïse' }).initials).toBe('ÉLO');
  });

  it('omet les initiales vides', () => {
    expect(server.normalizeStationery({ initials: '12 !' })).toEqual({});
  });

  it('refuse un id inconnu', () => {
    expect(() => server.normalizeStationery({ paper: 'kraft' })).toThrow('INVALID_STATIONERY');
    expect(() => server.normalizeStationery({ ink: 'or' })).toThrow('INVALID_STATIONERY');
  });

  it('la normalisation serveur et le nettoyage client s’accordent', () => {
    for (const raw of ['l&a', 'Zoë', '  m  ', 'ABCD', '☆x']) {
      expect(server.normalizeStationery({ initials: raw }).initials ?? '').toBe(
        client.cleanInitials(raw),
      );
    }
  });
});

describe('resolveStationery / sealInitials (client)', () => {
  it('valeur absente ou invalide → défauts', () => {
    expect(client.resolveStationery(null)).toEqual(client.DEFAULT_STATIONERY);
    expect(client.resolveStationery({ paper: 'kraft', ink: 42 as never })).toEqual(
      client.DEFAULT_STATIONERY,
    );
  });

  it('cachet : initiales réglées, sinon celles du couple', () => {
    const base = client.resolveStationery(null);
    expect(client.sealInitials(base, 'léa', 'Adam')).toBe('LA');
    expect(client.sealInitials({ ...base, initials: 'W' }, 'Léa', 'Adam')).toBe('W');
  });
});
