// @vitest-environment edge-runtime
/**
 * Galerie photos : identité par ctx.auth, Essentiel sans galerie partagée
 * (FON-011) et clés S3 émises par le serveur pour CE même event (SEC-008).
 * Aucun appel AWS : les actions planifiées ne sont jamais exécutées, on lit
 * seulement la table système `_scheduled_functions`.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { newHarness, seedEvent, seedUser, type Harness } from './utils/convex-harness';

let t: Harness;
let ownerId: Id<'users'>;
let otherId: Id<'users'>;
let eventId: Id<'events'>;
let victimEventId: Id<'events'>;

const UUID = '0b8e1f5e-3c7a-4a52-9d6e-1b2c3d4e5f60';
const base = { sizeBytes: 1000, contentType: 'image/jpeg' };

beforeEach(async () => {
  process.env.CLOUDFRONT_DOMAIN = 'cdn.test';
  t = newHarness();
  ownerId = await seedUser(t, { email: 'o@test.dev' });
  otherId = await seedUser(t, { email: 'x@test.dev' });
  const victimOwner = await seedUser(t, { email: 'v@test.dev' });
  eventId = await seedEvent(t, ownerId);
  victimEventId = await seedEvent(t, victimOwner);
  await t.run(async (ctx) => {
    await ctx.db.patch(eventId, { planTier: 'premium', galleryExpiresAt: Date.now() + 1e9 });
    await ctx.db.patch(victimEventId, { planTier: 'premium', galleryExpiresAt: Date.now() + 1e9 });
  });
});

const asOwner = () => t.withIdentity({ subject: ownerId });

async function scheduledNames(): Promise<string[]> {
  return t.run(async (ctx) =>
    (await ctx.db.system.query('_scheduled_functions').collect()).map((f) => f.name),
  );
}

describe('identité', () => {
  it('rejette un appel anonyme', async () => {
    await expect(
      t.mutation(api.photos.confirmOwnerUpload, {
        eventId,
        s3Key: `incoming/${eventId}/${UUID}.jpg`,
        ...base,
      }),
    ).rejects.toThrow('UNAUTHENTICATED');
    await expect(t.query(api.photos.listForOwner, { eventId })).rejects.toThrow('UNAUTHENTICATED');
  });

  it('un autre utilisateur ne peut ni lister ni confirmer ni supprimer', async () => {
    const photo = await asOwner().mutation(api.photos.confirmOwnerUpload, {
      eventId,
      s3Key: `incoming/${eventId}/${UUID}.jpg`,
      ...base,
    });
    const asOther = t.withIdentity({ subject: otherId });
    await expect(asOther.query(api.photos.listForOwner, { eventId })).rejects.toThrow('FORBIDDEN');
    await expect(asOther.mutation(api.photos.remove, { photoId: photo.id })).rejects.toThrow(
      'FORBIDDEN',
    );
  });
});

describe('SEC-008 : clés S3', () => {
  it('accepte la clé émise pour cet event', async () => {
    const res = await asOwner().mutation(api.photos.confirmOwnerUpload, {
      eventId,
      s3Key: `incoming/${eventId}/${UUID}.jpg`,
      ...base,
    });
    expect(res.id).toBeTruthy();
  });

  it('refuse la clé d’un autre event, même bien formée', async () => {
    await expect(
      asOwner().mutation(api.photos.confirmOwnerUpload, {
        eventId,
        s3Key: `incoming/${victimEventId}/${UUID}.jpg`,
        ...base,
      }),
    ).rejects.toThrow('INVALID_S3_KEY');
  });

  it.each([
    `processed/${'EVENT'}/abc/medium.webp`,
    `incoming/${'EVENT'}/../${'EVENT'}/x.jpg`,
    `incoming/${'EVENT'}/${UUID}.exe`,
    `invitation/${'EVENT'}/${UUID}.jpg`,
    `incoming/${'EVENT'}/a/b.jpg`,
    '',
  ])('refuse la clé forgée %s', async (tpl) => {
    await expect(
      asOwner().mutation(api.photos.confirmOwnerUpload, {
        eventId,
        s3Key: tpl.replaceAll('EVENT', eventId),
        ...base,
      }),
    ).rejects.toThrow('INVALID_S3_KEY');
  });

  it('refuse d’enregistrer deux fois la même clé', async () => {
    const s3Key = `incoming/${eventId}/${UUID}.jpg`;
    await asOwner().mutation(api.photos.confirmOwnerUpload, { eventId, s3Key, ...base });
    await expect(
      asOwner().mutation(api.photos.confirmOwnerUpload, { eventId, s3Key, ...base }),
    ).rejects.toThrow('INVALID_S3_KEY');
  });

  it('invité : la clé doit appartenir à l’event de son invitation', async () => {
    const token = await t.run(async (ctx) => {
      const guestId = await ctx.db.insert('guests', {
        eventId,
        fullName: 'Invité',
        plusOnesAllowed: 0,
        rsvpStatus: 'pending',
        qrCodeToken: 'TOKENGUEST1',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      return (await ctx.db.get(guestId))!.qrCodeToken;
    });
    await expect(
      t.mutation(api.photos.confirmGuestUpload, {
        token,
        s3Key: `incoming/${victimEventId}/${UUID}.jpg`,
        ...base,
      }),
    ).rejects.toThrow('INVALID_S3_KEY');
    await t.mutation(api.photos.confirmGuestUpload, {
      token,
      s3Key: `incoming/${eventId}/${UUID}.jpg`,
      ...base,
    });
  });

  it('photos.remove ne planifie jamais la suppression d’un objet hors de cet event', async () => {
    // Ligne héritée d'avant le correctif : s3Key pointant vers un autre event.
    const photoId = await t.run(async (ctx) =>
      ctx.db.insert('photos', {
        eventId,
        s3Key: `incoming/${victimEventId}/${UUID}.jpg`,
        status: 'approved',
        sizeBytes: 1,
        contentType: 'image/jpeg',
        createdAt: Date.now(),
      }),
    );
    await asOwner().mutation(api.photos.remove, { photoId });
    expect(await scheduledNames()).not.toContain('photosActions:deleteS3Object');
  });

  it('photos.remove supprime bien l’objet S3 de cet event', async () => {
    const res = await asOwner().mutation(api.photos.confirmOwnerUpload, {
      eventId,
      s3Key: `incoming/${eventId}/${UUID}.jpg`,
      ...base,
    });
    await asOwner().mutation(api.photos.remove, { photoId: res.id });
    expect(await scheduledNames()).toContain('photosActions:deleteS3Object');
  });
});

describe('FON-011 : Essentiel sans galerie partagée', () => {
  beforeEach(async () => {
    await t.run(async (ctx) => ctx.db.patch(eventId, { planTier: 'essential' }));
  });

  it('refuse le dépôt du couple', async () => {
    await expect(
      asOwner().mutation(api.photos.confirmOwnerUpload, {
        eventId,
        s3Key: `incoming/${eventId}/${UUID}.jpg`,
        ...base,
      }),
    ).rejects.toThrow('GALLERY_NOT_IN_PLAN');
  });

  it('refuse le dépôt d’un invité et le listing invité', async () => {
    await t.run(async (ctx) => {
      await ctx.db.insert('guests', {
        eventId,
        fullName: 'Invité',
        plusOnesAllowed: 0,
        rsvpStatus: 'pending',
        qrCodeToken: 'TOKENGUEST2',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });
    await expect(
      t.mutation(api.photos.confirmGuestUpload, {
        token: 'TOKENGUEST2',
        s3Key: `incoming/${eventId}/${UUID}.jpg`,
        ...base,
      }),
    ).rejects.toThrow('GALLERY_NOT_IN_PLAN');
    await expect(
      t.query(api.photos.listApprovedForGuest, { token: 'TOKENGUEST2' }),
    ).rejects.toThrow('GALLERY_NOT_IN_PLAN');
  });

  it('refuse le listing du couple', async () => {
    await expect(asOwner().query(api.photos.listForOwner, { eventId })).rejects.toThrow(
      'GALLERY_NOT_IN_PLAN',
    );
  });

  it('Premium : le listing du couple fonctionne', async () => {
    await t.run(async (ctx) => ctx.db.patch(eventId, { planTier: 'premium' }));
    expect(await asOwner().query(api.photos.listForOwner, { eventId })).toEqual([]);
  });
});
