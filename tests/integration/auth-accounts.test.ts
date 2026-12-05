/**
 * LOT A — auth et comptes (SEC-001, SEC-004, SEC-005).
 *
 * Exécute les vraies fonctions Convex en mémoire. L'identité vient de
 * `t.withIdentity({ subject: <users._id> })` ; un argument `userId` / `adminId`
 * passé par l'appelant ne doit jamais compter.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { hashOtp } from '../../convex/lib/otp';
import {
  newHarness,
  seedAdmin,
  seedUser,
  WEBHOOK_SECRET,
  type Harness,
} from './utils/convex-harness';

const GOOD = '123456';
const BAD = '000000';

beforeEach(() => {
  process.env.E2E_MODE = '1'; // drivers WhatsApp / SES en mock
});
afterEach(() => {
  delete process.env.E2E_MODE;
});

async function seedLink(
  t: Harness,
  userId: Id<'users'>,
  kind: 'phone' | 'email',
  value: string,
  opts: { consumed?: boolean } = {},
) {
  const codeHash = await hashOtp(GOOD, value);
  return t.run(async (ctx) =>
    ctx.db.insert('linkVerifications', {
      userId,
      targetKind: kind,
      targetValue: value,
      codeHash,
      attempts: 0,
      expiresAt: Date.now() + 600_000,
      createdAt: Date.now(),
      ...(opts.consumed ? { consumedAt: Date.now(), verifiedAt: Date.now() } : {}),
    }),
  );
}

describe('SEC-004 — lier un canal uniquement au compte authentifié', () => {
  it('requestLinkPhone / requestLinkEmail : anonyme rejeté', async () => {
    const t = newHarness();
    await expect(t.action(api.auth.requestLinkPhone, { phone: '+33699990001' })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(t.action(api.auth.requestLinkEmail, { email: 'x@test.dev' })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
  });

  it('requestLinkPhone : la vérification va à l’appelant authentifié', async () => {
    const t = newHarness();
    const attacker = await seedUser(t, { email: 'a@test.dev' });
    await t
      .withIdentity({ subject: attacker })
      .action(api.auth.requestLinkPhone, { phone: '+33699990001' });
    const rows = await t.run(async (ctx) => ctx.db.query('linkVerifications').collect());
    expect(rows).toHaveLength(1);
    expect(rows[0]!.userId).toBe(attacker);
  });

  it('verifyLinkPhone : anonyme rejeté ; un autre compte ne peut pas consommer la vérification de la victime', async () => {
    const t = newHarness();
    const victim = await seedUser(t, { email: 'v@test.dev' });
    const attacker = await seedUser(t, { email: 'a@test.dev' });
    await seedLink(t, victim, 'phone', '+33699990001');

    await expect(
      t.mutation(api.auth.verifyLinkPhone, { phone: '+33699990001', code: GOOD }),
    ).rejects.toThrow('UNAUTHENTICATED');
    await expect(
      t
        .withIdentity({ subject: attacker })
        .mutation(api.auth.verifyLinkPhone, { phone: '+33699990001', code: GOOD }),
    ).rejects.toThrow('NO_ACTIVE_LINK');
    const v = await t.run(async (ctx) => ctx.db.get(victim));
    expect(v?.phone).toBeUndefined();
  });

  it('verifyLinkEmail : même isolation', async () => {
    const t = newHarness();
    const victim = await seedUser(t, { phone: '+33611111111' });
    const attacker = await seedUser(t, { phone: '+33622222222' });
    await seedLink(t, victim, 'email', 'v@test.dev');
    await expect(
      t.mutation(api.auth.verifyLinkEmail, { email: 'v@test.dev', code: GOOD }),
    ).rejects.toThrow('UNAUTHENTICATED');
    await expect(
      t
        .withIdentity({ subject: attacker })
        .mutation(api.auth.verifyLinkEmail, { email: 'v@test.dev', code: GOOD }),
    ).rejects.toThrow('NO_ACTIVE_LINK');
  });

  it('lie le canal au titulaire quand tout est valide', async () => {
    const t = newHarness();
    const me = await seedUser(t, { email: 'me@test.dev' });
    await seedLink(t, me, 'phone', '+33699990001');
    const res = await t
      .withIdentity({ subject: me })
      .mutation(api.auth.verifyLinkPhone, { phone: '+33699990001', code: GOOD });
    expect(res).toEqual({ ok: true });
    expect((await t.run(async (ctx) => ctx.db.get(me)))?.phone).toBe('+33699990001');
  });

  it('refuse de remplacer un téléphone déjà présent (prise de compte par éviction)', async () => {
    const t = newHarness();
    const me = await seedUser(t, { phone: '+33611111111' });
    await expect(
      t.withIdentity({ subject: me }).action(api.auth.requestLinkPhone, { phone: '+33699990001' }),
    ).rejects.toThrow('PHONE_ALREADY_SET');
    // même si une vérification préparée existe, le verify refuse aussi
    await seedLink(t, me, 'phone', '+33699990001');
    await expect(
      t
        .withIdentity({ subject: me })
        .mutation(api.auth.verifyLinkPhone, { phone: '+33699990001', code: GOOD }),
    ).rejects.toThrow('PHONE_ALREADY_SET');
    expect((await t.run(async (ctx) => ctx.db.get(me)))?.phone).toBe('+33611111111');
  });

  it('refuse de remplacer un e-mail déjà présent', async () => {
    const t = newHarness();
    const me = await seedUser(t, { email: 'me@test.dev' });
    await expect(
      t.withIdentity({ subject: me }).action(api.auth.requestLinkEmail, { email: 'new@test.dev' }),
    ).rejects.toThrow('EMAIL_ALREADY_SET');
    await seedLink(t, me, 'email', 'new@test.dev');
    await expect(
      t
        .withIdentity({ subject: me })
        .mutation(api.auth.verifyLinkEmail, { email: 'new@test.dev', code: GOOD }),
    ).rejects.toThrow('EMAIL_ALREADY_SET');
  });
});

describe('SEC-005 — le plafond de 5 essais survit à l’échec', () => {
  it('verifyLinkPhone : 5 mauvais codes bloquent, même le bon code ensuite', async () => {
    const t = newHarness();
    const me = await seedUser(t, { email: 'me@test.dev' });
    await seedLink(t, me, 'phone', '+33699990001');
    const asMe = t.withIdentity({ subject: me });
    for (let i = 1; i <= 4; i++) {
      expect(
        await asMe.mutation(api.auth.verifyLinkPhone, { phone: '+33699990001', code: BAD }),
      ).toEqual({ ok: false, error: 'INVALID_CODE' });
    }
    expect(
      await asMe.mutation(api.auth.verifyLinkPhone, { phone: '+33699990001', code: BAD }),
    ).toEqual({ ok: false, error: 'TOO_MANY_ATTEMPTS' });
    await expect(
      asMe.mutation(api.auth.verifyLinkPhone, { phone: '+33699990001', code: GOOD }),
    ).rejects.toThrow('NO_ACTIVE_LINK');
    expect((await t.run(async (ctx) => ctx.db.get(me)))?.phone).toBeUndefined();
  });

  it('verifyLinkEmail : même plafond', async () => {
    const t = newHarness();
    const me = await seedUser(t, { phone: '+33611111111' });
    await seedLink(t, me, 'email', 'n@test.dev');
    const asMe = t.withIdentity({ subject: me });
    for (let i = 1; i <= 4; i++) {
      expect(
        await asMe.mutation(api.auth.verifyLinkEmail, { email: 'n@test.dev', code: BAD }),
      ).toEqual({ ok: false, error: 'INVALID_CODE' });
    }
    expect(
      await asMe.mutation(api.auth.verifyLinkEmail, { email: 'n@test.dev', code: BAD }),
    ).toEqual({ ok: false, error: 'TOO_MANY_ATTEMPTS' });
    await expect(
      asMe.mutation(api.auth.verifyLinkEmail, { email: 'n@test.dev', code: GOOD }),
    ).rejects.toThrow('NO_ACTIVE_LINK');
  });

  it('verifyOtp : compteur persisté, OTP invalidé à la 5e erreur, le bon code ne passe plus', async () => {
    const t = newHarness();
    const phone = '+33699990004';
    const codeHash = await hashOtp(GOOD, phone);
    await t.run(async (ctx) =>
      ctx.db.insert('otpSessions', {
        phone,
        codeHash,
        channel: 'whatsapp',
        attempts: 0,
        expiresAt: Date.now() + 300_000,
        createdAt: Date.now(),
      }),
    );
    for (let i = 1; i <= 4; i++) {
      expect(await t.mutation(api.auth.verifyOtp, { phone, code: BAD })).toEqual({
        ok: false,
        error: 'INVALID_CODE',
      });
    }
    const mid = await t.run(async (ctx) => ctx.db.query('otpSessions').first());
    expect(mid?.attempts).toBe(4);
    expect(await t.mutation(api.auth.verifyOtp, { phone, code: BAD })).toEqual({
      ok: false,
      error: 'TOO_MANY_ATTEMPTS',
    });
    await expect(t.mutation(api.auth.verifyOtp, { phone, code: GOOD })).rejects.toThrow(
      'NO_ACTIVE_OTP',
    );
    expect(await t.run(async (ctx) => ctx.db.query('users').collect())).toHaveLength(0);
  });

  it('verifyOtp : le bon code connecte toujours (chemin heureux)', async () => {
    const t = newHarness();
    const phone = '+33699990005';
    const codeHash = await hashOtp(GOOD, phone);
    await t.run(async (ctx) =>
      ctx.db.insert('otpSessions', {
        phone,
        codeHash,
        channel: 'whatsapp',
        attempts: 0,
        expiresAt: Date.now() + 300_000,
        createdAt: Date.now(),
      }),
    );
    const res = await t.mutation(api.auth.verifyOtp, { phone, code: GOOD });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.isNewUser).toBe(true);
      expect(res.phone).toBe(phone);
    }
  });
});

describe('SEC-001 — admin, onboarding, userByPhone, currentUser', () => {
  it('admin:* rejette l’anonyme et le non-admin, même avec l’adminId d’un admin en argument', async () => {
    const t = newHarness();
    const admin = await seedAdmin(t);
    const couple = await seedUser(t, { email: 'c@test.dev' });
    await expect(t.query(api.admin.listUsers, {})).rejects.toThrow('UNAUTHENTICATED');
    await expect(
      t.withIdentity({ subject: couple }).query(api.admin.listUsers, {}),
    ).rejects.toThrow('FORBIDDEN');
    await expect(
      t.withIdentity({ subject: couple }).mutation(api.admin.changeUserRole, {
        targetUserId: couple,
        newRole: 'admin',
      }),
    ).rejects.toThrow('FORBIDDEN');
    const users = await t.withIdentity({ subject: admin }).query(api.admin.listUsers, {});
    expect(users.length).toBe(2);
  });

  it('users.completeOnboarding : anonyme rejeté, jamais appliqué à un autre compte', async () => {
    const t = newHarness();
    const victim = await seedUser(t, { phone: '+33611111111', fullName: 'Victime' });
    const attacker = await seedUser(t, { phone: '+33622222222' });
    await expect(
      t.mutation(api.users.completeOnboarding, {
        fullName: 'Pirate',
        email: 'p@test.dev',
      }),
    ).rejects.toThrow('UNAUTHENTICATED');
    await t.withIdentity({ subject: attacker }).mutation(api.users.completeOnboarding, {
      fullName: 'Pirate',
      email: 'p@test.dev',
    });
    const v = await t.run(async (ctx) => ctx.db.get(victim));
    expect(v?.fullName).toBe('Victime');
    expect(v?.email).toBeUndefined();
    const a = await t.run(async (ctx) => ctx.db.get(attacker));
    expect(a?.fullName).toBe('Pirate');
  });

  it('users.completeOnboarding : un compte suspendu ne repasse pas par l’onboarding', async () => {
    const t = newHarness();
    const me = await seedUser(t, { email: 'me@test.dev' });
    await t.run(async (ctx) => ctx.db.patch(me, { suspendedAt: Date.now() }));
    await expect(
      t.withIdentity({ subject: me }).mutation(api.users.completeOnboarding, { fullName: 'Moi' }),
    ).rejects.toThrow('ACCOUNT_SUSPENDED');
  });

  it('users.completeOnboarding : n’écrit pas une adresse non vérifiée (prise de compte par e-mail)', async () => {
    const t = newHarness();
    const attacker = await seedUser(t, { phone: '+33622222222' });
    const res = await t.withIdentity({ subject: attacker }).mutation(api.users.completeOnboarding, {
      fullName: 'Pirate',
      email: 'victime@test.dev',
    });
    expect(res.ok).toBe(true);
    const a = await t.run(async (ctx) => ctx.db.get(attacker));
    expect(a?.email).toBeUndefined();
    expect(a?.fullName).toBe('Pirate');
  });

  it('users.completeOnboarding : ne réécrit jamais l’e-mail d’un compte qui en a déjà un', async () => {
    const t = newHarness();
    const me = await seedUser(t, { email: 'me@test.dev' });
    await t
      .withIdentity({ subject: me })
      .mutation(api.users.completeOnboarding, { fullName: 'Moi', email: 'autre@test.dev' });
    expect((await t.run(async (ctx) => ctx.db.get(me)))?.email).toBe('me@test.dev');
  });

  it('users.completeOnboarding : un code épuisé par 5 échecs ne vaut pas vérification', async () => {
    const t = newHarness();
    const attacker = await seedUser(t, { phone: '+33622222222' });
    await seedLink(t, attacker, 'email', 'victime@test.dev');
    const asAttacker = t.withIdentity({ subject: attacker });
    for (let i = 0; i < 5; i++) {
      await asAttacker.mutation(api.auth.verifyLinkEmail, { email: 'victime@test.dev', code: BAD });
    }
    await asAttacker.mutation(api.users.completeOnboarding, {
      fullName: 'Pirate',
      email: 'victime@test.dev',
    });
    expect((await t.run(async (ctx) => ctx.db.get(attacker)))?.email).toBeUndefined();
  });

  it('users.completeOnboarding : écrit l’adresse quand elle a été vérifiée par code', async () => {
    const t = newHarness();
    const me = await seedUser(t, { phone: '+33622222222' });
    await seedLink(t, me, 'email', 'moi@test.dev', { consumed: true });
    await t
      .withIdentity({ subject: me })
      .mutation(api.users.completeOnboarding, { fullName: 'Moi', email: 'MOI@test.dev' });
    expect((await t.run(async (ctx) => ctx.db.get(me)))?.email).toBe('moi@test.dev');
  });

  it('users.completeOnboarding : e-mail facultatif (compte téléphone, onboarding sans adresse)', async () => {
    const t = newHarness();
    const me = await seedUser(t, { phone: '+33622222222' });
    const res = await t
      .withIdentity({ subject: me })
      .mutation(api.users.completeOnboarding, { fullName: 'Moi' });
    expect(res.ok).toBe(true);
  });

  it('users.completeOnboarding : un compte neuf (couple) peut passer pro', async () => {
    const t = newHarness();
    const me = await seedUser(t, { email: 'me@test.dev', role: 'couple' });
    await t.withIdentity({ subject: me }).mutation(api.users.completeOnboarding, {
      fullName: 'Agence Test',
      role: 'pro',
      email: 'me@test.dev',
    });
    expect((await t.run(async (ctx) => ctx.db.get(me)))?.role).toBe('pro');
  });

  it('users.getById et auth.currentUser : anonyme sans donnée, jamais les données d’un autre', async () => {
    const t = newHarness();
    const a = await seedUser(t, { email: 'a@test.dev', fullName: 'A' });
    await seedUser(t, { email: 'b@test.dev', fullName: 'B' });
    expect(await t.query(api.auth.currentUser, {})).toBeNull();
    const me = await t.withIdentity({ subject: a }).query(api.auth.currentUser, {});
    expect(me?._id).toBe(a);
    await expect(t.query(api.users.getById, {})).rejects.toThrow('UNAUTHENTICATED');
    const own = await t.withIdentity({ subject: a }).query(api.users.getById, {});
    expect(own?._id).toBe(a);
  });

  it('auth.currentUser renvoie encore un compte suspendu (la session Next le refuse)', async () => {
    const t = newHarness();
    const a = await seedUser(t, { email: 'a@test.dev' });
    await t.run(async (ctx) => ctx.db.patch(a, { suspendedAt: Date.now() }));
    const me = await t.withIdentity({ subject: a }).query(api.auth.currentUser, {});
    expect(me?.suspendedAt).toBeTypeOf('number');
  });

  it('auth.userByPhone : exige le secret serveur', async () => {
    const t = newHarness();
    const id = await seedUser(t, { phone: '+33633333333' });
    await expect(
      t.query(api.auth.userByPhone, { phone: '+33633333333' } as never),
    ).rejects.toThrow();
    await expect(
      t.query(api.auth.userByPhone, { phone: '+33633333333', secret: 'faux' }),
    ).rejects.toThrow('INVALID_WEBHOOK_SECRET');
    const found = await t.query(api.auth.userByPhone, {
      phone: '+33633333333',
      secret: WEBHOOK_SECRET,
    });
    expect(found?._id).toBe(id);
  });
});
