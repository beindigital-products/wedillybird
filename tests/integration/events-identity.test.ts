// @vitest-environment edge-runtime
/**
 * convex/events.ts, guests.ts, seating.ts, photoBooks.ts, coupleSpace.ts :
 * l'identité vient de ctx.auth (anonyme rejeté, un autre utilisateur ne peut
 * pas agir) + SEC-016 (`events.getBySlug` ne livre pas un brouillon à un anonyme).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { newHarness, seedEvent, seedUser, type Harness } from './utils/convex-harness';

let t: Harness;
let ownerId: Id<'users'>;
let otherId: Id<'users'>;
let eventId: Id<'events'>;
let slug: string;

beforeEach(async () => {
  t = newHarness();
  ownerId = await seedUser(t, { email: 'o@test.dev' });
  otherId = await seedUser(t, { email: 'x@test.dev' });
  slug = 'alice-et-bob';
  eventId = await seedEvent(t, ownerId, { slug });
  await t.run(async (ctx) => ctx.db.patch(eventId, { planTier: 'premium', status: 'draft' }));
});

const asOwner = () => t.withIdentity({ subject: ownerId });
const asOther = () => t.withIdentity({ subject: otherId });
const future = () => Date.now() + 200 * 24 * 3600 * 1000;

describe('events — identité', () => {
  it('anonyme rejeté sur les fonctions publiques', async () => {
    await expect(t.mutation(api.events.publish, { eventId })).rejects.toThrow('UNAUTHENTICATED');
    await expect(t.mutation(api.events.update, { eventId, title: 'Nouveau' })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(t.query(api.events.listByOwner, {})).rejects.toThrow('UNAUTHENTICATED');
    await expect(t.query(api.events.getById, { eventId })).rejects.toThrow('UNAUTHENTICATED');
    await expect(
      t.mutation(api.events.create, {
        title: 'Mariage',
        partnerA: 'A',
        partnerB: 'B',
        eventDate: future(),
        timezone: 'Europe/Paris',
      }),
    ).rejects.toThrow('UNAUTHENTICATED');
  });

  it('un argument requesterId usurpé est ignoré : seul le JWT compte', async () => {
    await expect(
      asOther().mutation(api.events.update, { eventId, requesterId: ownerId, title: 'Pirate' }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(
      asOther().mutation(api.events.publish, { eventId, requesterId: ownerId }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(
      asOther().mutation(api.events.archive, { eventId, requesterId: ownerId }),
    ).rejects.toThrow('FORBIDDEN');
  });

  it('getById ne révèle pas l’event à un tiers (null)', async () => {
    expect(await asOther().query(api.events.getById, { eventId })).toBeNull();
    expect((await asOwner().query(api.events.getById, { eventId }))?._id).toBe(eventId);
  });

  it('create : le propriétaire est l’identité authentifiée', async () => {
    const { id } = await asOther().mutation(api.events.create, {
      ownerId,
      title: 'Mariage X',
      partnerA: 'A',
      partnerB: 'B',
      eventDate: future(),
      timezone: 'Europe/Paris',
    });
    const ev = await t.run(async (ctx) => ctx.db.get(id));
    expect(ev?.ownerId).toBe(otherId);
  });

  it('listByOwner ne renvoie que les events de l’appelant', async () => {
    expect(await asOther().query(api.events.listByOwner, {})).toEqual([]);
    expect(await asOwner().query(api.events.listByOwner, {})).toHaveLength(1);
  });
});

describe('guests / seating / photoBooks / coupleSpace — identité', () => {
  it('guests : anonyme rejeté, tiers refusé', async () => {
    await expect(
      t.mutation(api.guests.add, { eventId, fullName: 'X', plusOnesAllowed: 0 }),
    ).rejects.toThrow('UNAUTHENTICATED');
    await expect(t.query(api.guests.listByEvent, { eventId })).rejects.toThrow('UNAUTHENTICATED');
    await expect(
      asOther().mutation(api.guests.add, {
        eventId,
        requesterId: ownerId,
        fullName: 'X',
        plusOnesAllowed: 0,
      }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(asOther().query(api.guests.listByEvent, { eventId })).rejects.toThrow('FORBIDDEN');
  });

  it('guests.update permet de corriger un invité (INT-016) mais pas à un tiers', async () => {
    const { id } = await asOwner().mutation(api.guests.add, {
      eventId,
      fullName: 'Aminata',
      phone: '+3361234567',
      plusOnesAllowed: 0,
    });
    await asOwner().mutation(api.guests.update, { guestId: id, phone: '+33612345678' });
    const rows = await asOwner().query(api.guests.listByEvent, { eventId });
    expect(rows[0]?.phone).toBe('+33612345678');
    await expect(
      asOther().mutation(api.guests.update, { guestId: id, phone: '+33699999999' }),
    ).rejects.toThrow('FORBIDDEN');
  });

  it('seating : anonyme rejeté, tiers refusé', async () => {
    await expect(t.query(api.seating.getSeatingPlan, { eventId })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(asOther().query(api.seating.getSeatingPlan, { eventId })).rejects.toThrow(
      'FORBIDDEN',
    );
  });

  it('coupleSpace : anonyme rejeté, tiers refusé', async () => {
    await expect(t.query(api.coupleSpace.bundle, {})).rejects.toThrow('UNAUTHENTICATED');
    await expect(
      asOther().mutation(api.coupleSpace.setBudgetEnvelope, { eventId, amount: 100 } as never),
    ).rejects.toThrow();
  });

  it('photoBooks : anonyme rejeté', async () => {
    await expect(t.query(api.photoBooks.getForEvent, { eventId })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
  });
});

describe('SEC-016 events.getBySlug', () => {
  it('ne renvoie pas un brouillon à un anonyme', async () => {
    expect(await t.query(api.events.getBySlug, { slug })).toBeNull();
  });

  it('renvoie un event publié (actif) à un anonyme', async () => {
    await t.run(async (ctx) => ctx.db.patch(eventId, { status: 'active' }));
    expect((await t.query(api.events.getBySlug, { slug }))?.slug).toBe(slug);
  });

  it('un brouillon reste visible de son propriétaire', async () => {
    expect((await asOwner().query(api.events.getBySlug, { slug }))?.slug).toBe(slug);
    expect(await asOther().query(api.events.getBySlug, { slug })).toBeNull();
  });
});
