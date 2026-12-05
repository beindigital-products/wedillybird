// @vitest-environment edge-runtime
/**
 * FON2-001 — un event créé avec le Premium choisi accepte 250 invités tant que
 * rien n'est payé ; si le couple paie ensuite l'Essentiel (100 max), le plafond
 * du forfait PAYÉ doit s'appliquer à l'enregistrement du paiement, à la
 * publication et à l'envoi des invitations.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import {
  newHarness,
  seedEvent,
  seedUser,
  WEBHOOK_SECRET,
  type Harness,
} from './utils/convex-harness';

let t: Harness;
let ownerId: Id<'users'>;
let eventId: Id<'events'>;

const batch = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ fullName: `Invité ${i}`, plusOnesAllowed: 0 }));
const asOwner = () => t.withIdentity({ subject: ownerId });

beforeEach(async () => {
  t = newHarness();
  ownerId = await seedUser(t);
  eventId = await seedEvent(t, ownerId);
  // Premium choisi, rien de payé : 250 invités acceptés.
  await t.run(async (ctx) =>
    ctx.db.patch(eventId, { pendingPlanTier: 'premium', status: 'draft' }),
  );
  await asOwner().mutation(api.guests.addMany, { eventId, guests: batch(250) });
});

async function payEssential() {
  await t.run(async (ctx) => ctx.db.patch(eventId, { planTier: 'essential' }));
}

describe('getById — expose le nombre d’invités', () => {
  it('guestCount = 250', async () => {
    const ev = await asOwner().query(api.events.getById, { eventId });
    expect(ev?.guestCount).toBe(250);
  });
});

describe('recordIntent — Essentiel refusé au-delà de 100 invités', () => {
  const intent = (plan: 'essential' | 'premium') =>
    asOwner().mutation(api.payments.recordIntent, {
      webhookSecret: WEBHOOK_SECRET,
      eventId,
      plan,
      currency: 'EUR',
      amountMinor: 2900,
      provider: 'stripe',
      providerSessionId: `cs_${plan}`,
    });

  it('essential : GUEST_LIMIT_EXCEEDED', async () => {
    await expect(intent('essential')).rejects.toThrow('GUEST_LIMIT_EXCEEDED');
  });

  it('premium : accepté (250 ≤ 250)', async () => {
    await expect(intent('premium')).resolves.toBeTruthy();
  });
});

describe('publish — plafond du forfait payé', () => {
  it('Essentiel payé avec 250 invités : refusé', async () => {
    await payEssential();
    await expect(asOwner().mutation(api.events.publish, { eventId })).rejects.toThrow(
      'INVITATION_LIMIT_EXCEEDED',
    );
  });

  it('Essentiel payé avec exactement 100 invités : publié', async () => {
    await payEssential();
    const guests = await t.run(async (ctx) =>
      ctx.db
        .query('guests')
        .withIndex('by_event', (q) => q.eq('eventId', eventId))
        .collect(),
    );
    await t.run(async (ctx) => {
      for (const g of guests.slice(100)) await ctx.db.delete(g._id);
    });
    await expect(asOwner().mutation(api.events.publish, { eventId })).resolves.toMatchObject({
      status: 'active',
    });
  });

  it('Premium payé avec 250 invités : publié', async () => {
    await t.run(async (ctx) => ctx.db.patch(eventId, { planTier: 'premium' }));
    await expect(asOwner().mutation(api.events.publish, { eventId })).resolves.toMatchObject({
      status: 'active',
    });
  });
});

describe('broadcast — plafond du forfait payé', () => {
  it('Essentiel payé avec 250 invités : refusé avant tout envoi', async () => {
    await payEssential();
    await t.run(async (ctx) => ctx.db.patch(eventId, { status: 'active' }));
    await expect(asOwner().action(api.invitationActions.broadcast, { eventId })).rejects.toThrow(
      'INVITATION_LIMIT_EXCEEDED',
    );
  });
});
