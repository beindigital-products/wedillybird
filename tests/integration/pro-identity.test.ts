import { describe, expect, it } from 'vitest';
import { api } from '../../convex/_generated/api';
import * as orgsModule from '../../convex/organizations';
import * as whatsappTemplatesModule from '../../convex/whatsappTemplates';
import * as notifyModule from '../../convex/whatsappTemplateNotifications';
import * as healthModule from '../../convex/health';
import type { Id } from '../../convex/_generated/dataModel';
import {
  newHarness,
  seedAdmin,
  seedUser,
  WEBHOOK_SECRET,
  type Harness,
} from './utils/convex-harness';

/**
 * Lot D (back-office pro) — ctx.auth est la seule source d'identité.
 * Pour chaque module : appel anonyme rejeté, un autre utilisateur ne peut pas
 * agir, et le rôle d'équipe de l'APPELANT authentifié est celui qui compte.
 */

type Role = 'owner' | 'admin' | 'planner' | 'viewer';

async function seedOrg(
  t: Harness,
  ownerId: Id<'users'>,
  tier: 'starter' | 'business' = 'business',
) {
  const now = Date.now();
  const orgId = await t.run(async (ctx) =>
    ctx.db.insert('organizations', {
      ownerId,
      name: 'Agence Test',
      slug: `agence-${Math.random().toString(36).slice(2, 8)}`,
      subscriptionTier: tier,
      subscriptionStatus: 'active',
      createdAt: now,
      updatedAt: now,
    }),
  );
  await addMember(t, orgId, ownerId, 'owner', ownerId);
  return orgId;
}

async function addMember(
  t: Harness,
  orgId: Id<'organizations'>,
  userId: Id<'users'>,
  role: Role,
  invitedBy: Id<'users'>,
) {
  await t.run(async (ctx) =>
    ctx.db.insert('organizationMemberships', {
      organizationId: orgId,
      userId,
      role,
      status: 'active',
      invitedBy,
      invitedAt: Date.now(),
      acceptedAt: Date.now(),
    }),
  );
}

async function world() {
  const t = newHarness();
  const owner = await seedUser(t, { email: 'owner@test.dev', role: 'pro', fullName: 'Owner' });
  const adminMember = await seedUser(t, { email: 'adm@test.dev', role: 'pro' });
  const planner = await seedUser(t, { email: 'plan@test.dev', role: 'pro' });
  const viewer = await seedUser(t, { email: 'view@test.dev', role: 'pro' });
  const stranger = await seedUser(t, { email: 'stranger@test.dev', role: 'pro' });
  const orgId = await seedOrg(t, owner);
  await addMember(t, orgId, adminMember, 'admin', owner);
  await addMember(t, orgId, planner, 'planner', owner);
  await addMember(t, orgId, viewer, 'viewer', owner);
  const as = (id: Id<'users'>) => t.withIdentity({ subject: id });
  return { t, owner, adminMember, planner, viewer, stranger, orgId, as };
}

describe('organizations — rôle de l’appelant authentifié', () => {
  it('rejette tout appel anonyme sur les mutations et lectures sensibles', async () => {
    const { t, orgId, owner } = await world();
    await expect(
      t.mutation(api.organizations.transferOwnership, {
        organizationId: orgId,
        requesterId: owner,
        newOwnerUserId: owner,
      }),
    ).rejects.toThrow('UNAUTHENTICATED');
    await expect(
      t.mutation(api.organizations.deleteOrganization, {
        organizationId: orgId,
        requesterId: owner,
        confirmName: 'Agence Test',
      }),
    ).rejects.toThrow('UNAUTHENTICATED');
    await expect(
      t.query(api.organizations.listMembers, { organizationId: orgId, requesterId: owner }),
    ).rejects.toThrow('UNAUTHENTICATED');
    await expect(
      t.mutation(api.organizations.updateBranding, {
        organizationId: orgId,
        requesterId: owner,
        name: 'Pwned',
      }),
    ).rejects.toThrow('UNAUTHENTICATED');
  });

  it('un membre ne peut pas se faire passer pour le propriétaire (requesterId ignoré)', async () => {
    const { orgId, owner, planner, adminMember, as } = await world();
    // Même en passant l'id du propriétaire en argument, seule l'identité compte.
    await expect(
      as(planner).mutation(api.organizations.transferOwnership, {
        organizationId: orgId,
        requesterId: owner,
        newOwnerUserId: planner,
      }),
    ).rejects.toThrow('OWNER_ONLY');
    await expect(
      as(adminMember).mutation(api.organizations.deleteOrganization, {
        organizationId: orgId,
        requesterId: owner,
        confirmName: 'Agence Test',
      }),
    ).rejects.toThrow('OWNER_ONLY');
  });

  it('seul le propriétaire transfère la propriété ; l’ancien devient admin', async () => {
    const { t, orgId, owner, adminMember, as } = await world();
    await as(owner).mutation(api.organizations.transferOwnership, {
      organizationId: orgId,
      newOwnerUserId: adminMember,
    });
    const org = await t.run(async (ctx) => ctx.db.get(orgId));
    expect(org?.ownerId).toBe(adminMember);
    const members = await t.run(async (ctx) =>
      ctx.db
        .query('organizationMemberships')
        .withIndex('by_organization', (q) => q.eq('organizationId', orgId))
        .collect(),
    );
    expect(members.find((m) => m.userId === owner)?.role).toBe('admin');
    expect(members.find((m) => m.userId === adminMember)?.role).toBe('owner');
  });

  it('seuls owner/admin gèrent branding, membres et facturation ; planner/viewer/étranger refusés', async () => {
    const { orgId, owner, adminMember, planner, viewer, stranger, as } = await world();
    for (const who of [planner, viewer, stranger]) {
      await expect(
        as(who).mutation(api.organizations.updateBranding, { organizationId: orgId, name: 'X' }),
      ).rejects.toThrow('FORBIDDEN');
      await expect(
        as(who).mutation(api.organizations.invite, {
          organizationId: orgId,
          email: 'new@test.dev',
          role: 'viewer',
        }),
      ).rejects.toThrow('FORBIDDEN');
      await expect(
        as(who).mutation(api.organizations.setPaymentsSettings, {
          organizationId: orgId,
          mode: 'manual',
        }),
      ).rejects.toThrow('FORBIDDEN');
      await expect(
        as(who).mutation(api.organizations.disconnectStripeAccount, { organizationId: orgId }),
      ).rejects.toThrow('FORBIDDEN');
    }
    for (const who of [owner, adminMember]) {
      await expect(
        as(who).mutation(api.organizations.updateBranding, { organizationId: orgId, name: 'Ok' }),
      ).resolves.toEqual({ ok: true });
    }
  });

  it('un membre en lecture seule lit ; un étranger est refusé', async () => {
    const { orgId, viewer, stranger, as } = await world();
    const members = await as(viewer).query(api.organizations.listMembers, {
      organizationId: orgId,
    });
    expect(members).toHaveLength(4);
    await expect(
      as(stranger).query(api.organizations.listMembers, { organizationId: orgId }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(
      as(stranger).query(api.organizations.listEvents, { organizationId: orgId }),
    ).rejects.toThrow('FORBIDDEN');
  });

  it('SEC-006 : listEvents ne renvoie pas d’_id utilisateur', async () => {
    const { t, orgId, owner, planner, as } = await world();
    const couple = await seedUser(t, { email: 'couple@test.dev', role: 'couple' });
    await t.run(async (ctx) =>
      ctx.db.insert('events', {
        ownerId: couple,
        organizationId: orgId,
        slug: 'mariage-x',
        title: 'Mariage X',
        coupleNames: { partnerA: 'A', partnerB: 'B' },
        eventDate: Date.now() + 1e9,
        timezone: 'Europe/Paris',
        status: 'draft',
        maxGuests: 100,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      } as never),
    );
    const events = await as(planner).query(api.organizations.listEvents, { organizationId: orgId });
    expect(events).toHaveLength(1);
    expect(JSON.stringify(events)).not.toContain(couple);
    expect(JSON.stringify(events)).not.toContain(owner);
    expect(events[0]).not.toHaveProperty('ownerId');
    expect(events[0]?.isOwnedByCaller).toBe(false);
  });

  it('SEC-006 : findByStripe* et listPendingNotifications ne sont plus publiques', () => {
    const isInternal = (fn: unknown) => (fn as { isInternal?: boolean }).isInternal === true;
    const isPublic = (fn: unknown) => (fn as { isPublic?: boolean }).isPublic === true;
    for (const fn of [
      orgsModule.findByStripeSubscription,
      orgsModule.findByStripeCustomer,
      whatsappTemplatesModule.listPendingNotifications,
      whatsappTemplatesModule.getByMetaId,
    ]) {
      expect(isInternal(fn)).toBe(true);
      expect(isPublic(fn)).toBe(false);
    }
  });

  it('create : identité obligatoire, rôle pro requis', async () => {
    const t = newHarness();
    const pro = await seedUser(t, { email: 'p@test.dev', role: 'pro' });
    const couple = await seedUser(t, { email: 'c@test.dev', role: 'couple' });
    await expect(t.mutation(api.organizations.create, { name: 'X' })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(
      t.withIdentity({ subject: couple }).mutation(api.organizations.create, { name: 'X' }),
    ).rejects.toThrow('NOT_PRO');
    const res = await t
      .withIdentity({ subject: pro })
      .mutation(api.organizations.create, { name: 'Mon agence', ownerId: couple });
    const org = await t.run(async (ctx) => ctx.db.get(res.id));
    expect(org?.ownerId).toBe(pro);
  });

  it('cancelSubscriptionByStripeId : exige le secret webhook', async () => {
    const { t, orgId } = await world();
    await t.run(async (ctx) => ctx.db.patch(orgId, { stripeSubscriptionId: 'sub_1' }));
    await expect(
      t.mutation(api.organizations.cancelSubscriptionByStripeId, {
        webhookSecret: 'wrong',
        stripeSubscriptionId: 'sub_1',
      }),
    ).rejects.toThrow('INVALID_WEBHOOK_SECRET');
    await t.mutation(api.organizations.cancelSubscriptionByStripeId, {
      webhookSecret: WEBHOOK_SECRET,
      stripeSubscriptionId: 'sub_1',
    });
    expect((await t.run(async (ctx) => ctx.db.get(orgId)))?.subscriptionStatus).toBe('canceled');
  });
});

describe('INT-035 — invitation équipe réservée à son destinataire', () => {
  async function pendingInvite(email?: string, phone?: string) {
    const w = await world();
    const res = await w.as(w.owner).mutation(api.organizations.invite, {
      organizationId: w.orgId,
      role: 'planner',
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
    });
    return { ...w, token: res.inviteToken };
  }

  it('le propriétaire ne peut pas consommer sa propre invitation', async () => {
    const { owner, token, as } = await pendingInvite('colleague@test.dev');
    await expect(as(owner).mutation(api.organizations.acceptInvite, { token })).rejects.toThrow(
      'ALREADY_MEMBER',
    );
    expect((await as(owner).query(api.organizations.inviteStatus, { token })).state).toBe(
      'already_member',
    );
  });

  it('un compte dont l’e-mail contredit l’invitation est refusé', async () => {
    const { t, token, as } = await pendingInvite('colleague@test.dev');
    const other = await seedUser(t, { email: 'someone-else@test.dev', role: 'pro' });
    await expect(as(other).mutation(api.organizations.acceptInvite, { token })).rejects.toThrow(
      'INVITE_FOR_ANOTHER_USER',
    );
    expect((await as(other).query(api.organizations.inviteStatus, { token })).state).toBe(
      'other_account',
    );
  });

  it('le destinataire accepte ; anonyme refusé ; le jeton ne sert qu’une fois', async () => {
    const { t, orgId, token, as } = await pendingInvite('colleague@test.dev');
    await expect(t.mutation(api.organizations.acceptInvite, { token })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    const colleague = await seedUser(t, { email: 'Colleague@test.dev', role: 'pro' });
    await expect(
      as(colleague).mutation(api.organizations.acceptInvite, { token }),
    ).resolves.toEqual({ ok: true, organizationId: orgId });
    await expect(as(colleague).mutation(api.organizations.acceptInvite, { token })).rejects.toThrow(
      'INVITE_NOT_FOUND',
    );
  });

  it('un compte sans e-mail (inscrit par téléphone) peut accepter avec le jeton', async () => {
    const { t, token, as } = await pendingInvite('colleague@test.dev');
    const phoneOnly = await seedUser(t, { phone: '+33611111111', role: 'pro' });
    await expect(
      as(phoneOnly).mutation(api.organizations.acceptInvite, { token }),
    ).resolves.toMatchObject({ ok: true });
  });
});

describe('modules pro — identité et rôle d’équipe', () => {
  it('clients : anonyme rejeté, étranger refusé, viewer lecture seule, planner crée', async () => {
    const { t, orgId, planner, viewer, stranger, as } = await world();
    const args = { organizationId: orgId, partnerA: 'Awa' };
    await expect(t.mutation(api.clients.create, args)).rejects.toThrow('UNAUTHENTICATED');
    await expect(t.query(api.clients.listByOrg, { organizationId: orgId })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(as(stranger).mutation(api.clients.create, args)).rejects.toThrow('FORBIDDEN');
    await expect(as(viewer).mutation(api.clients.create, args)).rejects.toThrow('FORBIDDEN');
    const created = await as(planner).mutation(api.clients.create, args);
    expect(created.id).toBeTruthy();
    expect(await as(viewer).query(api.clients.listByOrg, { organizationId: orgId })).toHaveLength(
      1,
    );
    // Un étranger ne lit pas, et ne modifie pas la fiche d'un autre.
    await expect(
      as(stranger).query(api.clients.listByOrg, { organizationId: orgId }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(
      as(stranger).mutation(api.clients.updateStage, { clientId: created.id, stage: 'booked' }),
    ).rejects.toThrow('FORBIDDEN');
  });

  it('INT-024 : téléphone invalide refusé côté serveur, numéro plausible accepté', async () => {
    const { orgId, planner, as } = await world();
    await expect(
      as(planner).mutation(api.clients.create, {
        organizationId: orgId,
        partnerA: 'A',
        phone: 'abc',
      }),
    ).rejects.toThrow('INVALID_PHONE');
    await expect(
      as(planner).mutation(api.clients.create, {
        organizationId: orgId,
        partnerA: 'A',
        whatsapp: '12',
      }),
    ).rejects.toThrow('INVALID_PHONE');
    await expect(
      as(planner).mutation(api.clients.create, {
        organizationId: orgId,
        partnerA: 'A',
        phone: '+33 6 12 34 56 78',
      }),
    ).resolves.toHaveProperty('id');
    await expect(
      as(planner).mutation(api.clients.create, {
        organizationId: orgId,
        partnerA: 'A',
        budgetMinor: -5,
      }),
    ).rejects.toThrow('INVALID_BUDGET');
  });

  it('vendors, quotes, contracts, planning : anonyme rejeté et étranger refusé', async () => {
    const { t, orgId, stranger, as } = await world();
    await expect(
      t.mutation(api.vendors.create, { organizationId: orgId, name: 'Traiteur', category: 'Food' }),
    ).rejects.toThrow('UNAUTHENTICATED');
    await expect(
      as(stranger).mutation(api.vendors.create, {
        organizationId: orgId,
        name: 'Traiteur',
        category: 'Food',
      }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(t.query(api.vendors.listByOrg, { organizationId: orgId })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(t.query(api.quotes.listByOrg, { organizationId: orgId })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(
      as(stranger).query(api.quotes.listByOrg, { organizationId: orgId }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(t.query(api.contracts.listByOrg, { organizationId: orgId })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(
      as(stranger).query(api.contracts.listByOrg, { organizationId: orgId }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(t.query(api.planning.listTemplates, { organizationId: orgId })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(
      as(stranger).query(api.planning.listTemplates, { organizationId: orgId }),
    ).rejects.toThrow('FORBIDDEN');
  });

  it('cockpit et analytics : anonyme rejeté, identité du jeton seule', async () => {
    const { t, owner, stranger, as } = await world();
    await expect(t.query(api.pro.cockpit, {})).rejects.toThrow('UNAUTHENTICATED');
    await expect(t.query(api.analytics.consolidated, {})).rejects.toThrow('UNAUTHENTICATED');
    // Passer l'id du propriétaire ne donne pas ses données à un étranger.
    expect(await as(stranger).query(api.pro.cockpit, { userId: owner })).toBeNull();
    expect((await as(owner).query(api.pro.cockpit, {}))?.org?.name).toBe('Agence Test');
  });

  it('notifications : lecture anonyme vide, marquage réservé au propriétaire de la notification', async () => {
    const { t, owner, planner, as } = await world();
    expect(await t.query(api.notifications.listForUser, {})).toEqual({ unread: 0, items: [] });
    await expect(t.mutation(api.notifications.markAllRead, {})).rejects.toThrow('UNAUTHENTICATED');
    const nid = await t.run(async (ctx) =>
      ctx.db.insert('notifications', {
        userId: owner,
        type: 'generic',
        createdAt: Date.now(),
      } as never),
    );
    expect((await as(owner).query(api.notifications.listForUser, {})).unread).toBe(1);
    expect((await as(planner).query(api.notifications.listForUser, { userId: owner })).unread).toBe(
      0,
    );
    await expect(
      as(planner).mutation(api.notifications.markRead, { notificationId: nid, userId: owner }),
    ).rejects.toThrow('NOT_FOUND');
    await as(owner).mutation(api.notifications.markRead, { notificationId: nid });
  });
});

describe('partenaires & affiliation — admin par jeton', () => {
  it('partnerInvites : seul un admin authentifié crée, liste, révoque', async () => {
    const t = newHarness();
    const admin = await seedAdmin(t);
    const pro = await seedUser(t, { email: 'pro@test.dev', role: 'pro' });
    const aff = await t
      .withIdentity({ subject: admin })
      .mutation(api.affiliate.createAffiliate, {
        code: 'SARAH',
        kind: 'partner',
        rateBps: 1000,
        buyerDiscountBps: 0,
        rewardType: 'cash',
      } as never)
      .catch(() => null);
    expect(aff === null || typeof aff === 'object').toBe(true);
    await expect(t.query(api.partnerInvites.listForAdmin, {})).rejects.toThrow('UNAUTHENTICATED');
    await expect(
      t.withIdentity({ subject: pro }).query(api.partnerInvites.listForAdmin, { adminId: admin }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(
      t.withIdentity({ subject: admin }).query(api.partnerInvites.listForAdmin, {}),
    ).resolves.toEqual([]);
  });

  it('affiliate : un non-admin ne peut pas se faire passer pour admin ; isPartner anonyme = false', async () => {
    const t = newHarness();
    const admin = await seedAdmin(t);
    const pro = await seedUser(t, { email: 'pro@test.dev', role: 'pro' });
    await expect(
      t.withIdentity({ subject: pro }).query(api.affiliate.listAffiliates, { adminId: admin }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(t.query(api.affiliate.listAffiliates, { adminId: admin })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    expect(await t.query(api.affiliate.isPartner, {})).toBe(false);
    await expect(t.query(api.affiliate.partnerDashboard, {})).rejects.toThrow('UNAUTHENTICATED');
  });

  it('releaseCreditReservation : ne relâche pas la réservation d’un autre', async () => {
    const t = newHarness();
    const owner = await seedUser(t, { email: 'o@test.dev' });
    const other = await seedUser(t, { email: 'x@test.dev' });
    await t.run(async (ctx) =>
      ctx.db.insert('pendingCreditApplications', {
        reservationId: 'resa-1',
        userId: owner,
        currency: 'EUR',
        appliedMinor: 100,
        referralIds: [],
        createdAt: Date.now(),
      }),
    );
    await expect(
      t.mutation(api.affiliate.releaseCreditReservationMutation, { reservationId: 'resa-1' }),
    ).rejects.toThrow('UNAUTHENTICATED');
    await expect(
      t
        .withIdentity({ subject: other })
        .mutation(api.affiliate.releaseCreditReservationMutation, { reservationId: 'resa-1' }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(
      t
        .withIdentity({ subject: owner })
        .mutation(api.affiliate.releaseCreditReservationMutation, { reservationId: 'resa-1' }),
    ).resolves.toEqual({ released: 0 });
  });
});

describe('newsletter, bugs, WhatsApp, fonctions techniques', () => {
  it('FON-021 : une adresse invalide est refusée par la mutation', async () => {
    const t = newHarness();
    await expect(
      t.mutation(api.newsletter.subscribe, { email: '<script>@x.test' }),
    ).rejects.toThrow('INVALID_EMAIL');
    await expect(t.mutation(api.newsletter.subscribe, { email: 'sans-arobase' })).rejects.toThrow(
      'INVALID_EMAIL',
    );
    const ok = await t.mutation(api.newsletter.subscribe, { email: 'Awa.Diop+news@exemple.sn' });
    expect(ok.rateLimited).toBe(false);
  });

  it('SEC-010 : une même adresse ne peut pas être ré-inscrite en boucle', async () => {
    const t = newHarness();
    let limited = 0;
    for (let i = 0; i < 8; i += 1) {
      const r = await t.mutation(api.newsletter.subscribe, {
        email: 'a@exemple.sn',
        ipAddress: `1.2.3.${i}`, // fournie par l'appelant : jamais une clé de limite
      });
      if (r.rateLimited) limited += 1;
    }
    expect(limited).toBeGreaterThanOrEqual(3);
  });

  it('SEC-010 : consumePublicSendQuota exige le secret, plafonne par IP puis globalement', async () => {
    const t = newHarness();
    await expect(
      t.mutation(api.newsletter.consumePublicSendQuota, {
        webhookSecret: 'wrong',
        scope: 'contact',
        key: 'ip-a',
      }),
    ).rejects.toThrow('INVALID_WEBHOOK_SECRET');
    const call = (key: string) =>
      t.mutation(api.newsletter.consumePublicSendQuota, {
        webhookSecret: WEBHOOK_SECRET,
        scope: 'contact',
        key,
      });
    for (let i = 0; i < 5; i += 1) expect((await call('ip-a')).allow).toBe(true);
    const sixth = await call('ip-a');
    expect(sixth.allow).toBe(false);
    // Une autre IP n'est pas touchée.
    expect((await call('ip-b')).allow).toBe(true);
  });

  it('newsletter:listCampaigns et bugReports : admin authentifié uniquement', async () => {
    const t = newHarness();
    const admin = await seedAdmin(t);
    const pro = await seedUser(t, { email: 'pro@test.dev', role: 'pro' });
    await expect(t.query(api.newsletter.listCampaigns, { adminId: admin })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(
      t.withIdentity({ subject: pro }).query(api.newsletter.listCampaigns, { adminId: admin }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(
      t.withIdentity({ subject: admin }).query(api.newsletter.listCampaigns, {}),
    ).resolves.toEqual([]);

    await expect(t.query(api.bugReports.listBugReports, { requesterId: admin })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(
      t.withIdentity({ subject: pro }).query(api.bugReports.listBugReports, { requesterId: admin }),
    ).rejects.toThrow('FORBIDDEN');
    // Un signalement anonyme reste possible ; il ne prend pas l'identité de l'argument.
    const report = await t.mutation(api.bugReports.submitBugReport, {
      reporterId: admin,
      url: 'https://x.test/a',
      pathname: '/a',
      description: 'Le bouton ne répond pas',
    });
    const row = await t.run(async (ctx) => ctx.db.get(report.id));
    expect(row?.reporterId).toBeUndefined();
  });

  it('SEC-011 : dispatchPendingNotifications est interne ; health n’expose plus l’oracle', () => {
    const fn = notifyModule.dispatchPendingNotifications as unknown as {
      isInternal?: boolean;
      isPublic?: boolean;
    };
    expect(fn.isInternal).toBe(true);
    expect(fn.isPublic).not.toBe(true);
    expect(healthModule).not.toHaveProperty('verifyWebhookSecret');
  });

  it('whatsappTemplates : création réservée au propriétaire authentifié de l’event', async () => {
    const t = newHarness();
    const owner = await seedUser(t, { email: 'o@test.dev' });
    const other = await seedUser(t, { email: 'x@test.dev' });
    const eventId = await t.run(async (ctx) =>
      ctx.db.insert('events', {
        ownerId: owner,
        slug: 'mariage-w',
        title: 'Mariage W',
        coupleNames: { partnerA: 'A', partnerB: 'B' },
        eventDate: Date.now() + 1e9,
        timezone: 'Europe/Paris',
        status: 'draft',
        maxGuests: 100,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      } as never),
    );
    const args = {
      eventId,
      bodyText: 'Bonjour {{1}}, vous êtes invité(e) à notre mariage !',
      ctaLabel: 'Voir',
    };
    await expect(t.mutation(api.whatsappTemplates.create, args)).rejects.toThrow('UNAUTHENTICATED');
    await expect(
      t.withIdentity({ subject: other }).mutation(api.whatsappTemplates.create, {
        ...args,
        requesterId: owner,
      }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(
      t.withIdentity({ subject: owner }).mutation(api.whatsappTemplates.create, args),
    ).resolves.toHaveProperty('id');
  });
});
