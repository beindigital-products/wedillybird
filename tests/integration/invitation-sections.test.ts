// @vitest-environment edge-runtime
/**
 * Rubriques de la page d'invitation (galerie, histoire, tenue, hébergements,
 * cadeaux, FAQ, contacts) : propriété stricte, sanitize serveur, clés S3
 * cloisonnées par event, et exposition aux invités via `guests.getByToken`.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { newHarness, seedEvent, seedUser, type Harness } from './utils/convex-harness';

let t: Harness;
let ownerId: Id<'users'>;
let otherId: Id<'users'>;
let eventId: Id<'events'>;

beforeEach(async () => {
  t = newHarness();
  ownerId = await seedUser(t, { email: 'o@test.dev' });
  otherId = await seedUser(t, { email: 'x@test.dev' });
  eventId = await seedEvent(t, ownerId, { slug: 'alice-et-bob' });
});

const asOwner = () => t.withIdentity({ subject: ownerId });
const asOther = () => t.withIdentity({ subject: otherId });
const stored = async () => t.run(async (ctx) => ctx.db.get(eventId));

describe('coupleSpace.setInvitationSections', () => {
  it('refuse un tiers et un anonyme', async () => {
    await expect(
      asOther().mutation(api.events.setInvitationSections, { eventId, sections: {} }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(
      t.mutation(api.events.setInvitationSections, { eventId, sections: {} }),
    ).rejects.toThrow('UNAUTHENTICATED');
  });

  it('nettoie la saisie : liens http(s) seuls, couleurs hex, téléphones valides, vides retirés', async () => {
    await asOwner().mutation(api.events.setInvitationSections, {
      eventId,
      sections: {
        order: ['faq', 'story', 'bogus', 'faq'],
        hidden: ['gifts', 'nope'],
        story: { title: '  Notre histoire  ', text: '  Rencontrés à Lyon.  ' },
        attire: { text: '', colors: ['#c9a96e', 'red', '#12345'] },
        lodging: [
          { name: 'Hôtel du Parc', url: 'javascript:alert(1)' },
          { name: '   ', note: 'vide' },
          { name: 'Gîte', url: 'https://example.com/gite' },
        ],
        gifts: { message: '', url: 'ftp://x', holder: 'A & B', account: ' FR76 3000 ' },
        faq: [
          { q: 'Parking ?', a: 'Oui, gratuit.' },
          { q: 'Sans réponse', a: '' },
        ],
        contacts: [
          { name: 'Marie', phone: '+33 6 12 34 56 78' },
          { name: 'Piège', phone: '<script>' },
        ],
      },
    });
    const ev = await stored();
    const s = ev?.invitationSections;
    expect(s?.order).toEqual(['faq', 'story']);
    expect(s?.hidden).toEqual(['gifts']);
    expect(s?.story).toEqual({ title: 'Notre histoire', text: 'Rencontrés à Lyon.' });
    expect(s?.attire?.colors).toEqual(['#c9a96e']);
    expect(s?.lodging).toHaveLength(2);
    expect(s?.lodging?.[0]?.url).toBeUndefined();
    expect(s?.lodging?.[1]?.url).toBe('https://example.com/gite');
    expect(s?.gifts).toMatchObject({ holder: 'A & B', account: 'FR76 3000' });
    expect(s?.gifts?.url).toBeUndefined();
    expect(s?.faq).toEqual([{ q: 'Parking ?', a: 'Oui, gratuit.' }]);
    expect(s?.contacts).toEqual([{ name: 'Marie', role: undefined, phone: '+33 6 12 34 56 78' }]);
  });

  it('un objet vide efface les rubriques', async () => {
    await asOwner().mutation(api.events.setInvitationSections, {
      eventId,
      sections: { story: { text: 'x' } },
    });
    expect((await stored())?.invitationSections).toBeDefined();
    await asOwner().mutation(api.events.setInvitationSections, { eventId, sections: {} });
    expect((await stored())?.invitationSections).toBeUndefined();
  });
});

describe('coupleSpace.setInvitationGallery', () => {
  it('refuse un tiers', async () => {
    await expect(
      asOther().mutation(api.events.setInvitationGallery, { eventId, photos: [] }),
    ).rejects.toThrow('FORBIDDEN');
  });

  it('refuse une clé hors du préfixe de l’event ou avec `..`', async () => {
    await expect(
      asOwner().mutation(api.events.setInvitationGallery, {
        eventId,
        photos: [{ s3Key: 'invitation/autre-event/a.webp' }],
      }),
    ).rejects.toThrow('INVALID_PHOTO_KEY');
    await expect(
      asOwner().mutation(api.events.setInvitationGallery, {
        eventId,
        photos: [{ s3Key: `invitation/${eventId}/../x.webp` }],
      }),
    ).rejects.toThrow('INVALID_PHOTO_KEY');
  });

  it('dédoublonne, borne à 12 et conserve l’ordre', async () => {
    await t.run(async (ctx) => ctx.db.patch(eventId, { planTier: 'signature' }));
    const photos = Array.from({ length: 15 }, (_, i) => ({
      s3Key: `invitation/${eventId}/${i}.webp`,
    }));
    await asOwner().mutation(api.events.setInvitationGallery, {
      eventId,
      photos: [photos[0]!, ...photos],
    });
    const g = (await stored())?.invitationGallery ?? [];
    expect(g).toHaveLength(12);
    expect(g.map((p) => p.s3Key)).toEqual(photos.slice(0, 12).map((p) => p.s3Key));
  });

  it('limite à 6 photos en Essentiel (ou avant paiement), 12 dès Signature', async () => {
    const photos = Array.from({ length: 12 }, (_, i) => ({
      s3Key: `invitation/${eventId}/${i}.webp`,
    }));
    await t.run(async (ctx) => ctx.db.patch(eventId, { planTier: 'essential' }));
    await asOwner().mutation(api.events.setInvitationGallery, { eventId, photos });
    expect((await stored())?.invitationGallery).toHaveLength(6);

    await t.run(async (ctx) => ctx.db.patch(eventId, { planTier: 'signature' }));
    await asOwner().mutation(api.events.setInvitationGallery, { eventId, photos });
    expect((await stored())?.invitationGallery).toHaveLength(12);
  });
});
