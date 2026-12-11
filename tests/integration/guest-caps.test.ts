// @vitest-environment edge-runtime
/**
 * FON-010 / INT-010 : les plafonds d'invitations de la grille sont appliqués par
 * le serveur — Essentiel 100, Premium 250, event d'agence 150 — quel que soit
 * `events.maxGuests` stocké (5000 historique). Le plafond suit le forfait.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { newHarness, seedEvent, seedUser, type Harness } from './utils/convex-harness';

let t: Harness;
let ownerId: Id<'users'>;
let eventId: Id<'events'>;

const batch = (n: number, prefix = 'Invité') =>
  Array.from({ length: n }, (_, i) => ({ fullName: `${prefix} ${i}`, plusOnesAllowed: 0 }));

beforeEach(async () => {
  t = newHarness();
  ownerId = await seedUser(t);
  eventId = await seedEvent(t, ownerId);
});

const asOwner = () => t.withIdentity({ subject: ownerId });

async function setPlan(plan: Record<string, unknown>) {
  await t.run(async (ctx) => ctx.db.patch(eventId, plan));
}

describe('plafonds d’invitations', () => {
  it('Essentiel : 120 passent, la 121e est refusée même si maxGuests stocké vaut 5000', async () => {
    await setPlan({ planTier: 'essential', maxGuests: 5000 });
    await asOwner().mutation(api.guests.addMany, { eventId, guests: batch(120) });
    await expect(
      asOwner().mutation(api.guests.add, { eventId, fullName: 'De trop', plusOnesAllowed: 0 }),
    ).rejects.toThrow('INVITATION_LIMIT_REACHED');
    await expect(
      asOwner().mutation(api.guests.addMany, { eventId, guests: batch(1, 'Lot') }),
    ).rejects.toThrow('INVITATION_LIMIT_REACHED');
  });

  it('Essentiel : un import de 125 invités est refusé en bloc (rien n’est écrit)', async () => {
    await setPlan({ planTier: 'essential' });
    await expect(
      asOwner().mutation(api.guests.addMany, { eventId, guests: batch(125) }),
    ).rejects.toThrow('INVITATION_LIMIT_REACHED');
  });

  it('Prestige : 400 passent, la 401e est refusée', async () => {
    await setPlan({ planTier: 'premium' });
    await asOwner().mutation(api.guests.addMany, { eventId, guests: batch(400) });
    await expect(
      asOwner().mutation(api.guests.add, { eventId, fullName: 'De trop', plusOnesAllowed: 0 }),
    ).rejects.toThrow('INVITATION_LIMIT_REACHED');
  });

  it('event d’agence : 200 par event', async () => {
    const orgId = await t.run(async (ctx) =>
      ctx.db.insert('organizations', {
        name: 'Agence',
        slug: 'agence-test',
        ownerId,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      } as never),
    );
    await setPlan({ organizationId: orgId });
    await asOwner().mutation(api.guests.addMany, { eventId, guests: batch(200) });
    await expect(
      asOwner().mutation(api.guests.add, { eventId, fullName: 'De trop', plusOnesAllowed: 0 }),
    ).rejects.toThrow('INVITATION_LIMIT_REACHED');
  });

  it('le plafond suit le forfait : Essentiel plein, puis Prestige après paiement', async () => {
    await setPlan({ planTier: 'essential' });
    await asOwner().mutation(api.guests.addMany, { eventId, guests: batch(120) });
    await setPlan({ planTier: 'premium' });
    await asOwner().mutation(api.guests.add, { eventId, fullName: 'Nouveau', plusOnesAllowed: 0 });
  });

  it('events.getById et listByOwner exposent la vraie limite, pas 5000', async () => {
    await setPlan({ planTier: 'essential', maxGuests: 5000 });
    const ev = await asOwner().query(api.events.getById, { eventId });
    expect(ev?.maxGuests).toBe(120);
    const list = await asOwner().query(api.events.listByOwner, {});
    expect(list[0]?.maxGuests).toBe(120);
    await setPlan({ planTier: 'premium' });
    expect((await asOwner().query(api.events.getById, { eventId }))?.maxGuests).toBe(400);
  });
});
