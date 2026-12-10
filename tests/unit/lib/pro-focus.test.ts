import { describe, expect, it } from 'vitest';
import { buildFocus, weddingNextStep, FOCUS_LIMIT } from '../../../lib/pro/focus';

const w = (over: Partial<Parameters<typeof weddingNextStep>[0]> = {}) => ({
  _id: 'e1',
  partnerA: 'Awa',
  partnerB: 'Karim',
  daysUntil: 60,
  rsvpTotal: 24,
  status: 'active' as const,
  ...over,
});

describe('weddingNextStep — ce qu’un mariage attend de l’agence', () => {
  it('prépare l’entrée la semaine du mariage', () => {
    expect(weddingNextStep(w({ daysUntil: 3 }))).toBe('door');
  });
  it('demande la mise en ligne d’un brouillon', () => {
    expect(weddingNextStep(w({ status: 'draft' }))).toBe('publish');
  });
  it('demande des invités quand la liste est vide', () => {
    expect(weddingNextStep(w({ rsvpTotal: 0 }))).toBe('guests');
  });
  it('se contente de suivre les réponses sinon', () => {
    expect(weddingNextStep(w())).toBe('follow');
  });
});

describe('buildFocus — à traiter aujourd’hui', () => {
  it('est vide quand tout est à jour', () => {
    expect(buildFocus({ upcoming: [w()], overdueTasks: 0, pendingRsvp: 0 })).toEqual([]);
  });

  it('place l’entrée de la salle avant les retards, puis le reste', () => {
    const focus = buildFocus({
      upcoming: [w({ _id: 'a', rsvpTotal: 0 }), w({ _id: 'b', daysUntil: 2 })],
      overdueTasks: 2,
      pendingRsvp: 5,
    });
    expect(focus.map((f) => f.kind)).toEqual(['door', 'overdue', 'guests', 'replies']);
    expect(focus[0]).toMatchObject({ href: '/events/b/check-in' });
  });

  it('ignore les mariages passés ou clos et plafonne la liste', () => {
    const many = Array.from({ length: 8 }, (_, i) => w({ _id: `e${i}`, rsvpTotal: 0 }));
    const focus = buildFocus({
      upcoming: [w({ _id: 'old', daysUntil: -2, rsvpTotal: 0 }), ...many],
      overdueTasks: 0,
      pendingRsvp: 0,
    });
    expect(focus).toHaveLength(FOCUS_LIMIT);
    expect(focus.some((f) => 'wedding' in f && f.wedding._id === 'old')).toBe(false);
  });
});
