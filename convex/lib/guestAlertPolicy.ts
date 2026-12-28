/**
 * Alertes aux invités (plan de table publié, annonce modifiée) : règles et
 * quotas, à un SEUL endroit. Une alerte est envoyée à la demande du couple ou
 * du planner (jamais à chaque modification), aux invités présents.
 *
 * Canal = celui de l'invitation. Chaque message WhatsApp ou SMS coûte ; on
 * inclut donc un nombre d'alertes par mariage, et au-delà (ou sur Essentiel)
 * l'alerte part par email seulement, sans surcoût.
 */

export const ALERT_KINDS = ['seating', 'announcement'] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];

/** Alertes WhatsApp/SMS incluses par mariage. 0 = email uniquement. */
export const ALERT_QUOTA = {
  essential: 0,
  signature: 2,
  premium: 3,
  /** Mariage d'un planner (crédit ou Studio), quelle que soit la formule. */
  pro: 2,
} as const;

/** Au moins 24 h entre deux alertes du même type, pour ne pas inonder les invités. */
export const ALERT_MIN_INTERVAL_MS = 24 * 60 * 60 * 1000;

/**
 * Coûts indicatifs d'un message, en euros, pour dimensionner les quotas
 * (WhatsApp utilitaire France, tarifs d'octobre 2026 ; SMS +1 avec frais
 * opérateur, estimation prudente). À revérifier à chaque changement de tarif Meta.
 */
export const ALERT_UNIT_COST_EUR = { whatsapp: 0.0248, sms: 0.03 } as const;

type AlertEventTier = {
  organizationId?: unknown;
  planTier?: 'essential' | 'signature' | 'premium';
  pendingPlanTier?: 'essential' | 'signature' | 'premium';
};

export function alertQuotaForEvent(event: AlertEventTier): number {
  if (event.organizationId) return ALERT_QUOTA.pro;
  return ALERT_QUOTA[event.planTier ?? 'essential'];
}

export type AlertGate =
  | { ok: true; paid: boolean }
  | { ok: false; reason: 'TOO_SOON'; nextAllowedAt: number };

/**
 * Décide si l'alerte peut partir, et si elle utilise le quota WhatsApp/SMS.
 * `previous` = alertes déjà envoyées pour cet événement.
 */
export function gateAlert(input: {
  event: AlertEventTier;
  kind: AlertKind;
  previous: ReadonlyArray<{ kind: AlertKind; sentAt: number; paid: boolean }>;
  now: number;
}): AlertGate {
  const { event, kind, previous, now } = input;
  const lastSameKind = previous
    .filter((a) => a.kind === kind)
    .reduce((max, a) => Math.max(max, a.sentAt), 0);
  if (lastSameKind && now - lastSameKind < ALERT_MIN_INTERVAL_MS) {
    return { ok: false, reason: 'TOO_SOON', nextAllowedAt: lastSameKind + ALERT_MIN_INTERVAL_MS };
  }
  const usedPaid = previous.filter((a) => a.paid).length;
  return { ok: true, paid: usedPaid < alertQuotaForEvent(event) };
}
