// @vitest-environment edge-runtime
/**
 * Plan de table vu par l'invité (`guests.getByToken().seating`) : rien n'est
 * exposé hors partage explicite, hors formule Signature+, ou avant la
 * confirmation ; message d'attente si l'invité n'est pas encore placé ;
 * prénoms des voisins seulement si le couple l'autorise.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { newHarness, seedEvent, seedUser, type Harness } from './utils/convex-harness';

let t: Harness;
let eventId: Id<'events'>;
let tableId: Id<'tables'>;
let me: Id<'guests'>;
const TOKEN = 'TOKEN-ME-0001';

async function insertGuest(
  fullName: string,
  token: string,
  patch: Record<string, unknown> = {},
): Promise<Id<'guests'>> {
  return t.run(async (ctx) =>
    ctx.db.insert('guests', {
      eventId,
      fullName,
      plusOnesAllowed: 1,
      rsvpStatus: 'attending',
      qrCodeToken: token,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...patch,
    } as never),
  );
}

const seatingOf = async () => (await t.query(api.guests.getByToken, { token: TOKEN }))?.seating;

beforeEach(async () => {
  t = newHarness();
  const ownerId = await seedUser(t, { email: 'o@test.dev' });
  eventId = await seedEvent(t, ownerId, { slug: 'alice-et-bob' });
  await t.run(async (ctx) => {
    await ctx.db.patch(eventId, {
      planTier: 'signature',
      invitationSections: { seating: { shared: true } },
    });
    tableId = await ctx.db.insert('tables', {
      eventId,
      name: 'Pivoines',
      capacity: 8,
      order: 0,
      createdAt: 1,
      updatedAt: 1,
    });
  });
  me = await insertGuest('Aminata Diallo', TOKEN, { plusOnesNames: ['Ibrahim Diallo'] });
});

describe('guests.getByToken — seating', () => {
  it('invité confirmé mais pas placé : état d’attente, aucune table', async () => {
    const s = await seatingOf();
    expect(s?.members.map((m) => m.tableName)).toEqual([null, null]);
    expect(s?.room).toBeNull();
  });

  it('invité placé : sa table, et son accompagnant à une autre table', async () => {
    const other = await t.run(async (ctx) =>
      ctx.db.insert('tables', {
        eventId,
        name: 'Roses',
        capacity: 8,
        order: 1,
        createdAt: 1,
        updatedAt: 1,
      }),
    );
    await t.run(async (ctx) => {
      await ctx.db.patch(me, { tableId });
      await ctx.db.insert('tableAssignments', {
        eventId,
        guestId: me,
        memberIndex: 1,
        tableId: other,
        createdAt: 1,
        updatedAt: 1,
      });
    });
    const s = await seatingOf();
    expect(s?.members).toEqual([
      { name: 'Aminata', tableId: String(tableId), tableName: 'Pivoines' },
      { name: 'Ibrahim', tableId: String(other), tableName: 'Roses' },
    ]);
  });

  it('rien n’est exposé : plan non partagé, invité non confirmé, formule Essentiel', async () => {
    await t.run(async (ctx) => ctx.db.patch(eventId, { invitationSections: {} }));
    expect(await seatingOf()).toBeNull();

    await t.run(async (ctx) =>
      ctx.db.patch(eventId, { invitationSections: { seating: { shared: true } } }),
    );
    await t.run(async (ctx) => ctx.db.patch(me, { rsvpStatus: 'maybe' }));
    expect(await seatingOf()).toBeNull();

    await t.run(async (ctx) => ctx.db.patch(me, { rsvpStatus: 'attending' }));
    await t.run(async (ctx) => ctx.db.patch(eventId, { planTier: 'essential' }));
    expect(await seatingOf()).toBeNull();
  });

  it('voisins : prénoms seulement si le couple l’autorise, jamais les absents', async () => {
    await insertGuest('Marie Curie', 'T2', { tableId });
    await insertGuest('Paul Absent', 'T3', { tableId, rsvpStatus: 'declined' });
    await t.run(async (ctx) => ctx.db.patch(me, { tableId }));

    expect((await seatingOf())?.neighbors).toEqual([]);

    await t.run(async (ctx) =>
      ctx.db.patch(eventId, {
        invitationSections: { seating: { shared: true, showNeighbors: true } },
      }),
    );
    expect((await seatingOf())?.neighbors).toEqual(['Marie']);
  });
});
