/**
 * Règle de remboursement publiée dans les CGU : remboursement intégral sous
 * 7 jours si l'événement n'a pas été envoyé. Pur, partagé par la requête
 * d'éligibilité (affichage) et la mutation de remboursement (autorité).
 */
export const SELF_REFUND_WINDOW_MS = 7 * 86_400_000;

export type SelfRefundReason =
  | 'NO_PAYMENT'
  | 'NOT_A_PLAN_PAYMENT'
  | 'NOT_REFUNDABLE'
  | 'WINDOW_EXPIRED'
  | 'INVITATIONS_SENT';

export function selfRefundVerdict(input: {
  payment:
    | { kind?: 'plan' | 'post_event_upsell'; status: string; updatedAt: number }
    | null
    | undefined;
  /** `events.paidAt` — repli sur `payment.updatedAt`. */
  paidAt?: number;
  invitationsSent: boolean;
  now: number;
}): { eligible: true; deadline: number } | { eligible: false; reason: SelfRefundReason } {
  const { payment, invitationsSent, now } = input;
  if (!payment) return { eligible: false, reason: 'NO_PAYMENT' };
  if (payment.kind === 'post_event_upsell') {
    return { eligible: false, reason: 'NOT_A_PLAN_PAYMENT' };
  }
  if (payment.status !== 'succeeded') return { eligible: false, reason: 'NOT_REFUNDABLE' };
  const paidAt = input.paidAt ?? payment.updatedAt;
  const deadline = paidAt + SELF_REFUND_WINDOW_MS;
  if (now > deadline) return { eligible: false, reason: 'WINDOW_EXPIRED' };
  if (invitationsSent) return { eligible: false, reason: 'INVITATIONS_SENT' };
  return { eligible: true, deadline };
}
