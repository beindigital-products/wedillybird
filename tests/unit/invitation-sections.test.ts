import { describe, expect, it } from 'vitest';
import { resolveSectionOrder, safeUrl, SECTION_IDS } from '../../convex/lib/invitationSections';
import { buildIcs } from '../../components/invitation/add-to-calendar';

describe('resolveSectionOrder', () => {
  it('ordre par défaut : toutes les rubriques', () => {
    expect(resolveSectionOrder(null)).toEqual([...SECTION_IDS]);
  });
  it('respecte l’ordre du couple, ajoute les manquantes et retire les masquées', () => {
    const out = resolveSectionOrder({ order: ['faq', 'story'], hidden: ['gallery'] });
    expect(out.slice(0, 2)).toEqual(['faq', 'story']);
    expect(out).not.toContain('gallery');
    expect(out).toHaveLength(SECTION_IDS.length - 1);
  });
});

describe('safeUrl', () => {
  it('accepte http(s) uniquement', () => {
    expect(safeUrl('https://a.fr/x')).toBe('https://a.fr/x');
    expect(safeUrl('javascript:alert(1)')).toBeUndefined();
    expect(safeUrl('not a url')).toBeUndefined();
  });
});

describe('buildIcs', () => {
  it('produit un VEVENT échappé en UTC', () => {
    const ics = buildIcs({
      uid: 'tok',
      title: 'A & B',
      startMs: Date.UTC(2027, 5, 12, 13, 0, 0),
      endMs: Date.UTC(2027, 5, 12, 19, 0, 0),
      location: 'Domaine, 1 rue; Lyon',
    });
    expect(ics).toContain('DTSTART:20270612T130000Z');
    expect(ics).toContain('DTEND:20270612T190000Z');
    expect(ics).toContain('LOCATION:Domaine\\, 1 rue\\; Lyon');
    expect(ics.split('\r\n')[0]).toBe('BEGIN:VCALENDAR');
  });
});
