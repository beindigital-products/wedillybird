/**
 * Formatage FR partagé par les modules du back-office agence.
 */

/** Locale Intl BCP-47 selon la locale d'UI (fr par défaut ; en → en-GB). */
function intlTag(locale: string): string {
  return locale === 'en' ? 'en-GB' : 'fr-FR';
}

const eurCache = new Map<string, { whole: Intl.NumberFormat; cents: Intl.NumberFormat }>();
const dateCache = new Map<string, Intl.DateTimeFormat>();

function eurFormats(locale: string) {
  let f = eurCache.get(locale);
  if (!f) {
    const tag = intlTag(locale);
    f = {
      whole: new Intl.NumberFormat(tag, {
        style: 'currency',
        currency: 'EUR',
        maximumFractionDigits: 0,
      }),
      cents: new Intl.NumberFormat(tag, { style: 'currency', currency: 'EUR' }),
    };
    eurCache.set(locale, f);
  }
  return f;
}

/** Centimes d'euro → « 18 000 € » (fr) / « €18,000 » (en), décimales si non rond. */
export function formatEurMinor(minor: number | null | undefined, locale = 'fr'): string {
  if (minor == null) return '—';
  const eur = minor / 100;
  const f = eurFormats(locale);
  return Number.isInteger(eur) ? f.whole.format(eur) : f.cents.format(eur);
}

/** Euros (number) → centimes entiers. */
export function eurToMinor(eur: number): number {
  return Math.round(eur * 100);
}

/** Parse une saisie d'euros libre (« 18 000 », « 1 250,50 ») → centimes, ou null. */
export function parseEurToMinor(input: string | null | undefined): number | null {
  if (!input) return null;
  const cleaned = input.replace(/\s/g, '').replace(/€/g, '').replace(',', '.');
  if (cleaned === '') return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

/**
 * Lecture d'horloge isolée hors du rendu des composants (respecte la règle de
 * pureté React ; ces lectures sont ponctuelles, par requête côté serveur ou par
 * rendu côté client).
 */
export function nowMs(): number {
  return Date.now();
}

/** Timestamp ms → « 12 sept. 2026 » (fr) / « 12 Sept 2026 » (en). UTC pour éviter les décalages SSR. */
export function formatDateFr(ms: number | null | undefined, locale = 'fr'): string {
  if (ms == null) return '—';
  let f = dateCache.get(locale);
  if (!f) {
    f = new Intl.DateTimeFormat(intlTag(locale), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
    dateCache.set(locale, f);
  }
  return f.format(new Date(ms));
}
