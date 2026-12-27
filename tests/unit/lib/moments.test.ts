import { describe, expect, it } from 'vitest';
import {
  deriveOverallStatus,
  invitedMoments,
  needsSeat,
  pruneRemovedMoments,
  sanitizeGuestMomentIds,
  sanitizeMomentAnswers,
  sanitizeMoments,
  statusForMoment,
  type Moment,
} from '@/lib/rsvp/moments';

const M: Moment[] = [
  { id: 'c', label: 'Cérémonie', startsAt: 1000 },
  { id: 'd', label: 'Dîner', startsAt: 2000, seated: true },
  { id: 'b', label: 'Brunch', startsAt: 3000 },
];

describe('sanitizeMoments', () => {
  it('borne, déduplique, trie par heure et plafonne à 6', () => {
    const out = sanitizeMoments([
      { id: 'b', label: ' Brunch ', startsAt: 3000 },
      { id: 'b', label: 'doublon' },
      { id: '', label: 'sans id' },
      { id: 'x', label: '   ' },
      { id: 'c', label: 'Cérémonie', startsAt: 1000 },
      { id: 'n', label: 'Sans horaire' },
    ]);
    expect(out.map((m) => m.id)).toEqual(['c', 'b', 'n']);
    const many = Array.from({ length: 9 }, (_, i) => ({ id: `m${i}`, label: `M${i}` }));
    expect(sanitizeMoments(many)).toHaveLength(6);
  });
});

describe('invitedMoments', () => {
  it('rien sous 2 moments, tous si momentIds absent, filtre sinon', () => {
    expect(invitedMoments(undefined, undefined)).toEqual([]);
    expect(invitedMoments([M[0]!], undefined)).toEqual([]);
    expect(invitedMoments(M, undefined)).toHaveLength(3);
    expect(invitedMoments(M, ['d']).map((m) => m.id)).toEqual(['d']);
  });
});

describe('sanitizeMomentAnswers', () => {
  it('exige une réponse par moment invité', () => {
    const r = sanitizeMomentAnswers(M, ['c', 'd'], [{ momentId: 'c', status: 'attending' }], 5);
    expect(r.error).toBe('MOMENT_ANSWER_REQUIRED');
  });
  it('refuse une réponse à un moment non invité', () => {
    const r = sanitizeMomentAnswers(M, ['c'], [{ momentId: 'd', status: 'attending' }], 5);
    expect(r.error).toBe('MOMENT_NOT_INVITED');
  });
  it('ignore ids inconnus et statuts invalides', () => {
    const r = sanitizeMomentAnswers(
      M,
      ['c'],
      [
        { momentId: 'zzz', status: 'attending' },
        { momentId: 'c', status: 'declined' },
      ],
      5,
    );
    expect(r.error).toBeUndefined();
    expect(r.answers).toEqual([{ momentId: 'c', status: 'declined', respondedAt: 5 }]);
  });
});

describe('deriveOverallStatus', () => {
  it('présent > peut-être > refusé > pending', () => {
    expect(deriveOverallStatus([])).toBe('pending');
    expect(deriveOverallStatus([{ status: 'declined' }, { status: 'attending' }])).toBe(
      'attending',
    );
    expect(deriveOverallStatus([{ status: 'declined' }, { status: 'maybe' }])).toBe('maybe');
    expect(deriveOverallStatus([{ status: 'declined' }])).toBe('declined');
  });
});

describe('statusForMoment / needsSeat', () => {
  const guest = {
    rsvpStatus: 'attending' as const,
    momentIds: ['c', 'd'],
    momentRsvps: [
      { momentId: 'c', status: 'attending' as const, respondedAt: 1 },
      { momentId: 'd', status: 'declined' as const, respondedAt: 1 },
    ],
  };
  it('null si non invité, pending si pas de réponse', () => {
    expect(statusForMoment(guest, M, 'b')).toBeNull();
    expect(statusForMoment({ ...guest, momentRsvps: [] }, M, 'c')).toBe('pending');
    expect(statusForMoment(guest, undefined, 'c')).toBe('attending');
  });
  it('plan de table : seulement ceux qui viennent à un moment « à table »', () => {
    expect(needsSeat(guest, M)).toBe(false);
    expect(
      needsSeat(
        { ...guest, momentRsvps: [{ momentId: 'd', status: 'attending', respondedAt: 1 }] },
        M,
      ),
    ).toBe(true);
    // aucun moment « à table » = historique
    expect(
      needsSeat(
        guest,
        M.map((m) => ({ ...m, seated: false })),
      ),
    ).toBe(true);
    expect(needsSeat({ ...guest, rsvpStatus: 'declined' }, M)).toBe(false);
  });
});

describe('sanitizeGuestMomentIds / pruneRemovedMoments', () => {
  it('tous cochés = undefined ; ids inconnus écartés', () => {
    expect(sanitizeGuestMomentIds(M, ['c', 'd', 'b'])).toBeUndefined();
    expect(sanitizeGuestMomentIds(M, ['c', 'zz', 'c'])).toEqual(['c']);
    expect(sanitizeGuestMomentIds(M, [])).toEqual([]);
    expect(sanitizeGuestMomentIds([M[0]!], ['c'])).toBeUndefined();
  });
  it('retire les moments supprimés', () => {
    const rows = [{ momentId: 'c' }, { momentId: 'old' }];
    expect(pruneRemovedMoments(rows, M)).toEqual([{ momentId: 'c' }]);
    expect(pruneRemovedMoments([{ momentId: 'old' }], M)).toBeUndefined();
  });
});
