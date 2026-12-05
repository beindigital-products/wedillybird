import { describe, expect, it } from 'vitest';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { newHarness, seedUser } from './utils/convex-harness';

/**
 * SEC2-001 — facturation et finances Stripe d'une agence réservées à
 * owner/admin, contrôlées côté serveur. Les identifiants Stripe ne sont pas
 * renvoyés aux autres rôles.
 */

type Role = 'owner' | 'admin' | 'planner' | 'viewer';

async function world() {
  const t = newHarness();
  const owner = await seedUser(t, { email: 'owner@test.dev', role: 'pro' });
  const adminMember = await seedUser(t, { email: 'adm@test.dev', role: 'pro' });
  const planner = await seedUser(t, { email: 'plan@test.dev', role: 'pro' });
  const viewer = await seedUser(t, { email: 'view@test.dev', role: 'pro' });
  const stranger = await seedUser(t, { email: 'stranger@test.dev', role: 'pro' });
  const now = Date.now();
  const orgId = await t.run(async (ctx) =>
    ctx.db.insert('organizations', {
      ownerId: owner,
      name: 'Agence Test',
      slug: 'agence-billing',
      subscriptionTier: 'business',
      subscriptionStatus: 'active',
      stripeCustomerId: 'cus_SECRET123',
      stripeConnectAccountId: 'acct_SECRET456',
      createdAt: now,
      updatedAt: now,
    }),
  );
  const add = (userId: Id<'users'>, role: Role) =>
    t.run(async (ctx) =>
      ctx.db.insert('organizationMemberships', {
        organizationId: orgId,
        userId,
        role,
        status: 'active',
        invitedBy: owner,
        invitedAt: now,
        acceptedAt: now,
      }),
    );
  await add(owner, 'owner');
  await add(adminMember, 'admin');
  await add(planner, 'planner');
  await add(viewer, 'viewer');
  const as = (id: Id<'users'>) => t.withIdentity({ subject: id });
  return { t, orgId, owner, adminMember, planner, viewer, stranger, as };
}

describe('billingContext — owner/admin seulement', () => {
  it('renvoie le contexte de facturation à owner et admin', async () => {
    const { as, owner, adminMember, orgId } = await world();
    for (const u of [owner, adminMember]) {
      const ctx = await as(u).query(api.organizations.billingContext, {});
      expect(ctx).toMatchObject({
        organizationId: orgId,
        stripeCustomerId: 'cus_SECRET123',
        stripeConnectAccountId: 'acct_SECRET456',
      });
    }
  });

  it('refuse planner et viewer (FORBIDDEN)', async () => {
    const { as, planner, viewer } = await world();
    await expect(as(planner).query(api.organizations.billingContext, {})).rejects.toThrow(
      'FORBIDDEN',
    );
    await expect(as(viewer).query(api.organizations.billingContext, {})).rejects.toThrow(
      'FORBIDDEN',
    );
  });

  it('non-membre : null ; anonyme : UNAUTHENTICATED', async () => {
    const { t, as, stranger } = await world();
    expect(await as(stranger).query(api.organizations.billingContext, {})).toBeNull();
    await expect(t.query(api.organizations.billingContext, {})).rejects.toThrow('UNAUTHENTICATED');
  });
});

describe('myOrganization — pas de stripeCustomerId hors owner/admin', () => {
  it('owner et admin le voient', async () => {
    const { as, owner, adminMember } = await world();
    for (const u of [owner, adminMember]) {
      const org = await as(u).query(api.organizations.myOrganization, {});
      expect(org?.stripeCustomerId).toBe('cus_SECRET123');
    }
  });

  it('planner et viewer ne le reçoivent pas', async () => {
    const { as, planner, viewer } = await world();
    for (const u of [planner, viewer]) {
      const org = await as(u).query(api.organizations.myOrganization, {});
      expect(org).not.toBeNull();
      expect(org?.stripeCustomerId).toBeUndefined();
      expect(JSON.stringify(org)).not.toContain('cus_SECRET123');
    }
  });
});

describe('connectStatus — accountId réservé à owner/admin', () => {
  it('owner/admin voient accountId, planner/viewer non mais voient connected', async () => {
    const { as, owner, adminMember, planner, viewer, orgId } = await world();
    for (const u of [owner, adminMember]) {
      const s = await as(u).query(api.organizations.connectStatus, { organizationId: orgId });
      expect(s.accountId).toBe('acct_SECRET456');
      expect(s.connected).toBe(true);
    }
    for (const u of [planner, viewer]) {
      const s = await as(u).query(api.organizations.connectStatus, { organizationId: orgId });
      expect(s.accountId).toBeNull();
      expect(s.connected).toBe(true);
    }
  });

  it('non-membre refusé', async () => {
    const { as, stranger, orgId } = await world();
    await expect(
      as(stranger).query(api.organizations.connectStatus, { organizationId: orgId }),
    ).rejects.toThrow('FORBIDDEN');
  });
});
