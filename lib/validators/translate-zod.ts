/**
 * Helper pour traduire les codes Zod (préfixés `Validation.`) en messages
 * lisibles. Les schemas exposent des codes au lieu de chaînes en français
 * pour rester multilingues (cf. `messages/*.json` namespace `Validation`).
 *
 * Côté composant React :
 *   const t = useTranslations();
 *   <span>{translateZodMessage(error, t)}</span>
 */

type TranslateFn = (key: string) => string;

const ZOD_PREFIX = 'Validation.';

export function translateZodMessage(message: string | undefined | null, t: TranslateFn): string {
  if (!message) return '';
  if (message.startsWith(ZOD_PREFIX)) {
    try {
      return t(message);
    } catch {
      return message;
    }
  }
  return message;
}
