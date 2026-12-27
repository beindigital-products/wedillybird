// @vitest-environment edge-runtime
/**
 * Réponse par moment (cérémonie, dîner, brunch…), sur les VRAIES fonctions Convex.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { api, internal } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { newHarness, seedEvent, seedUser, type Harness } from './utils/convex-harness';

let t: Harness;
let ownerId: Id<'users'>;
let eventId: Id<'events'>;

const asOwner = () => t.withIdentity({ subject: ownerId });
const MOMENTS = [
  { id: 'c', label: 'Cérémonie', startsAt: 1_000 },
  { id: 'd', label: 'Dîner', startsAt: 2_000, seated: true },
  { id: 'b', label: 'Brunch', startsAt: 3_000 },
];

async function addGuest(name: string, token: string, status: 'pending' | 'attending' = 'pending') {
  return t.run(async (ctx) =>
    ctx.db.insert('guests', {
      eventId,
      fullName: name,
      plusOnesAllowed: 1,
      rsvpStatus: status,
      qrCodeToken: token,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }),
  );
}

beforeEach(async () => {
  t = newHarness();
  ownerId = await seedUser(t);
  eventId = await seedEvent(t, ownerId);
  await t.run(async (ctx) => {
    await ctx.db.patch(eventId, { planTier: 'signature' });
  });
});

describe('updateMoments', () => {
  it('refuse sur Essentiel, accepte dès Signature', async () => {
    await t.run(async (ctx) => {
      await ctx.db.patch(eventId, { planTier: 'essential' });
    });
    await expect(
      asOwner().mutation(api.events.updateMoments, { eventId, moments: MOMENTS }),
    ).rejects.toThrow('FEATURE_LOCKED');
    await t.run(async (ctx) => {
      await ctx.db.patch(eventId, { planTier: 'signature' });
    });
    const res = await asOwner().mutation(api.events.updateMoments, { eventId, moments: MOMENTS });
    expect(res.moments.map((m) => m.id)).toEqual(['c', 'd', 'b']);
  });

  it('la réponse existante devient la réponse à chaque moment (rien ne casse)', async () => {
    const gid = await addGuest('Awa', 'TOKA', 'attending');
    await asOwner().mutation(api.events.updateMoments, { eventId, moments: MOMENTS });
    const g = await t.run(async (ctx) => ctx.db.get(gid));
    expect(g?.rsvpStatus).toBe('attending');
    expect(g?.momentRsvps?.map((a) => [a.momentId, a.status])).toEqual([
      ['c', 'attending'],
      ['d', 'attending'],
      ['b', 'attending'],
    ]);
  });

  it('retirer les moments (ou n’en garder qu’un) revient à une seule réponse', async () => {
    const gid = await addGuest('Awa', 'TOKA', 'attending');
    await asOwner().mutation(api.events.updateMoments, { eventId, moments: MOMENTS });
    await asOwner().mutation(api.events.updateMoments, { eventId, moments: [MOMENTS[0]!] });
    const g = await t.run(async (ctx) => ctx.db.get(gid));
    expect(g?.momentRsvps).toBeUndefined();
    expect(g?.rsvpStatus).toBe('attending');
  });

  it('supprimer un moment retire ses réponses et recalcule le statut global', async () => {
    const gid = await addGuest('Awa', 'TOKA');
    await asOwner().mutation(api.events.updateMoments, { eventId, moments: MOMENTS });
    await t.mutation(api.rsvps.submit, {
      token: 'TOKA',
      rsvpStatus: 'attending',
      momentAnswers: [
        { momentId: 'c', status: 'attending' },
        { momentId: 'd', status: 'declined' },
        { momentId: 'b', status: 'declined' },
      ],
    });
    await asOwner().mutation(api.events.updateMoments, {
      eventId,
      moments: MOMENTS.filter((m) => m.id !== 'c'),
    });
    const g = await t.run(async (ctx) => ctx.db.get(gid));
    expect(g?.rsvpStatus).toBe('declined');
  });
});

describe('rsvps.submit par moment', () => {
  beforeEach(async () => {
    await asOwner().mutation(api.events.updateMoments, { eventId, moments: MOMENTS });
  });

  it('dérive le statut global : présent dès un moment', async () => {
    const gid = await addGuest('Awa', 'TOKA');
    await t.mutation(api.rsvps.submit, {
      token: 'TOKA',
      rsvpStatus: 'declined', // ignoré : les réponses par moment font foi
      momentAnswers: [
        { momentId: 'c', status: 'attending' },
        { momentId: 'd', status: 'declined' },
        { momentId: 'b', status: 'declined' },
      ],
    });
    const g = await t.run(async (ctx) => ctx.db.get(gid));
    expect(g?.rsvpStatus).toBe('attending');
    expect(g?.momentRsvps).toHaveLength(3);
  });

  it('exige une réponse pour chaque moment invité', async () => {
    await addGuest('Awa', 'TOKA');
    await expect(
      t.mutation(api.rsvps.submit, {
        token: 'TOKA',
        rsvpStatus: 'attending',
        momentAnswers: [{ momentId: 'c', status: 'attending' }],
      }),
    ).rejects.toThrow('MOMENT_ANSWER_REQUIRED');
  });

  it('invité à la cérémonie seule : ne répond que pour elle, refuse le dîner', async () => {
    const gid = await addGuest('Oncle Paul', 'TOKP');
    await asOwner().mutation(api.guests.setMoments, {
      eventId,
      guestIds: [gid],
      momentIds: ['c'],
    });
    await expect(
      t.mutation(api.rsvps.submit, {
        token: 'TOKP',
        rsvpStatus: 'attending',
        momentAnswers: [
          { momentId: 'c', status: 'attending' },
          { momentId: 'd', status: 'attending' },
        ],
      }),
    ).rejects.toThrow('MOMENT_NOT_INVITED');
    await t.mutation(api.rsvps.submit, {
      token: 'TOKP',
      rsvpStatus: 'attending',
      momentAnswers: [{ momentId: 'c', status: 'attending' }],
    });
    const view = await t.query(api.guests.getByToken, { token: 'TOKP' });
    expect(view?.guest.invitedMomentIds).toEqual(['c']);
  });

  it('un client sans momentAnswers applique rsvpStatus à tous les moments invités', async () => {
    const gid = await addGuest('Awa', 'TOKA');
    await t.mutation(api.rsvps.submit, { token: 'TOKA', rsvpStatus: 'maybe' });
    const g = await t.run(async (ctx) => ctx.db.get(gid));
    expect(g?.rsvpStatus).toBe('maybe');
    expect(g?.momentRsvps?.every((a) => a.status === 'maybe')).toBe(true);
  });

  it('un mariage sans moments garde le comportement historique', async () => {
    await asOwner().mutation(api.events.updateMoments, { eventId, moments: [] });
    const gid = await addGuest('Awa', 'TOKA');
    await t.mutation(api.rsvps.submit, { token: 'TOKA', rsvpStatus: 'attending' });
    const g = await t.run(async (ctx) => ctx.db.get(gid));
    expect(g?.rsvpStatus).toBe('attending');
    expect(g?.momentRsvps).toBeUndefined();
  });
});

describe('plan de table', () => {
  it('ne place que les invités qui viennent à un moment « à table »', async () => {
    await asOwner().mutation(api.events.updateMoments, { eventId, moments: MOMENTS });
    await addGuest('Dineur', 'TOKD');
    await addGuest('Cérémonie seule', 'TOKC');
    await t.mutation(api.rsvps.submit, {
      token: 'TOKD',
      rsvpStatus: 'attending',
      momentAnswers: [
        { momentId: 'c', status: 'attending' },
        { momentId: 'd', status: 'attending' },
        { momentId: 'b', status: 'declined' },
      ],
    });
    await t.mutation(api.rsvps.submit, {
      token: 'TOKC',
      rsvpStatus: 'attending',
      momentAnswers: [
        { momentId: 'c', status: 'attending' },
        { momentId: 'd', status: 'declined' },
        { momentId: 'b', status: 'declined' },
      ],
    });
    const plan = await asOwner().query(api.seating.getSeatingPlan, { eventId });
    expect(plan.unassigned.map((u) => u.fullName)).toEqual(['Dineur']);
  });
});

describe('pointage par moment', () => {
  it('pointe un moment sans toucher aux autres, signale un non-invité', async () => {
    await asOwner().mutation(api.events.updateMoments, { eventId, moments: MOMENTS });
    const gid = await addGuest('Awa', 'TOKA');
    await asOwner().mutation(api.guests.setMoments, { eventId, guestIds: [gid], momentIds: ['c'] });

    const first = await asOwner().mutation(api.guests.checkInByToken, {
      token: 'TOKA',
      eventId,
      momentId: 'c',
    });
    expect(first.alreadyCheckedIn).toBe(false);
    const again = await asOwner().mutation(api.guests.checkInByToken, {
      token: 'TOKA',
      eventId,
      momentId: 'c',
    });
    expect(again.alreadyCheckedIn).toBe(true);
    const dinner = await asOwner().mutation(api.guests.checkInByToken, {
      token: 'TOKA',
      eventId,
      momentId: 'd',
    });
    expect(dinner.alreadyCheckedIn).toBe(false);
    expect(dinner.notInvited).toBe(true);

    await asOwner().mutation(api.guests.undoCheckIn, { guestId: gid, momentId: 'd' });
    const g = await t.run(async (ctx) => ctx.db.get(gid));
    expect(g?.momentCheckIns?.map((c) => c.momentId)).toEqual(['c']);
    expect(g?.checkedInAt).toBeDefined();
  });
});

describe('relances', () => {
  it('J-7 inclut un invité présent mais sans réponse à un moment', async () => {
    await asOwner().mutation(api.events.updateMoments, { eventId, moments: MOMENTS.slice(0, 2) });
    const gid = await addGuest('Awa', 'TOKA', 'attending');
    await t.run(async (ctx) => {
      await ctx.db.patch(gid, {
        momentRsvps: [{ momentId: 'c', status: 'attending', respondedAt: 1 }],
      });
    });
    const rows = await t.query(internal.reminders.listAttendingGuestsForReminder, {
      eventId,
      tier: 'd7',
    });
    expect(rows.map((r) => r.fullName)).toEqual(['Awa']);
  });
});
