// @vitest-environment edge-runtime
/** Remboursement à l'initiative du couple : règle publiée (100 % sous 7 j si non envoyé). */
import { beforeEach, describe, expect, it } from 'vitest';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import {
  newHarness,
  seedEvent,
  seedPendingPayment,
  seedUser,
  WEBHOOK_SECRET,
  type Harness,
} from './utils/convex-harness';

let t: Harness;
let ownerId: Id<'users'>;
let eventId: Id<'events'>;
let paymentId: Id<'payments'>;

beforeEach(async () => {
  t = newHarness();
  ownerId = await seedUser(t);
  eventId = await seedEvent(t, ownerId);
  paymentId = await seedPendingPayment(t, {
    userId: ownerId,
    eventId,
    amountMinor: 8900,
    sessionId: 'cs_1',
  });
  await t.run(async (ctx) => {
    await ctx.db.patch(paymentId, { status: 'succeeded' });
    await ctx.db.patch(eventId, { planTier: 'signature', paidAt: Date.now() });
  });
});

const asOwner = () => t.withIdentity({ subject: ownerId });

describe('remboursement couple', () => {
  it('éligible puis remet l’événement en brouillon non payé', async () => {
    const info = await asOwner().query(api.payments.selfRefundInfo, { eventId });
    expect(info.eligible).toBe(true);
    await t.mutation(api.payments.completeSelfRefund, {
      webhookSecret: WEBHOOK_SECRET,
      userId: ownerId,
      eventId,
      stripeRefundId: 're_1',
    });
    const { ev, pay } = await t.run(async (ctx) => ({
      ev: await ctx.db.get(eventId),
      pay: await ctx.db.get(paymentId),
    }));
    expect(pay?.status).toBe('refunded');
    expect(pay?.refundedAmountMinor).toBe(8900);
    expect(ev?.planTier).toBeUndefined();
    expect(ev?.paidAt).toBeUndefined();
    expect(ev?.status).toBe('draft');
  });

  it('refuse si une invitation est déjà partie', async () => {
    await t.run(async (ctx) => {
      await ctx.db.insert('guests', {
        eventId,
        fullName: 'Invité',
        plusOnesAllowed: 0,
        rsvpStatus: 'pending',
        qrCodeToken: 'TOKREFUND',
        invitationSentAt: Date.now(),
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });
    const info = await asOwner().query(api.payments.selfRefundInfo, { eventId });
    expect(info).toEqual({ eligible: false, reason: 'INVITATIONS_SENT' });
    await expect(asOwner().query(api.payments.prepareSelfRefund, { eventId })).rejects.toThrow(
      'INVITATIONS_SENT',
    );
  });

  it('refuse un autre utilisateur et un faux secret', async () => {
    const other = await seedUser(t, { phone: '+33699999999' });
    await expect(
      t.withIdentity({ subject: other }).query(api.payments.selfRefundInfo, { eventId }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(
      t.mutation(api.payments.completeSelfRefund, {
        webhookSecret: 'faux',
        userId: ownerId,
        eventId,
      }),
    ).rejects.toThrow();
  });
});
