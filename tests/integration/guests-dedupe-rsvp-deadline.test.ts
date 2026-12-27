// @vitest-environment edge-runtime
/**
 * Doublons d'invités (téléphone / email) et date limite de réponse, sur les
 * VRAIES fonctions Convex.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { newHarness, seedEvent, seedUser, type Harness } from './utils/convex-harness';

let t: Harness;
let ownerId: Id<'users'>;
let eventId: Id<'events'>;

beforeEach(async () => {
  t = newHarness();
  ownerId = await seedUser(t);
  eventId = await seedEvent(t, ownerId);
});

const asOwner = () => t.withIdentity({ subject: ownerId });

describe('doublons', () => {
  it('add refuse un téléphone déjà présent, même écrit autrement', async () => {
    await asOwner().mutation(api.guests.add, {
      eventId,
      fullName: 'Aminata',
      phone: '+33612345678',
      plusOnesAllowed: 0,
    });
    await expect(
      asOwner().mutation(api.guests.add, {
        eventId,
        fullName: 'Aminata bis',
        phone: '06 12 34 56 78',
        plusOnesAllowed: 0,
      }),
    ).rejects.toThrow('DUPLICATE_GUEST');
  });

  it('add refuse un email déjà présent (casse ignorée)', async () => {
    await asOwner().mutation(api.guests.add, {
      eventId,
      fullName: 'Léa',
      email: 'lea@exemple.com',
      plusOnesAllowed: 0,
    });
    await expect(
      asOwner().mutation(api.guests.add, {
        eventId,
        fullName: 'Léa 2',
        email: 'LEA@exemple.com',
        plusOnesAllowed: 0,
      }),
    ).rejects.toThrow('DUPLICATE_GUEST');
  });

  it('addMany ignore les doublons (liste et lot)', async () => {
    await asOwner().mutation(api.guests.add, {
      eventId,
      fullName: 'Existant',
      phone: '+33611111111',
      plusOnesAllowed: 0,
    });
    const res = await asOwner().mutation(api.guests.addMany, {
      eventId,
      guests: [
        { fullName: 'Doublon liste', phone: '0611111111', plusOnesAllowed: 0 },
        { fullName: 'Nouveau', phone: '+33622222222', plusOnesAllowed: 0 },
        { fullName: 'Doublon lot', phone: '+33622222222', plusOnesAllowed: 0 },
      ],
    });
    expect(res.created).toBe(1);
  });
});

describe('date limite de réponse', () => {
  async function setup(deadline: number | undefined, status: 'pending' | 'attending') {
    await t.run(async (ctx) => {
      await ctx.db.patch(eventId, { status: 'active', rsvpDeadline: deadline });
      await ctx.db.insert('guests', {
        eventId,
        fullName: 'Invité',
        plusOnesAllowed: 0,
        rsvpStatus: status,
        qrCodeToken: 'TOKDEADLINE',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });
  }

  it('refuse un invité sans réponse après la date limite', async () => {
    await setup(Date.now() - 1000, 'pending');
    await expect(
      t.mutation(api.rsvps.submit, { token: 'TOKDEADLINE', rsvpStatus: 'attending' }),
    ).rejects.toThrow('RSVP_DEADLINE_PASSED');
  });

  it('laisse corriger un invité qui a déjà répondu', async () => {
    await setup(Date.now() - 1000, 'attending');
    await expect(
      t.mutation(api.rsvps.submit, { token: 'TOKDEADLINE', rsvpStatus: 'declined' }),
    ).resolves.toBeDefined();
  });

  it('accepte avant la date limite', async () => {
    await setup(Date.now() + 86_400_000, 'pending');
    await expect(
      t.mutation(api.rsvps.submit, { token: 'TOKDEADLINE', rsvpStatus: 'attending' }),
    ).resolves.toBeDefined();
  });
});

describe('désinscription WhatsApp', () => {
  it('un STOP retire le numéro des envois mais garde l’invité joignable par email', async () => {
    const { WEBHOOK_SECRET } = await import('./utils/convex-harness');
    await asOwner().mutation(api.guests.add, {
      eventId,
      fullName: 'Chloé',
      phone: '06 12 34 56 78',
      email: 'chloe@exemple.com',
      plusOnesAllowed: 0,
    });
    await t.mutation(api.guests.applyWhatsappOptOut, {
      webhookSecret: WEBHOOK_SECRET,
      phone: '+33612345678',
    });
    const toInvite = await t.run(async (ctx) => {
      const g = await ctx.db
        .query('guests')
        .withIndex('by_event', (q) => q.eq('eventId', eventId))
        .first();
      return g?.optedOutAt;
    });
    expect(toInvite).toBeDefined();
  });
});
