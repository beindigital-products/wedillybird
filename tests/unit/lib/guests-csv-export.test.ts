import { describe, expect, it } from 'vitest';
import { buildGuestsCsv, neutralizeFormula } from '@/lib/guests/csv-export';
import { parseGuestCsv } from '@/lib/guests/csv';

describe('neutralizeFormula (SEC-009)', () => {
  it.each(['=1+1', '+SUM(A1)', '-2+3', '@SUM(A1)', '\tcmd', '\rcmd', '=HYPERLINK("http://x","c")'])(
    'préfixe %j d’une apostrophe',
    (v) => {
      expect(neutralizeFormula(v)).toBe(`'${v}`);
    },
  );

  it('laisse intact le texte ordinaire et les téléphones E.164', () => {
    expect(neutralizeFormula('Aminata Diallo')).toBe('Aminata Diallo');
    expect(neutralizeFormula('+33612345678')).toBe('+33612345678');
    expect(neutralizeFormula('a=b')).toBe('a=b');
    expect(neutralizeFormula('')).toBe('');
  });

  it('un « + » suivi d’autre chose qu’un numéro E.164 reste neutralisé', () => {
    expect(neutralizeFormula('+33 6+1')).toBe("'+33 6+1");
  });
});

describe('buildGuestsCsv (INT-025)', () => {
  const csv = buildGuestsCsv(
    ['Nom', 'Téléphone', 'Notes'],
    [
      ['=HYPERLINK("http://evil.test","clic")', '+33612345678', 'Dit "bonjour"; merci'],
      ['Moussa', '', 'ligne 1\nligne 2'],
    ],
  );

  it('commence par un BOM UTF-8 et sépare par « ; » (Excel FR)', () => {
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.split('\r\n')[0]).toBe('﻿Nom;Téléphone;Notes');
  });

  it('neutralise les formules et échappe guillemets, point-virgule et retours ligne', () => {
    expect(csv).toContain(
      `"'=HYPERLINK(""http://evil.test"",""clic"")";+33612345678;"Dit ""bonjour""; merci"`,
    );
    expect(csv).toContain('Moussa;;"ligne 1\nligne 2"');
  });

  it('se relit avec le même parseur que l’import (aller-retour)', () => {
    const parsed = parseGuestCsv(csv);
    expect(parsed?.headers).toEqual(['Nom', 'Téléphone', 'Notes']);
    expect(parsed?.rows).toHaveLength(2);
    expect(parsed?.rows[1]?.[0]).toBe('Moussa');
  });
});
