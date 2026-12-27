// @vitest-environment edge-runtime
/**
 * Livre d'or de la page invité : activé par le couple, un message par invité,
 * visible des autres seulement après validation, modération réservée à ceux qui
 * ont les droits d'écriture sur l'événement.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { newHarness, seedEvent, seedUser, type Harness } from './utils/convex-harness';

let t: Harness;
let ownerId: Id<'users'>;
let otherId: Id<'users'>;
let eventId: Id<'events'>;
const A = 'TOKEN-A-0001';
const B = 'TOKEN-B-0001';

const asOwner = () => t.withIdentity({ subject: ownerId });
const asOther = () => t.withIdentity({ subject: otherId });

async function insertGuest(fullName: string, token: string) {
  return t.run(async (ctx) =>
    ctx.db.insert('guests', {
      eventId,
      fullName,
      plusOnesAllowed: 0,
      rsvpStatus: 'attending',
      qrCodeToken: token,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    } as never),
  );
}

const book = async (token: string) => (await t.query(api.guests.getByToken, { token }))?.guestbook;

async function enable() {
  await t.run(async (ctx) => {
    await ctx.db.patch(eventId, { invitationSections: { guestbook: { enabled: true } } });
  });
}

beforeEach(async () => {
  t = newHarness();
  ownerId = await seedUser(t, { email: 'o@test.dev' });
  otherId = await seedUser(t, { email: 'x@test.dev' });
  eventId = await seedEvent(t, ownerId, { slug: 'alice-et-bob' });
  await insertGuest('Aminata Diallo', A);
  await insertGuest('Binta Sow', B);
});

describe('livre d’or', () => {
  it('désactivé par défaut : rien d’exposé, dépôt refusé', async () => {
    expect(await book(A)).toBeNull();
    await expect(t.mutation(api.guestbook.submit, { token: A, message: 'Bravo' })).rejects.toThrow(
      'GUESTBOOK_DISABLED',
    );
  });

  it('le couple peut l’activer via les rubriques', async () => {
    await asOwner().mutation(api.events.setInvitationSections, {
      eventId,
      sections: { guestbook: { enabled: true } },
    });
    expect(await book(A)).toEqual({ approved: [], mine: null });
  });

  it('un message reste privé jusqu’à validation, puis devient visible avec le seul prénom', async () => {
    await enable();
    await t.mutation(api.guestbook.submit, { token: A, message: '  Tous nos vœux  ' });
    expect((await book(A))?.mine).toEqual({ message: 'Tous nos vœux', status: 'pending' });
    expect((await book(B))?.approved).toEqual([]);

    const [msg] = await asOwner().query(api.guestbook.listForEvent, { eventId });
    expect(msg?.status).toBe('pending');
    await asOwner().mutation(api.guestbook.moderate, {
      eventId,
      messageId: msg!._id,
      action: 'approve',
    });
    expect((await book(B))?.approved).toEqual([{ name: 'Aminata', message: 'Tous nos vœux' }]);
  });

  it('un seul message par invité : la modification repasse en attente', async () => {
    await enable();
    await t.mutation(api.guestbook.submit, { token: A, message: 'Premier' });
    const [msg] = await asOwner().query(api.guestbook.listForEvent, { eventId });
    await asOwner().mutation(api.guestbook.moderate, {
      eventId,
      messageId: msg!._id,
      action: 'approve',
    });
    await t.mutation(api.guestbook.submit, { token: A, message: 'Second' });
    const all = await asOwner().query(api.guestbook.listForEvent, { eventId });
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ message: 'Second', status: 'pending' });
    expect((await book(B))?.approved).toEqual([]);
  });

  it('message vide refusé, message trop long tronqué', async () => {
    await enable();
    await expect(t.mutation(api.guestbook.submit, { token: A, message: '   ' })).rejects.toThrow(
      'EMPTY_MESSAGE',
    );
    await t.mutation(api.guestbook.submit, { token: A, message: 'x'.repeat(900) });
    expect((await book(A))?.mine?.message).toHaveLength(400);
  });

  it('la suppression retire le message', async () => {
    await enable();
    await t.mutation(api.guestbook.submit, { token: A, message: 'À retirer' });
    const [msg] = await asOwner().query(api.guestbook.listForEvent, { eventId });
    await asOwner().mutation(api.guestbook.moderate, {
      eventId,
      messageId: msg!._id,
      action: 'delete',
    });
    expect((await book(A))?.mine).toBeNull();
  });

  it('un tiers ne peut ni lire ni modérer', async () => {
    await enable();
    await t.mutation(api.guestbook.submit, { token: A, message: 'Privé' });
    const [msg] = await asOwner().query(api.guestbook.listForEvent, { eventId });
    await expect(asOther().query(api.guestbook.listForEvent, { eventId })).rejects.toThrow();
    await expect(
      asOther().mutation(api.guestbook.moderate, {
        eventId,
        messageId: msg!._id,
        action: 'approve',
      }),
    ).rejects.toThrow();
  });

  it('jeton inconnu refusé', async () => {
    await enable();
    await expect(
      t.mutation(api.guestbook.submit, { token: 'nope', message: 'Hi' }),
    ).rejects.toThrow('INVITATION_NOT_FOUND');
  });
});

describe('date limite de réponse sur la page invité', () => {
  it('est exposée à l’invité quand le couple en a fixé une', async () => {
    const deadline = Date.now() + 7 * 86_400_000;
    await t.run(async (ctx) => {
      await ctx.db.patch(eventId, { rsvpDeadline: deadline });
    });
    const data = await t.query(api.guests.getByToken, { token: A });
    expect(data?.event.rsvpDeadline).toBe(deadline);
  });
});
