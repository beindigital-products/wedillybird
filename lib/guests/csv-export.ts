/**
 * Export CSV des invités — helpers purs.
 *
 * - SEC-009 : toute cellule dont le 1er caractère est `=` `+` `-` `@`, tabulation
 *   ou retour chariot est préfixée d'une apostrophe, sinon Excel / Sheets
 *   l'exécutent comme une formule (un invité peut en saisir une via son RSVP).
 *   Seul un numéro E.164 pur (« +33612345678 ») reste tel quel : il ne peut pas
 *   contenir d'opérateur, et l'apostrophe casserait le ré-import.
 * - INT-025 : séparateur « ; » et BOM UTF-8 (accents corrects dans Excel FR),
 *   comme le modèle d'import ; fins de ligne CRLF.
 */

const E164_PLAIN = /^\+[0-9]{6,15}$/;
const DANGEROUS_START = /^[=+\-@\t\r]/;

export function neutralizeFormula(value: string): string {
  if (value.length === 0) return value;
  if (E164_PLAIN.test(value)) return value;
  return DANGEROUS_START.test(value) ? `'${value}` : value;
}

export const CSV_SEPARATOR = ';';

function escapeCell(raw: string | number | undefined | null): string {
  if (raw === undefined || raw === null) return '';
  const s = neutralizeFormula(String(raw));
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Construit le fichier complet : BOM + en-têtes + lignes, CRLF, séparateur « ; ». */
export function buildGuestsCsv(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<string | number | undefined | null>>,
): string {
  const lines = [headers, ...rows].map((r) => r.map(escapeCell).join(CSV_SEPARATOR));
  return '﻿' + lines.join('\r\n') + '\r\n';
}
