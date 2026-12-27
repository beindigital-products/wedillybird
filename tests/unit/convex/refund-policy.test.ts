import { describe, expect, it } from 'vitest';
import { selfRefundVerdict, SELF_REFUND_WINDOW_MS } from '../../../convex/lib/refundPolicy';

const payment = { status: 'succeeded', updatedAt: 1_000 } as const;
const now = 1_000 + 3 * 86_400_000;

describe('selfRefundVerdict', () => {
  it('éligible sous 7 jours sans invitation envoyée', () => {
    const v = selfRefundVerdict({ payment, paidAt: 1_000, invitationsSent: false, now });
    expect(v).toEqual({ eligible: true, deadline: 1_000 + SELF_REFUND_WINDOW_MS });
  });
  it('refuse après 7 jours', () => {
    const v = selfRefundVerdict({
      payment,
      paidAt: 1_000,
      invitationsSent: false,
      now: 1_000 + SELF_REFUND_WINDOW_MS + 1,
    });
    expect(v).toEqual({ eligible: false, reason: 'WINDOW_EXPIRED' });
  });
  it('refuse dès qu’une invitation est partie', () => {
    const v = selfRefundVerdict({ payment, paidAt: 1_000, invitationsSent: true, now });
    expect(v).toEqual({ eligible: false, reason: 'INVITATIONS_SENT' });
  });
  it('refuse l’upsell post-événement et un paiement déjà remboursé', () => {
    expect(
      selfRefundVerdict({
        payment: { ...payment, kind: 'post_event_upsell' },
        invitationsSent: false,
        now,
      }),
    ).toEqual({ eligible: false, reason: 'NOT_A_PLAN_PAYMENT' });
    expect(
      selfRefundVerdict({
        payment: { ...payment, status: 'refunded' },
        invitationsSent: false,
        now,
      }),
    ).toEqual({ eligible: false, reason: 'NOT_REFUNDABLE' });
  });
});
