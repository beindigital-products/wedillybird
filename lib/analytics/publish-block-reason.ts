/**
 * Réduit le message d'erreur Convex d'une publication refusée à un code stable,
 * pour la propriété `reason` de `event_publish_blocked`. Module pur (testable,
 * sans dépendance serveur). Ne renvoie jamais le message brut : il peut contenir
 * des identifiants.
 */
const KNOWN_REASONS = [
  'PAYG_CREDIT_REQUIRED',
  'PLAN_REQUIRED',
  'EVENT_QUOTA_EXCEEDED',
  'STUDIO_FAIR_USE_REACHED',
  'INVITATION_LIMIT_EXCEEDED',
  'FORBIDDEN',
  'EVENT_NOT_FOUND',
] as const;

export type PublishBlockReason = (typeof KNOWN_REASONS)[number] | 'UNKNOWN';

export function publishBlockReason(message: string): PublishBlockReason {
  return KNOWN_REASONS.find((code) => message.includes(code)) ?? 'UNKNOWN';
}
