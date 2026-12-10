import { describe, expect, it } from 'vitest';
import { resolveJourney } from '../../../lib/couple/journey';
import { activeCoupleKey } from '../../../lib/couple/nav-keys';
import { daysUntil } from '../../../lib/couple/nav';

const base = { total: 40, pending: 10, invited: 40, withPhone: 40 };

describe('resolveJourney — la prochaine étape du couple', () => {
  it('commence par les invités tant que la liste est vide', () => {
    expect(
      resolveJourney({ status: 'draft', daysUntil: 90, counts: { ...base, total: 0 } }),
    ).toEqual({ moment: 'guests', index: 0 });
  });

  it('demande la mise en ligne dès qu’il y a des invités sur un brouillon', () => {
    expect(resolveJourney({ status: 'draft', daysUntil: 90, counts: base }).moment).toBe('publish');
  });

  it('propose l’envoi tant que des invités joignables n’ont pas reçu leur lien', () => {
    expect(
      resolveJourney({ status: 'active', daysUntil: 90, counts: { ...base, invited: 12 } }),
    ).toEqual({ moment: 'send', index: 2 });
  });

  it('réclame des numéros quand personne n’est joignable', () => {
    expect(
      resolveJourney({
        status: 'active',
        daysUntil: 90,
        counts: { total: 4, pending: 4, invited: 0, withPhone: 0 },
      }).moment,
    ).toBe('numbers');
  });

  it('suit les réponses une fois tout envoyé', () => {
    expect(resolveJourney({ status: 'active', daysUntil: 60, counts: base }).moment).toBe(
      'replies',
    );
  });

  it('propose le plan de table quand tout le monde a répondu et que le mariage est loin', () => {
    expect(
      resolveJourney({ status: 'active', daysUntil: 60, counts: { ...base, pending: 0 } }).moment,
    ).toBe('seating');
  });

  it('passe au jour J à une semaine du mariage', () => {
    expect(
      resolveJourney({ status: 'active', daysUntil: 5, counts: { ...base, pending: 0 } }).moment,
    ).toBe('day');
    expect(resolveJourney({ status: 'active', daysUntil: 5, counts: base }).moment).toBe('day');
  });

  it('bascule sur les souvenirs après le mariage, et se tait sur un mariage clos', () => {
    expect(resolveJourney({ status: 'active', daysUntil: -3, counts: base }).moment).toBe('after');
    expect(resolveJourney({ status: 'archived', daysUntil: -3, counts: base }).moment).toBe(
      'closed',
    );
  });
});

describe('navigation couple', () => {
  it('déduit l’entrée active de l’URL', () => {
    expect(activeCoupleKey('/events/abc', null)).toBe('home');
    expect(activeCoupleKey('/events/abc/guests', null)).toBe('guests');
    expect(activeCoupleKey('/events/abc/preview', null)).toBe('invitation');
    expect(activeCoupleKey('/events/abc/check-in', null)).toBe('checkin');
    expect(activeCoupleKey('/mon-mariage', 'budget')).toBe('budget');
    expect(activeCoupleKey('/mon-mariage', 'home')).toBeNull();
    expect(activeCoupleKey('/dashboard', null)).toBeNull();
  });

  it('compte les jours restants en jours entiers', () => {
    const now = Date.UTC(2027, 0, 1, 12);
    expect(daysUntil(now + 36 * 3600_000, now)).toBe(2);
    expect(daysUntil(now - 36 * 3600_000, now)).toBe(-1);
  });
});
