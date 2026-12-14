import { describe, expect, it } from 'vitest';
import { computeJourney, daysUntil, type JourneyInput } from '@/lib/couple/journey';

const blank: JourneyInput = {
  hasVenue: false,
  guestCount: 0,
  invitedCount: 0,
  planCovered: false,
  status: 'draft',
};

describe('computeJourney', () => {
  it('commence par les détails sur un mariage vierge', () => {
    const j = computeJourney(blank);
    expect(j.next).toBe('details');
    expect(j.doneCount).toBe(0);
    expect(j.total).toBe(5);
    expect(j.steps.map((s) => s.state)).toEqual(['current', 'todo', 'todo', 'todo', 'todo']);
  });

  it('met en avant la première étape non faite, même si une suivante est faite', () => {
    const j = computeJourney({ ...blank, guestCount: 12 });
    expect(j.next).toBe('details');
    expect(j.steps[1]!.state).toBe('done');
    expect(j.doneCount).toBe(1);
  });

  it('demande le forfait avant la publication', () => {
    const j = computeJourney({ ...blank, hasVenue: true, guestCount: 3 });
    expect(j.next).toBe('plan');
  });

  it('considère le forfait acquis pour un mariage déjà publié (agence, ancien paiement)', () => {
    const j = computeJourney({ ...blank, hasVenue: true, guestCount: 3, status: 'active' });
    expect(j.steps.find((s) => s.id === 'plan')!.state).toBe('done');
    expect(j.next).toBe('send');
  });

  it('propose de publier une fois le forfait couvert', () => {
    const j = computeJourney({ ...blank, hasVenue: true, guestCount: 3, planCovered: true });
    expect(j.next).toBe('publish');
  });

  it('se termine quand les invitations sont parties', () => {
    const j = computeJourney({
      hasVenue: true,
      guestCount: 3,
      invitedCount: 3,
      planCovered: true,
      status: 'active',
    });
    expect(j.next).toBeNull();
    expect(j.doneCount).toBe(5);
    expect(j.steps.every((s) => s.state === 'done')).toBe(true);
  });

  it("n'a jamais plus d'une étape en cours", () => {
    for (const status of ['draft', 'active', 'archived', 'cancelled'] as const) {
      for (const flags of [0, 1, 2, 3, 4, 5, 6, 7]) {
        const j = computeJourney({
          hasVenue: Boolean(flags & 1),
          guestCount: flags & 2 ? 4 : 0,
          invitedCount: flags & 4 ? 1 : 0,
          planCovered: false,
          status,
        });
        expect(j.steps.filter((s) => s.state === 'current').length).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('daysUntil', () => {
  const DAY = 86_400_000;
  it('compte J-1 la veille et J-0 le jour même', () => {
    expect(daysUntil(10 * DAY, 9 * DAY + 1)).toBe(1);
    expect(daysUntil(10 * DAY, 10 * DAY)).toBe(0);
    expect(daysUntil(70 * DAY, 10 * DAY)).toBe(60);
  });
  it('devient négatif après le mariage', () => {
    expect(daysUntil(10 * DAY, 12 * DAY)).toBe(-2);
  });
});
