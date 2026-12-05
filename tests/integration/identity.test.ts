import { describe, expect, it } from 'vitest';
import { api } from '../../convex/_generated/api';
import { newHarness, seedAdmin, seedUser } from './utils/convex-harness';

describe('convex/lib/identity — ctx.auth est la seule source d’identité', () => {
  it('rejette un appel anonyme (UNAUTHENTICATED)', async () => {
    const t = newHarness();
    await expect(t.query(api.users.getById, {})).rejects.toThrow('UNAUTHENTICATED');
    await expect(t.mutation(api.notifications.markAllRead, {})).rejects.toThrow('UNAUTHENTICATED');
  });

  it('optionalUserId renvoie null en anonyme', async () => {
    const t = newHarness();
    // `listForUser` utilise `optionalUserId` : anonyme = réponse vide, pas d'erreur.
    expect(await t.query(api.notifications.listForUser, {})).toEqual({ unread: 0, items: [] });
  });

  it('résout l’identité depuis le JWT (sub = users._id)', async () => {
    const t = newHarness();
    const userId = await seedUser(t, { email: 'a@test.dev', role: 'couple' });
    const asUser = t.withIdentity({ subject: userId });
    expect(await asUser.query(api.users.getById, {})).toMatchObject({
      _id: userId,
      role: 'couple',
    });
  });

  it('rejette un sub qui ne désigne aucun utilisateur', async () => {
    const t = newHarness();
    const userId = await seedUser(t, { email: 'gone@test.dev' });
    await t.run(async (ctx) => ctx.db.delete(userId));
    await expect(t.withIdentity({ subject: userId }).query(api.users.getById, {})).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(
      t.withIdentity({ subject: 'not-an-id' }).query(api.users.getById, {}),
    ).rejects.toThrow('UNAUTHENTICATED');
  });

  it('rejette un compte suspendu (ACCOUNT_SUSPENDED)', async () => {
    const t = newHarness();
    const userId = await seedUser(t, { email: 's@test.dev' });
    await t.run(async (ctx) => ctx.db.patch(userId, { suspendedAt: Date.now() }));
    await expect(t.withIdentity({ subject: userId }).query(api.users.getById, {})).rejects.toThrow(
      'ACCOUNT_SUSPENDED',
    );
  });

  it('requireAdmin : anonyme → UNAUTHENTICATED, non-admin → FORBIDDEN, admin → OK', async () => {
    const t = newHarness();
    const couple = await seedUser(t, { email: 'c@test.dev', role: 'couple' });
    const admin = await seedAdmin(t);
    await expect(t.query(api.admin.dashboardKpi, {})).rejects.toThrow('UNAUTHENTICATED');
    await expect(
      t.withIdentity({ subject: couple }).query(api.admin.dashboardKpi, {}),
    ).rejects.toThrow('FORBIDDEN');
    await expect(
      t.withIdentity({ subject: admin }).query(api.admin.dashboardKpi, {}),
    ).resolves.toBeDefined();
  });
});
