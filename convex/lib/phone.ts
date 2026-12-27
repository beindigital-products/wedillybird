export function isValidE164(phone: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(phone);
}

export function normalizePhone(input: string, defaultCountryCode = '33'): string | null {
  const digits = input.replace(/[^\d+]/g, '');
  if (!digits) return null;

  if (digits.startsWith('+') || digits.startsWith('00')) {
    const rest = stripTrunkZero(digits.slice(digits.startsWith('+') ? 1 : 2));
    if (!/^\d{8,15}$/.test(rest)) return null;
    return `+${rest}`;
  }

  if (digits.startsWith('0')) {
    const rest = digits.slice(1);
    if (rest.length < 7 || rest.length > 14) return null;
    return `+${defaultCountryCode}${rest}`;
  }

  if (digits.length >= 8 && digits.length <= 15) {
    return `+${digits}`;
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
