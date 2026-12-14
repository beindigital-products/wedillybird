// @vitest-environment edge-runtime
/**
 * Délai de correction après publication : le couple, la date et le fuseau
 * restent modifiables 3 jours après la première publication, puis sont figés.
 * Le reste (titre, lieu, programme...) reste modifiable.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import {
  newHarness,
  seedEvent,
  seedUser,
  WEBHOOK_SECRET,
  type Harness,
} from './utils/convex-harness';

const DAY = 24 * 60 * 60 * 1000;

let t: Harness;
let owner: Id<'users'>;
let orgId: Id<'organizations'>;
const asOwner = () => t.withIdentity({ subject: owner });

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-10T10:00:00Z'));
  t = newHarness();
  owner = await seedUser(t, { email: 'planner@test.dev', fullName: 'Planner' });
  orgId = await t.run(async (ctx) => {
    const now = Date.now();
    const id = await ctx.db.insert('organizations', {
      name: 'Agence',
      slug: 'agence-delai',
      ownerId: owner,
      createdAt: now,
      updatedAt: now,
    } as never);
    await ctx.db.insert('organizationMemberships', {
      organizationId: id,
      userId: owner,
      role: 'owner',
      status: 'active',
      invitedBy: owner,
      invitedAt: now,
      acceptedAt: now,
    } as never);
    return id;
  });
});

afterEach(() => {
  vi.useRealTimers();
});

async function publishedProWedding() {
  const eventId = await seedEvent(t, owner, { eventDate: Date.now() + 200 * DAY });
  await t.run(async (ctx) => ctx.db.patch(eventId, { organizationId: orgId, status: 'draft' }));
  await t.mutation(api.paygPurchases.markPurchase, {
    webhookSecret: WEBHOOK_SECRET,
    organizationId: orgId,
    requesterId: owner,
    pack: 'single',
    stripeSessionId: 'cs_delai_1',
    amountMinor: 9480,
    currency: 'EUR',
  });
  await asOwner().mutation(api.events.publish, { eventId });
  return eventId;
}

const get = (id: Id<'events'>) => t.run(async (ctx) => ctx.db.get(id));

describe('délai de correction après publication', () => {
  it('pose la première publication une seule fois', async () => {
    const eventId = await publishedProWedding();
    const first = (await get(eventId))!.firstPublishedAt;
    expect(first).toBe(Date.now());

    vi.setSystemTime(Date.now() + DAY);
    await asOwner().mutation(api.events.unpublish, { eventId });
    await asOwner().mutation(api.events.publish, { eventId });
    expect((await get(eventId))!.firstPublishedAt).toBe(first);
  });

  it('laisse corriger le couple et la date pendant 3 jours', async () => {
    const eventId = await publishedProWedding();
    vi.setSystemTime(Date.now() + 3 * DAY - 60_000);
    const newDate = Date.now() + 100 * DAY;
    await asOwner().mutation(api.events.update, {
      eventId,
      partnerA: 'Inès',
      partnerB: 'Yanis',
      eventDate: newDate,
    });
    const ev = (await get(eventId))!;
    expect(ev.coupleNames).toEqual({ partnerA: 'Inès', partnerB: 'Yanis' });
    expect(ev.eventDate).toBe(newDate);
  });

  it('fige les prénoms, la date et le fuseau ensuite', async () => {
    const eventId = await publishedProWedding();
    const before = (await get(eventId))!;
    vi.setSystemTime(Date.now() + 3 * DAY + 60_000);

    await expect(
      asOwner().mutation(api.events.update, { eventId, partnerA: 'Autre' }),
    ).rejects.toThrow(/IDENTITY_LOCKED/);
    await expect(
      asOwner().mutation(api.events.update, { eventId, eventDate: Date.now() + 50 * DAY }),
    ).rejects.toThrow(/IDENTITY_LOCKED/);
    await expect(
      asOwner().mutation(api.events.update, { eventId, timezone: 'America/New_York' }),
    ).rejects.toThrow(/IDENTITY_LOCKED/);

    const after = (await get(eventId))!;
    expect(after.coupleNames).toEqual(before.coupleNames);
    expect(after.eventDate).toBe(before.eventDate);
  });

  it('accepte les mêmes valeurs et les autres champs après le délai', async () => {
    const eventId = await publishedProWedding();
    const ev = (await get(eventId))!;
    vi.setSystemTime(Date.now() + 10 * DAY);
    await asOwner().mutation(api.events.update, {
      eventId,
      partnerA: ` ${ev.coupleNames.partnerA} `,
      partnerB: ev.coupleNames.partnerB,
      eventDate: ev.eventDate + 30_000,
      timezone: ev.timezone,
      title: 'Nouveau titre',
      venue: { name: 'Château', address: '1 rue du Parc' },
    });
    const after = (await get(eventId))!;
    expect(after.title).toBe('Nouveau titre');
    expect(after.venue?.name).toBe('Château');
  });

  it('dépublier ne rouvre pas le délai', async () => {
    const eventId = await publishedProWedding();
    vi.setSystemTime(Date.now() + 5 * DAY);
    await asOwner().mutation(api.events.unpublish, { eventId });
    await expect(
      asOwner().mutation(api.events.update, { eventId, partnerB: 'Autre' }),
    ).rejects.toThrow(/IDENTITY_LOCKED/);
  });

  it('ne verrouille jamais un brouillon jamais publié', async () => {
    const eventId = await seedEvent(t, owner, { eventDate: Date.now() + 200 * DAY });
    await t.run(async (ctx) => ctx.db.patch(eventId, { status: 'draft' }));
    vi.setSystemTime(Date.now() + 30 * DAY);
    await asOwner().mutation(api.events.update, { eventId, partnerA: 'Libre' });
    expect((await get(eventId))!.coupleNames.partnerA).toBe('Libre');
  });
});
