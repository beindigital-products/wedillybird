import { describe, expect, it } from 'vitest';
import { api } from '../../convex/_generated/api';
import { newHarness, seedAdmin, seedUser } from './utils/convex-harness';

describe('convex/lib/identity — ctx.auth est la seule source d’identité', () => {
  it('rejette un appel anonyme (UNAUTHENTICATED)', async () => {
    const t = newHarness();
    await expect(t.query(api.identityProbe.whoAmI, {})).rejects.toThrow('UNAUTHENTICATED');
    await expect(t.query(api.identityProbe.idOnly, {})).rejects.toThrow('UNAUTHENTICATED');
  });

  it('optionalUserId renvoie null en anonyme', async () => {
    const t = newHarness();
    expect(await t.query(api.identityProbe.maybeWho, {})).toBeNull();
  });

  it('résout l’identité depuis le JWT (sub = users._id)', async () => {
    const t = newHarness();
    const userId = await seedUser(t, { email: 'a@test.dev', role: 'couple' });
    const asUser = t.withIdentity({ subject: userId });
    expect(await asUser.query(api.identityProbe.whoAmI, {})).toEqual({
      userId,
      role: 'couple',
    });
    expect(await asUser.query(api.identityProbe.maybeWho, {})).toBe(userId);
  });

  it('rejette un sub qui ne désigne aucun utilisateur', async () => {
    const t = newHarness();
    const userId = await seedUser(t, { email: 'gone@test.dev' });
    await t.run(async (ctx) => ctx.db.delete(userId));
    await expect(
      t.withIdentity({ subject: userId }).query(api.identityProbe.whoAmI, {}),
    ).rejects.toThrow('UNAUTHENTICATED');
    await expect(
      t.withIdentity({ subject: 'not-an-id' }).query(api.identityProbe.whoAmI, {}),
    ).rejects.toThrow('UNAUTHENTICATED');
  });

  it('rejette un compte suspendu (ACCOUNT_SUSPENDED)', async () => {
    const t = newHarness();
    const userId = await seedUser(t, { email: 's@test.dev' });
    await t.run(async (ctx) => ctx.db.patch(userId, { suspendedAt: Date.now() }));
    await expect(
      t.withIdentity({ subject: userId }).query(api.identityProbe.whoAmI, {}),
    ).rejects.toThrow('ACCOUNT_SUSPENDED');
  });

  it('requireAdmin : anonyme → UNAUTHENTICATED, non-admin → FORBIDDEN, admin → OK', async () => {
    const t = newHarness();
    const couple = await seedUser(t, { email: 'c@test.dev', role: 'couple' });
    const admin = await seedAdmin(t);
    await expect(t.mutation(api.identityProbe.adminPing, {})).rejects.toThrow('UNAUTHENTICATED');
    await expect(
      t.withIdentity({ subject: couple }).mutation(api.identityProbe.adminPing, {}),
    ).rejects.toThrow('FORBIDDEN');
    expect(
      await t.withIdentity({ subject: admin }).mutation(api.identityProbe.adminPing, {}),
    ).toEqual({ ok: true, adminId: admin });
  });
});
