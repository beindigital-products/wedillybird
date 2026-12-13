// @vitest-environment edge-runtime
/**
 * Offre pro v3 exécutée pour de vrai (convex-test) : crédits en lots qui
 * expirent, publication payée une seule fois, accès gardé après le dernier
 * crédit, usage raisonnable du Studio, remboursements, dépassement invités et
 * marque blanche qui expire seule.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, internal } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import {
  newHarness,
  seedEvent,
  seedUser,
  WEBHOOK_SECRET,
  type Harness,
} from './utils/convex-harness';

const DAY = 24 * 60 * 60 * 1000;
const MONTH = 30 * DAY;

let t: Harness;
let owner: Id<'users'>;
let stranger: Id<'users'>;
let orgId: Id<'organizations'>;

const asOwner = () => t.withIdentity({ subject: owner });

beforeEach(async () => {
  t = newHarness();
  owner = await seedUser(t, { email: 'planner@test.dev', fullName: 'Planner' });
  stranger = await seedUser(t, { email: 'other@test.dev', fullName: 'Other' });
  orgId = await t.run(async (ctx) => {
    const now = Date.now();
    const id = await ctx.db.insert('organizations', {
      name: 'Agence',
      slug: 'agence-offre',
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

async function proDraft(opts: { eventDate?: number } = {}) {
  const id = await seedEvent(t, owner, opts);
  await t.run(async (ctx) => ctx.db.patch(id, { organizationId: orgId, status: 'draft' }));
  return id;
}

function buy(pack: 'single' | 'pack5' | 'pack12', session: string) {
  return t.mutation(api.paygPurchases.markPurchase, {
    webhookSecret: WEBHOOK_SECRET,
    organizationId: orgId,
    requesterId: owner,
    pack,
    stripeSessionId: session,
    amountMinor: 9480,
    currency: 'EUR',
  });
}

const org = () => t.run(async (ctx) => ctx.db.get(orgId));
const publish = (eventId: Id<'events'>) => asOwner().mutation(api.events.publish, { eventId });
const unpublish = (eventId: Id<'events'>) => asOwner().mutation(api.events.unpublish, { eventId });

describe('crédits mariage', () => {
  it('un achat pose un lot de 24 mois ; une publication consomme 1 crédit', async () => {
    await buy('pack5', 'cs_p5');
    expect((await org())?.paygCredits).toBe(5);
    const lot = await t.run(async (ctx) =>
      ctx.db
        .query('paygPurchases')
        .withIndex('by_session', (q) => q.eq('stripeSessionId', 'cs_p5'))
        .first(),
    );
    expect(lot?.creditsRemaining).toBe(5);
    expect(lot!.expiresAt! - lot!.createdAt).toBe(24 * MONTH);

    const ev = await proDraft();
    await publish(ev);
    expect((await org())?.paygCredits).toBe(4);
    const after = await t.run(async (ctx) => ctx.db.get(lot!._id));
    expect(after?.creditsRemaining).toBe(4);
  });

  it('le webhook rejoué ne crédite pas deux fois', async () => {
    await buy('single', 'cs_dup');
    await buy('single', 'cs_dup');
    expect((await org())?.paygCredits).toBe(1);
  });

  it('dépublier puis republier ne consomme pas un second crédit', async () => {
    await buy('pack5', 'cs_re');
    const ev = await proDraft();
    await publish(ev);
    await unpublish(ev);
    await publish(ev);
    expect((await org())?.paygCredits).toBe(4);
  });

  it('sans crédit : publication refusée', async () => {
    const ev = await proDraft();
    await expect(publish(ev)).rejects.toThrow('PAYG_CREDIT_REQUIRED');
  });

  it('le dernier crédit dépensé garde le back-office ouvert 12 mois après le mariage', async () => {
    await buy('single', 'cs_last');
    const date = Date.now() + 100 * DAY;
    const ev = await proDraft({ eventDate: date });
    await publish(ev);
    const o = await org();
    expect(o?.paygCredits).toBe(0);
    expect(o?.creditAccessUntil).toBe(date + 12 * MONTH);
    // Le serveur laisse toujours le planner travailler (ex. créer un prestataire).
    await expect(
      asOwner().mutation(api.vendors.create, {
        organizationId: orgId,
        name: 'Fleuriste',
        category: 'florist',
      } as never),
    ).resolves.toBeDefined();
  });

  it('les lots échus sont fermés par la tâche horaire et ne publient plus rien', async () => {
    await buy('pack5', 'cs_old');
    await t.run(async (ctx) => {
      const lot = await ctx.db
        .query('paygPurchases')
        .withIndex('by_session', (q) => q.eq('stripeSessionId', 'cs_old'))
        .first();
      await ctx.db.patch(lot!._id, { expiresAt: Date.now() - 1 });
    });
    const res = await t.mutation(internal.paygPurchases.expireCreditLots, {});
    expect(res).toEqual({ lots: 1, credits: 5 });
    expect((await org())?.paygCredits).toBe(0);
    const ev = await proDraft();
    await expect(publish(ev)).rejects.toThrow('PAYG_CREDIT_REQUIRED');
  });

  it('un lot échu non encore balayé ne peut pas être dépensé', async () => {
    await buy('single', 'cs_stale');
    await t.run(async (ctx) => {
      const lot = await ctx.db
        .query('paygPurchases')
        .withIndex('by_session', (q) => q.eq('stripeSessionId', 'cs_stale'))
        .first();
      await ctx.db.patch(lot!._id, { expiresAt: Date.now() - 1 });
    });
    const ev = await proDraft();
    await expect(publish(ev)).rejects.toThrow('PAYG_CREDIT_REQUIRED');
  });

  it('consomme d’abord le lot qui expire le plus tôt', async () => {
    await buy('pack5', 'cs_a');
    await buy('single', 'cs_b');
    await t.run(async (ctx) => {
      const b = await ctx.db
        .query('paygPurchases')
        .withIndex('by_session', (q) => q.eq('stripeSessionId', 'cs_b'))
        .first();
      await ctx.db.patch(b!._id, { expiresAt: Date.now() + DAY });
    });
    await publish(await proDraft());
    const b = await t.run(async (ctx) =>
      ctx.db
        .query('paygPurchases')
        .withIndex('by_session', (q) => q.eq('stripeSessionId', 'cs_b'))
        .first(),
    );
    expect(b?.creditsRemaining).toBe(0);
    expect(b?.lotOpen).toBe(false);
  });
});

describe('remboursements', () => {
  const revoke = (session: string, refunded: number, charged: number) =>
    t.mutation(api.paygPurchases.revokeBySession, {
      webhookSecret: WEBHOOK_SECRET,
      stripeSessionId: session,
      refundedAmountMinor: refunded,
      chargedAmountMinor: charged,
    });

  it('remboursement total : crédits inutilisés et marque blanche du pack 12 retirés, idempotent', async () => {
    await buy('pack12', 'cs_r12');
    const before = await org();
    expect(before?.whiteLabelUntil).toBeGreaterThan(Date.now());
    await publish(await proDraft());
    await revoke('cs_r12', 100, 100);
    await revoke('cs_r12', 100, 100);
    const o = await org();
    expect(o?.paygCredits).toBe(0);
    expect(o?.whiteLabelUntil).toBe(before!.whiteLabelUntil! - 24 * MONTH);
  });

  it('remboursement partiel : retire au prorata, puis le complément', async () => {
    await buy('pack5', 'cs_part');
    await revoke('cs_part', 20, 100); // 1 crédit sur 5
    expect((await org())?.paygCredits).toBe(4);
    await revoke('cs_part', 20, 100); // rejoué : rien de plus
    expect((await org())?.paygCredits).toBe(4);
    await revoke('cs_part', 100, 100);
    expect((await org())?.paygCredits).toBe(0);
  });

  it('secret webhook exigé ; session inconnue ignorée', async () => {
    await expect(
      t.mutation(api.paygPurchases.revokeBySession, {
        webhookSecret: 'faux',
        stripeSessionId: 'x',
        refundedAmountMinor: 1,
        chargedAmountMinor: 1,
      }),
    ).rejects.toThrow();
    expect(await revoke('cs_none', 1, 1)).toEqual({ ok: true, found: false });
  });
});

describe('Studio', () => {
  async function studio(status: 'active' | 'canceled' = 'active') {
    await t.run(async (ctx) =>
      ctx.db.patch(orgId, {
        subscriptionTier: 'agency',
        subscriptionStatus: status,
        subscriptionPeriodEnd: Date.now() + 200 * DAY,
      }),
    );
  }

  it('couvre 30 mariages par an, puis consomme un crédit, puis refuse', async () => {
    await studio();
    await t.run(async (ctx) => {
      for (let i = 0; i < 30; i++) {
        const id = await ctx.db.insert('events', {
          ownerId: owner,
          organizationId: orgId,
          slug: `s-${i}`,
          title: 't',
          coupleNames: { partnerA: 'A', partnerB: 'B' },
          eventDate: Date.now() + 30 * DAY,
          timezone: 'Europe/Paris',
          status: 'archived',
          maxGuests: 200,
          proCoverage: { kind: 'subscription', at: Date.now() - DAY },
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
        void id;
      }
    });
    const ev = await proDraft();
    await expect(publish(ev)).rejects.toThrow('STUDIO_FAIR_USE_REACHED');
    await buy('single', 'cs_after30');
    await publish(ev);
    expect((await org())?.paygCredits).toBe(0);
    const doc = await t.run(async (ctx) => ctx.db.get(ev));
    expect(doc?.proCoverage?.kind).toBe('credit');
  });

  it('Studio résilié : plus de marque blanche ni de statistiques', async () => {
    await studio('canceled');
    await expect(
      asOwner().mutation(api.organizations.updateWhiteLabel, {
        organizationId: orgId,
        whiteLabelFull: true,
      }),
    ).rejects.toThrow('FEATURE_NOT_IN_PLAN');
  });

  it('Studio actif : marque blanche autorisée et appliquée aux pages publiques', async () => {
    await studio();
    await asOwner().mutation(api.organizations.updateWhiteLabel, {
      organizationId: orgId,
      whiteLabelFull: true,
    });
    const pub = await t.query(api.organizations.findBySlug, { slug: 'agence-offre' });
    expect(pub?.hideBranding).toBe(true);
    // Résiliation : la mention revient sans qu'aucune tâche ne repasse.
    await studio('canceled');
    const after = await t.query(api.organizations.findBySlug, { slug: 'agence-offre' });
    expect(after?.hideBranding).toBe(false);
  });
});

describe('pack 12 : marque blanche limitée dans le temps', () => {
  it('ouverte pendant 24 mois, refermée ensuite', async () => {
    await buy('pack12', 'cs_wl');
    await asOwner().mutation(api.organizations.updateWhiteLabel, {
      organizationId: orgId,
      whiteLabelFull: true,
    });
    expect(
      (await t.query(api.organizations.findBySlug, { slug: 'agence-offre' }))?.hideBranding,
    ).toBe(true);
    await t.run(async (ctx) => ctx.db.patch(orgId, { whiteLabelUntil: Date.now() - 1 }));
    expect(
      (await t.query(api.organizations.findBySlug, { slug: 'agence-offre' }))?.hideBranding,
    ).toBe(false);
  });

  it('le pack 5 ne donne pas la marque blanche', async () => {
    await buy('pack5', 'cs_nowl');
    await expect(
      asOwner().mutation(api.organizations.updateWhiteLabel, {
        organizationId: orgId,
        whiteLabelFull: true,
      }),
    ).rejects.toThrow('FEATURE_NOT_IN_PLAN');
  });
});

describe('dépassement invités', () => {
  const mark = (over: Record<string, unknown> = {}) =>
    t.mutation(api.proGuestPurchases.markPurchase, {
      webhookSecret: WEBHOOK_SECRET,
      organizationId: orgId,
      requesterId: owner,
      eventId: evId,
      blocks: 2,
      stripeSessionId: 'cs_g',
      amountMinor: 2400,
      currency: 'EUR',
      ...over,
    } as never);
  let evId: Id<'events'>;

  beforeEach(async () => {
    evId = await proDraft();
  });

  it('ajoute 100 places au plafond de 200, une seule fois par session', async () => {
    await mark();
    await mark();
    const ev = await asOwner().query(api.events.getById, { eventId: evId });
    expect(ev?.maxGuests).toBe(300);
  });

  it('refuse un mariage d’une autre organisation', async () => {
    const otherEvent = await seedEvent(t, stranger);
    await expect(mark({ eventId: otherEvent, stripeSessionId: 'cs_x' })).rejects.toThrow(
      'ORGANIZATION_MISMATCH',
    );
  });

  it('refuse un nombre de blocs hors bornes et un faux secret', async () => {
    await expect(mark({ blocks: 0, stripeSessionId: 'cs_0' })).rejects.toThrow('INVALID_BLOCKS');
    await expect(mark({ blocks: 21, stripeSessionId: 'cs_21' })).rejects.toThrow('INVALID_BLOCKS');
    await expect(mark({ webhookSecret: 'nope', stripeSessionId: 'cs_s' })).rejects.toThrow();
  });

  it('le contexte de checkout est réservé aux gérants de l’agence', async () => {
    await expect(
      t.withIdentity({ subject: stranger }).query(api.proGuestPurchases.checkoutContext, {
        eventId: evId,
      }),
    ).rejects.toThrow('FORBIDDEN');
    const ctx = await asOwner().query(api.proGuestPurchases.checkoutContext, { eventId: evId });
    expect(ctx.organizationId).toBe(orgId);
    expect(ctx.guestCap).toBe(200);
  });
});
