// @vitest-environment edge-runtime
/** Alertes aux invités: accès, prérequis, quota et intervalle, sur les VRAIES fonctions Convex. */
import { beforeEach, describe, expect, it } from 'vitest';
import { api, internal } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { newHarness, seedEvent, seedUser, type Harness } from './utils/convex-harness';

let t: Harness;
let ownerId: Id<'users'>;
let eventId: Id<'events'>;

beforeEach(async () => {
  t = newHarness();
  ownerId = await seedUser(t);
  eventId = await seedEvent(t, ownerId);
  await t.run(async (ctx) => {
    await ctx.db.patch(eventId, {
      planTier: 'signature',
      invitationSections: { seating: { shared: true }, announcement: { text: 'Navette à 14 h' } },
    });
    const base = {
      eventId,
      plusOnesAllowed: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await ctx.db.insert('guests', {
      ...base,
      fullName: 'Présente',
      phone: '+33611111111',
      email: 'a@exemple.com',
      rsvpStatus: 'attending',
      qrCodeToken: 'ALERT1',
    });
    await ctx.db.insert('guests', {
      ...base,
      fullName: 'Désinscrite',
      phone: '+33622222222',
      optedOutAt: Date.now(),
      rsvpStatus: 'attending',
      qrCodeToken: 'ALERT2',
    });
    await ctx.db.insert('guests', {
      ...base,
      fullName: 'Absent',
      phone: '+33633333333',
      rsvpStatus: 'declined',
      qrCodeToken: 'ALERT3',
    });
  });
});

describe('guestAlerts', () => {
  it('prépare les seuls invités présents, sans le numéro d’un désinscrit', async () => {
    const prep = await t.query(internal.guestAlerts._prepare, {
      eventId,
      requesterId: ownerId,
      kind: 'seating',
    });
    expect(prep.paid).toBe(true);
    expect(prep.guests.map((g) => g.fullName).sort()).toEqual(['Désinscrite', 'Présente']);
    expect(prep.guests.find((g) => g.fullName === 'Désinscrite')?.phone).toBeUndefined();
  });

  it('refuse un autre utilisateur et un plan de table non partagé', async () => {
    const other = await seedUser(t, { phone: '+33699999999' });
    await expect(
      t.query(internal.guestAlerts._prepare, { eventId, requesterId: other, kind: 'seating' }),
    ).rejects.toThrow('FORBIDDEN');
    await t.run(async (ctx) => ctx.db.patch(eventId, { invitationSections: {} }));
    await expect(
      t.query(internal.guestAlerts._prepare, { eventId, requesterId: ownerId, kind: 'seating' }),
    ).rejects.toThrow('NOTHING_TO_ALERT');
  });

  it('applique l’intervalle de 24 h et le quota', async () => {
    const counts = { whatsapp: 1, sms: 0, email: 1, skipped: 0, failed: 0 };
    await t.mutation(internal.guestAlerts._record, {
      eventId,
      kind: 'seating',
      sentBy: ownerId,
      paid: true,
      counts,
    });
    await expect(
      t.query(internal.guestAlerts._prepare, { eventId, requesterId: ownerId, kind: 'seating' }),
    ).rejects.toThrow('TOO_SOON');

    // 2e alerte payante (annonce), puis plus de quota Signature = email seulement
    await t.mutation(internal.guestAlerts._record, {
      eventId,
      kind: 'announcement',
      sentBy: ownerId,
      paid: true,
      counts,
    });
    await t.run(async (ctx) => {
      for (const row of await ctx.db.query('guestAlerts').collect()) {
        await ctx.db.patch(row._id, { sentAt: Date.now() - 3 * 86_400_000 });
      }
    });
    const prep = await t.query(internal.guestAlerts._prepare, {
      eventId,
      requesterId: ownerId,
      kind: 'seating',
    });
    expect(prep.paid).toBe(false);

    const status = await t.withIdentity({ subject: ownerId }).query(api.guestAlerts.status, {
      eventId,
    });
    expect(status).toMatchObject({ quota: 2, used: 2, remaining: 0 });
  });
});
