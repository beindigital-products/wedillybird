import { describe, expect, it } from 'vitest';
import { computeTodayFocus, type FocusWedding } from '@/lib/pro/today-focus';

const w = (over: Partial<FocusWedding>): FocusWedding => ({
  _id: 'e1',
  partnerA: 'Awa',
  partnerB: 'Karim',
  daysUntil: 40,
  rsvpAttending: 10,
  rsvpTotal: 20,
  rsvpPending: 10,
  status: 'active',
  ...over,
});

describe('computeTodayFocus', () => {
  it('ne propose rien quand tout est calme', () => {
    expect(
      computeTodayFocus({
        overdueTasks: 0,
        draftEvents: 0,
        upcoming: [w({ daysUntil: 200 })],
        deadlines: [],
      }),
    ).toEqual([]);
  });

  it('met les tâches en retard en premier', () => {
    const items = computeTodayFocus({
      overdueTasks: 2,
      draftEvents: 1,
      upcoming: [w({})],
      deadlines: [],
    });
    expect(items[0]).toEqual({ kind: 'overdue', count: 2, href: '/pro/planning' });
  });

  it('signale le jour J imminent puis les réponses d’un AUTRE couple', () => {
    const items = computeTodayFocus({
      overdueTasks: 0,
      draftEvents: 0,
      upcoming: [
        w({ _id: 'soon', daysUntil: 6 }),
        w({ _id: 'later', partnerA: 'Léa', partnerB: 'Tom', daysUntil: 30 }),
      ],
      deadlines: [],
    });
    expect(items.map((i) => i.kind)).toEqual(['dayOf', 'replies']);
    expect(items[1]).toMatchObject({
      couple: 'Léa & Tom',
      pending: 10,
      href: '/events/later/guests',
    });
  });

  it('ignore brouillons, mariages passés et listes vides pour les relances', () => {
    const items = computeTodayFocus({
      overdueTasks: 0,
      draftEvents: 0,
      upcoming: [
        w({ _id: 'd', status: 'draft', daysUntil: 10 }),
        w({ _id: 'p', daysUntil: -3 }),
        w({ _id: 'z', daysUntil: 20, rsvpTotal: 0, rsvpAttending: 0, rsvpPending: 0 }),
      ],
      deadlines: [],
    });
    expect(items).toEqual([]);
  });

  it('compte les seules réponses en attente, pas les refus', () => {
    const items = computeTodayFocus({
      overdueTasks: 0,
      draftEvents: 0,
      upcoming: [w({ rsvpPending: 3 })],
      deadlines: [],
    });
    expect(items[0]).toMatchObject({ kind: 'replies', pending: 3 });
  });

  it('retient l’échéance la plus proche sous 7 jours', () => {
    const items = computeTodayFocus({
      overdueTasks: 0,
      draftEvents: 0,
      upcoming: [],
      deadlines: [
        { _id: 'a', title: 'DJ', daysUntil: 9, eventId: 'e', coupleLabel: 'A & B' },
        { _id: 'b', title: 'Tenues', daysUntil: 2, eventId: 'e', coupleLabel: 'A & B' },
      ],
    });
    expect(items).toEqual([
      { kind: 'deadline', title: 'Tenues', couple: 'A & B', days: 2, href: '/pro/planning' },
    ]);
  });

  it('plafonne à trois actions', () => {
    const items = computeTodayFocus({
      overdueTasks: 1,
      draftEvents: 4,
      upcoming: [w({ daysUntil: 3 }), w({ _id: 'b', daysUntil: 20 })],
      deadlines: [{ _id: 'x', title: 'T', daysUntil: 1, eventId: 'e', coupleLabel: 'C' }],
    });
    expect(items).toHaveLength(3);
    expect(items.map((i) => i.kind)).toEqual(['overdue', 'dayOf', 'replies']);
  });
});
