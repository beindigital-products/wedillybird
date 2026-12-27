const DEFAULT_COUNTRY_CODE = '33';

export function normalizePhoneE164(
  input: string,
  defaultCountryCode = DEFAULT_COUNTRY_CODE,
): string | null {
  const digits = input.replace(/[^\d+]/g, '');

  if (!digits) return null;

  if (digits.startsWith('+') || digits.startsWith('00')) {
    const rest = digits.slice(digits.startsWith('+') ? 1 : 2);
    if (!/^\d+$/.test(rest)) return null;
    const cleaned = stripTrunkZero(rest);
    if (cleaned.length < 8 || cleaned.length > 15) return null;
    return `+${cleaned}`;
  }

  if (digits.startsWith('0')) {
    const rest = digits.slice(1);
    if (rest.length < 7 || rest.length > 14) return null;
    return `+${defaultCountryCode}${rest}`;
  }

  if (!/^\d+$/.test(digits)) return null;

  // Numéro national sans 0 de tête (ex. « 612345678 » en France, « 4155550123 »
  // aux États-Unis) : on préfixe l'indicatif par défaut, sauf s'il le contient déjà.
  const national = defaultCountryCode === '33' ? 9 : defaultCountryCode === '1' ? 10 : null;
  if (national !== null && digits.length === national) {
    return `+${defaultCountryCode}${digits}`;
  }
  if (digits.length >= 8 && digits.length <= 15) {
    return `+${stripTrunkZero(digits)}`;
  }

  return null;
}

/** « +33 (0)6… » : retire le 0 de ligne après un indicatif qui l'utilise. */
const TRUNK_ZERO_CODES = ['33', '32', '41', '44', '352', '377', '61', '49', '39'];
function stripTrunkZero(e164Digits: string): string {
  for (const code of TRUNK_ZERO_CODES) {
    if (e164Digits.startsWith(`${code}0`)) return code + e164Digits.slice(code.length + 1);
  }
  return e164Digits;
}

export function isValidE164(phone: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(phone);
}

/**
 * Sépare un numéro E.164 (`+33612345678`) en indicatif connu + numéro local, en
 * choisissant le **plus long** indicatif qui correspond (évite que `+1` mange
 * `+1xx`). Renvoie null si l'entrée n'est pas un E.164 ou si aucun indicatif ne
 * correspond. Pur → utilisé par `PhoneInput` (pré-remplissage en édition) et testé.
 */
export function splitE164(
  e164: string,
  dialCodes: readonly string[],
): { dial: string; local: string } | null {
  if (typeof e164 !== 'string' || !e164.startsWith('+')) return null;
  const digits = e164.slice(1).replace(/[^\d]/g, '');
  if (!digits) return null;
  const dial = [...dialCodes].sort((a, b) => b.length - a.length).find((d) => digits.startsWith(d));
  if (!dial) return null;
  return { dial, local: digits.slice(dial.length) };
}

export function maskPhone(phone: string): string {
  if (phone.length < 6) return phone;
  const prefix = phone.slice(0, 3);
  const suffix = phone.slice(-2);
  return `${prefix}\u2022\u2022\u2022\u2022\u2022\u2022${suffix}`;
}
