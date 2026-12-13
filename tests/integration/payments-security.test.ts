// @vitest-environment edge-runtime
/**
 * Lot B (SEC-001 phase 2, SEC-002, FON-002/SEC-003, SEC-012) : les fonctions
 * Convex de paiement exécutées pour de vrai (convex-test) — identité issue de
 * `ctx.auth`, réconciliation monotone, mock refusé, `checkoutUrl` validé.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import {
  newHarness,
  seedAdmin,
  seedEvent,
  seedPendingPayment,
  seedUser,
  WEBHOOK_SECRET,
  type Harness,
} from './utils/convex-harness';

const DAY = 24 * 60 * 60 * 1000;

let t: Harness;
let owner: Id<'users'>;
let stranger: Id<'users'>;
let eventId: Id<'events'>;

beforeEach(async () => {
  delete process.env.E2E_MODE;
  delete process.env.PAYMENTS_DRIVER;
  t = newHarness();
  owner = await seedUser(t, { email: 'owner@test.dev', fullName: 'Owner' });
  stranger = await seedUser(t, { email: 'stranger@test.dev', fullName: 'Stranger' });
  eventId = await seedEvent(t, owner);
});

afterEach(() => {
  delete process.env.E2E_MODE;
  delete process.env.PAYMENTS_DRIVER;
});

const asOwner = () => t.withIdentity({ subject: owner });
const asStranger = () => t.withIdentity({ subject: stranger });

function intentArgs(over: Record<string, unknown> = {}) {
  return {
    webhookSecret: WEBHOOK_SECRET,
    eventId,
    plan: 'premium' as const,
    currency: 'EUR' as const,
    amountMinor: 5900,
    provider: 'stripe' as const,
    providerSessionId: 'cs_intent_1',
    ...over,
  };
}

async function eventDoc() {
  return t.run(async (ctx) => ctx.db.get(eventId));
}

async function pay(plan: 'essential' | 'premium', sessionId: string) {
  await seedPendingPayment(t, {
    userId: owner,
    eventId,
    amountMinor: plan === 'premium' ? 5900 : 2900,
    sessionId,
    plan,
  });
  return confirm(sessionId);
}

function confirm(sessionId: string) {
  return t.mutation(api.payments.markSucceeded, {
    webhookSecret: WEBHOOK_SECRET,
    provider: 'stripe',
    providerSessionId: sessionId,
    providerEventId: `evt_${sessionId}`,
  });
}

describe('payments:recordIntent', () => {
  it('rejette un appel anonyme', async () => {
    await expect(t.mutation(api.payments.recordIntent, intentArgs())).rejects.toThrow(
      'UNAUTHENTICATED',
    );
  });

  it('rejette sans le secret serveur (jamais appelable depuis un navigateur)', async () => {
    await expect(
      asOwner().mutation(api.payments.recordIntent, intentArgs({ webhookSecret: 'faux' })),
    ).rejects.toThrow('INVALID_WEBHOOK_SECRET');
  });

  it('un autre utilisateur ne peut pas ouvrir un paiement sur cet event', async () => {
    await expect(asStranger().mutation(api.payments.recordIntent, intentArgs())).rejects.toThrow(
      'FORBIDDEN',
    );
  });

  it('un argument d’identité n’est plus accepté (l’identité vient de ctx.auth)', async () => {
    await expect(
      asOwner().mutation(api.payments.recordIntent, intentArgs({ userId: owner })),
    ).rejects.toThrow('Unexpected field `userId`');
  });

  it('le propriétaire ouvre un paiement, rattaché à son propre compte', async () => {
    const { id } = await asOwner().mutation(api.payments.recordIntent, intentArgs());
    const row = await t.run(async (ctx) => ctx.db.get(id));
    expect(row).toMatchObject({ userId: owner, plan: 'premium', status: 'pending' });
  });

  it('SEC-002 : refuse le provider « mock » hors mode test', async () => {
    await expect(
      asOwner().mutation(
        api.payments.recordIntent,
        intentArgs({ provider: 'mock', providerSessionId: 'mock_sess_x', amountMinor: 1 }),
      ),
    ).rejects.toThrow('MOCK_PAYMENTS_DISABLED');
  });

  it('SEC-002 : accepte « mock » seulement quand E2E_MODE=1', async () => {
    process.env.E2E_MODE = '1';
    await asOwner().mutation(
      api.payments.recordIntent,
      intentArgs({ provider: 'mock', providerSessionId: 'mock_sess_ok' }),
    );
  });

  it('FON-002 : refuse un paiement Essentiel sur un event déjà Premium', async () => {
    await pay('premium', 'cs_pre_a');
    await expect(
      asOwner().mutation(
        api.payments.recordIntent,
        intentArgs({ plan: 'essential', amountMinor: 2900, providerSessionId: 'cs_ess_late' }),
      ),
    ).rejects.toThrow('PLAN_NOT_AN_UPGRADE');
  });

  it('FON-002 : refuse de repayer le forfait que l’event a déjà', async () => {
    await pay('essential', 'cs_ess_a');
    await expect(
      asOwner().mutation(
        api.payments.recordIntent,
        intentArgs({ plan: 'essential', amountMinor: 2900, providerSessionId: 'cs_ess_again' }),
      ),
    ).rejects.toThrow('PLAN_NOT_AN_UPGRADE');
  });

  it('FON-009 : autorise Essentiel → Premium, au montant différentiel', async () => {
    await pay('essential', 'cs_ess_b');
    const { id } = await asOwner().mutation(
      api.payments.recordIntent,
      intentArgs({ amountMinor: 3000, providerSessionId: 'cs_pre_diff' }),
    );
    const row = await t.run(async (ctx) => ctx.db.get(id));
    expect(row?.amountMinor).toBe(3000);
  });

  it('refuse un montant nul ou négatif', async () => {
    await expect(
      asOwner().mutation(api.payments.recordIntent, intentArgs({ amountMinor: 0 })),
    ).rejects.toThrow('INVALID_AMOUNT');
  });
});

describe('payments:findBySession', () => {
  it('exige le secret serveur', async () => {
    await seedPendingPayment(t, { userId: owner, eventId, amountMinor: 5900, sessionId: 'cs_f1' });
    await expect(
      t.query(api.payments.findBySession, {
        webhookSecret: 'faux',
        provider: 'stripe',
        providerSessionId: 'cs_f1',
      }),
    ).rejects.toThrow('INVALID_WEBHOOK_SECRET');
    const row = await t.query(api.payments.findBySession, {
      webhookSecret: WEBHOOK_SECRET,
      provider: 'stripe',
      providerSessionId: 'cs_f1',
    });
    expect(row?.userId).toBe(owner);
  });
});

describe('payments:markSucceeded — réconciliation (FON-002 / SEC-003 / SEN-003)', () => {
  it('rejette un mauvais secret', async () => {
    await seedPendingPayment(t, { userId: owner, eventId, amountMinor: 5900, sessionId: 'cs_s1' });
    await expect(
      t.mutation(api.payments.markSucceeded, {
        webhookSecret: 'faux',
        provider: 'stripe',
        providerSessionId: 'cs_s1',
        providerEventId: 'e',
      }),
    ).rejects.toThrow('INVALID_WEBHOOK_SECRET');
  });

  it('le paiement débloque l’event : statut, forfait, date de paiement, galerie', async () => {
    const res = await pay('premium', 'cs_unlock');
    expect(res).toEqual({ ok: true, alreadyApplied: false });
    const ev = await eventDoc();
    expect(ev?.planTier).toBe('premium');
    expect(ev?.paidAt).toBeTypeOf('number');
    expect(ev?.galleryExpiresAt).toBe(ev!.eventDate + 365 * DAY);
    const payment = await t.run(async (ctx) =>
      ctx.db
        .query('payments')
        .withIndex('by_session', (q) =>
          q.eq('provider', 'stripe').eq('providerSessionId', 'cs_unlock'),
        )
        .first(),
    );
    expect(payment?.status).toBe('succeeded');
  });

  it('Essentiel : forfait posé mais AUCUNE galerie partagée (FON-011)', async () => {
    await pay('essential', 'cs_ess_nogal');
    const ev = await eventDoc();
    expect(ev?.planTier).toBe('essential');
    expect(ev?.galleryExpiresAt).toBeUndefined();
  });

  it('rejouer l’ancien paiement Essentiel ne rétrograde pas un Premium', async () => {
    await pay('essential', 'cs_ess_old');
    await pay('premium', 'cs_pre_new');
    const before = await eventDoc();
    const again = await confirm('cs_ess_old');
    expect(again).toEqual({ ok: true, alreadyApplied: true });
    const after = await eventDoc();
    expect(after?.planTier).toBe('premium');
    expect(after?.galleryExpiresAt).toBe(before?.galleryExpiresAt);
    expect(after?.galleryExpiresAt).toBe(after!.eventDate + 365 * DAY);
  });

  it('rejouer le forfait ne raccourcit pas la galerie 5 ans de l’upsell HD', async () => {
    await pay('premium', 'cs_pre_hd');
    await t.mutation(api.payments.applyPostEventUpsell, {
      webhookSecret: WEBHOOK_SECRET,
      eventId,
      requesterId: owner,
      provider: 'stripe',
      providerSessionId: 'cs_hd',
      amountMinor: 2900,
      currency: 'EUR',
    });
    const before = (await eventDoc())!.galleryExpiresAt!;
    expect(before).toBeGreaterThan((await eventDoc())!.eventDate + 4 * 365 * DAY);
    await confirm('cs_pre_hd');
    expect((await eventDoc())!.galleryExpiresAt).toBe(before);
  });

  it('Essentiel → Premium : le forfait monte et le premier paidAt est conservé', async () => {
    await pay('essential', 'cs_ess_up');
    const paidAt = (await eventDoc())!.paidAt;
    await pay('premium', 'cs_pre_up');
    const ev = await eventDoc();
    expect(ev?.planTier).toBe('premium');
    expect(ev?.paidAt).toBe(paidAt);
  });

  it('PAYMENT_NOT_FOUND pour une session inconnue', async () => {
    await expect(confirm('cs_inconnue')).rejects.toThrow('PAYMENT_NOT_FOUND');
  });

  it('SEC-002 : un paiement « mock » ne peut pas être confirmé hors mode test', async () => {
    await t.run(async (ctx) =>
      ctx.db.insert('payments', {
        userId: owner,
        eventId,
        kind: 'plan',
        plan: 'premium',
        currency: 'EUR',
        amountMinor: 1,
        provider: 'mock',
        providerSessionId: 'mock_sess_forged',
        status: 'pending',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }),
    );
    await expect(
      t.mutation(api.payments.markSucceeded, {
        webhookSecret: WEBHOOK_SECRET,
        provider: 'mock',
        providerSessionId: 'mock_sess_forged',
        providerEventId: 'e',
      }),
    ).rejects.toThrow('MOCK_PAYMENTS_DISABLED');
    expect((await eventDoc())?.planTier).toBeUndefined();
  });
});

describe('markSucceeded — mutants survivants de la revue senior (réconciliation)', () => {
  it('un event déjà cohérent n’est pas réécrit (pas de updatedAt parasite)', async () => {
    await pay('premium', 'cs_stable');
    const before = await eventDoc();
    await t.run(async (ctx) => ctx.db.patch(eventId, { updatedAt: 42 }));
    await confirm('cs_stable');
    expect((await eventDoc())?.updatedAt).toBe(42);
    expect(before?.planTier).toBe('premium');
  });

  it('un paidAt existant n’est jamais écrasé par la date du rejeu', async () => {
    await t.run(async (ctx) => ctx.db.patch(eventId, { planTier: 'premium', paidAt: 1_000 }));
    await seedPendingPayment(t, {
      userId: owner,
      eventId,
      amountMinor: 5900,
      sessionId: 'cs_paidat',
      plan: 'premium',
    });
    await confirm('cs_paidat');
    expect((await eventDoc())?.paidAt).toBe(1_000);
  });

  it('une galerie Prestige trop courte est remontée à J+365', async () => {
    await t.run(async (ctx) => {
      const ev = await ctx.db.get(eventId);
      await ctx.db.patch(eventId, {
        planTier: 'premium',
        paidAt: 5,
        galleryExpiresAt: ev!.eventDate + 7 * DAY,
      });
    });
    await seedPendingPayment(t, {
      userId: owner,
      eventId,
      amountMinor: 5900,
      sessionId: 'cs_short',
      plan: 'premium',
    });
    await confirm('cs_short');
    const ev = await eventDoc();
    expect(ev?.galleryExpiresAt).toBe(ev!.eventDate + 365 * DAY);
  });

  it('un event neuf sans paiement ne reçoit aucun forfait tant que rien n’est confirmé', async () => {
    await seedPendingPayment(t, {
      userId: owner,
      eventId,
      amountMinor: 2900,
      sessionId: 'cs_pending_only',
      plan: 'essential',
    });
    const ev = await eventDoc();
    expect(ev?.planTier).toBeUndefined();
    expect(ev?.paidAt).toBeUndefined();
  });

  it('le pendingPlanTier est levé à la confirmation', async () => {
    await t.run(async (ctx) => ctx.db.patch(eventId, { pendingPlanTier: 'premium' }));
    await pay('premium', 'cs_pending_tier');
    expect((await eventDoc())?.pendingPlanTier).toBeUndefined();
  });

  it('FON-011 : l’upload de galerie reste verrouillé pour un Essentiel fraîchement payé', async () => {
    const { galleryAccessFor } = await import('../../convex/lib/entitlements');
    await pay('essential', 'cs_ess_locked');
    const ev = (await eventDoc())!;
    expect(galleryAccessFor(ev, null)).toBe('locked');
    await pay('premium', 'cs_pre_open');
    expect(galleryAccessFor((await eventDoc())!, null)).toBe('open');
  });
});

describe('payments:listByEvent / overview / paymentsInvoice:getForInvoice', () => {
  it('listByEvent : anonyme rejeté, étranger FORBIDDEN, propriétaire OK', async () => {
    await expect(t.query(api.payments.listByEvent, { eventId })).rejects.toThrow('UNAUTHENTICATED');
    await expect(asStranger().query(api.payments.listByEvent, { eventId })).rejects.toThrow(
      'FORBIDDEN',
    );
    await expect(asStranger().query(api.payments.listByEvent, { eventId })).rejects.toThrow(
      'FORBIDDEN',
    );
    await pay('essential', 'cs_list');
    const rows = await asOwner().query(api.payments.listByEvent, { eventId });
    expect(rows).toHaveLength(1);
  });

  it('overview : anonyme rejeté, non-membre FORBIDDEN', async () => {
    const orgId = await t.run(async (ctx) =>
      ctx.db.insert('organizations', {
        ownerId: owner,
        name: 'Agence',
        slug: 'agence-x',
        subscriptionTier: 'business',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }),
    );
    await expect(t.query(api.payments.overview, { organizationId: orgId })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(
      asStranger().query(api.payments.overview, { organizationId: orgId }),
    ).rejects.toThrow('FORBIDDEN');
  });

  it('getForInvoice : anonyme rejeté, étranger FORBIDDEN, acheteur et admin OK', async () => {
    await pay('premium', 'cs_inv');
    const paymentId = (await asOwner().query(api.payments.listByEvent, { eventId }))[0]!._id;
    const admin = await seedAdmin(t);
    await expect(t.query(api.paymentsInvoice.getForInvoice, { paymentId })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(
      asStranger().query(api.paymentsInvoice.getForInvoice, { paymentId }),
    ).rejects.toThrow('FORBIDDEN');
    const mine = await asOwner().query(api.paymentsInvoice.getForInvoice, { paymentId });
    expect(mine.payment.userId).toBe(owner);
    const adminView = await t
      .withIdentity({ subject: admin })
      .query(api.paymentsInvoice.getForInvoice, { paymentId });
    expect(adminView.payment._id).toBe(paymentId);
  });
});

/* ------------------------------ Pro : agence ------------------------------ */

async function seedOrg(over: { tier?: 'starter' | 'business' | 'agency' } = {}) {
  return t.run(async (ctx) => {
    const now = Date.now();
    const organizationId = await ctx.db.insert('organizations', {
      ownerId: owner,
      name: 'Agence test',
      slug: `agence-${Math.random().toString(36).slice(2, 8)}`,
      subscriptionTier: over.tier ?? 'business',
      subscriptionStatus: 'active',
      stripeConnectAccountId: 'acct_test',
      stripeConnectChargesEnabled: true,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert('organizationMemberships', {
      organizationId,
      userId: owner,
      role: 'owner',
      status: 'active',
      invitedBy: owner,
      invitedAt: now,
      acceptedAt: now,
    });
    const orgEventId = await ctx.db.insert('events', {
      ownerId: owner,
      organizationId,
      slug: `org-${Math.random().toString(36).slice(2, 8)}`,
      title: 'Mariage agence',
      coupleNames: { partnerA: 'A', partnerB: 'B' },
      eventDate: now + 90 * DAY,
      timezone: 'Europe/Paris',
      status: 'active',
      maxGuests: 150,
      createdAt: now,
      updatedAt: now,
    });
    return { organizationId, orgEventId };
  });
}

describe('paygPurchases — lectures de l’agence', () => {
  it('anonyme rejeté, non-membre FORBIDDEN, propriétaire OK', async () => {
    const { organizationId } = await seedOrg();
    await expect(
      t.query(api.paygPurchases.getCreditsByOrganization, { organizationId }),
    ).rejects.toThrow('UNAUTHENTICATED');
    await expect(t.query(api.paygPurchases.listByOrganization, { organizationId })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(
      asStranger().query(api.paygPurchases.getCreditsByOrganization, {
        organizationId,
      }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(
      asStranger().query(api.paygPurchases.listByOrganization, {
        organizationId,
      }),
    ).rejects.toThrow('FORBIDDEN');
    expect(
      await asOwner().query(api.paygPurchases.getCreditsByOrganization, { organizationId }),
    ).toEqual({ credits: 0, nextExpiry: null });
  });

  it('markPurchase exige le secret serveur', async () => {
    const { organizationId } = await seedOrg();
    await expect(
      t.mutation(api.paygPurchases.markPurchase, {
        webhookSecret: 'faux',
        organizationId,
        requesterId: owner,
        stripeSessionId: 'cs_payg',
        amountMinor: 7900,
        currency: 'EUR',
      }),
    ).rejects.toThrow('INVALID_WEBHOOK_SECRET');
  });

  it('pack 12 : pose 12 crédits et ouvre la marque blanche 24 mois, une seule fois', async () => {
    const { organizationId } = await seedOrg();
    const args = {
      webhookSecret: WEBHOOK_SECRET,
      organizationId,
      requesterId: owner,
      pack: 'pack12' as const,
      stripeSessionId: 'cs_pack12',
      amountMinor: 89880,
      currency: 'EUR' as const,
    };
    await t.mutation(api.paygPurchases.markPurchase, args);
    // Webhook redélivré : rien n'est re-crédité.
    await t.mutation(api.paygPurchases.markPurchase, args);
    const org = await t.run(async (ctx) => ctx.db.get(organizationId));
    expect(org?.paygCredits).toBe(12);
    expect(org?.whiteLabelUntil).toBeGreaterThan(Date.now() + 23 * 30 * DAY);
  });

  it('pack 5 : pose 5 crédits sans marque blanche', async () => {
    const { organizationId } = await seedOrg();
    await t.mutation(api.paygPurchases.markPurchase, {
      webhookSecret: WEBHOOK_SECRET,
      organizationId,
      requesterId: owner,
      pack: 'pack5',
      stripeSessionId: 'cs_pack5',
      amountMinor: 41880,
      currency: 'EUR',
    });
    const org = await t.run(async (ctx) => ctx.db.get(organizationId));
    expect(org?.paygCredits).toBe(5);
    expect(org?.whiteLabelUntil).toBeUndefined();
  });
});

describe('budget — identité et checkoutUrl (SEC-012)', () => {
  async function seedLine() {
    const { organizationId, orgEventId } = await seedOrg();
    const lineId = await asOwner().mutation(api.budget.createLine, {
      eventId: orgEventId,
      category: 'Traiteur',
      label: 'Acompte',
      plannedMinor: 100000,
    });
    return { organizationId, orgEventId, lineId: lineId.id };
  }

  it('anonyme rejeté sur lecture et écriture', async () => {
    const { orgEventId, lineId } = await seedLine();
    await expect(t.query(api.budget.listByEvent, { eventId: orgEventId })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(
      t.mutation(api.budget.createLine, {
        eventId: orgEventId,
        category: 'x',
        label: 'x',
        plannedMinor: 1,
      }),
    ).rejects.toThrow('UNAUTHENTICATED');
    await expect(t.mutation(api.budget.removeLine, { lineId })).rejects.toThrow('UNAUTHENTICATED');
  });

  it('un autre utilisateur ne peut ni lire ni écrire, même en se faisant passer pour le propriétaire', async () => {
    const { orgEventId, lineId } = await seedLine();
    await expect(
      asStranger().query(api.budget.listByEvent, { eventId: orgEventId }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(asStranger().mutation(api.budget.removeLine, { lineId })).rejects.toThrow(
      'FORBIDDEN',
    );
    await expect(
      asStranger().mutation(api.budget.setEnvelope, {
        eventId: orgEventId,
        envelopeMinor: 5,
      }),
    ).rejects.toThrow('FORBIDDEN');
  });

  it('le propriétaire lit son budget', async () => {
    const { orgEventId } = await seedLine();
    const res = await asOwner().query(api.budget.listByEvent, { eventId: orgEventId });
    expect(res?.lines).toHaveLength(1);
  });

  it('attachOnlineSession : refuse une URL hors checkout.stripe.com', async () => {
    const { lineId } = await seedLine();
    const { id } = await asOwner().mutation(api.budget.createOnlinePaymentIntent, {
      lineId,
      amountMinor: 1000,
    });
    for (const bad of [
      'https://phishing.test/pay',
      'http://checkout.stripe.com/c/pay/x',
      'https://checkout.stripe.com.evil.test/c/pay/x',
      'javascript:alert(1)',
      'pas une url',
    ]) {
      await expect(
        asOwner().mutation(api.budget.attachOnlineSession, {
          paymentId: id,
          providerSessionId: 'cs_b',
          checkoutUrl: bad,
        }),
      ).rejects.toThrow('INVALID_CHECKOUT_URL');
    }
    await asOwner().mutation(api.budget.attachOnlineSession, {
      paymentId: id,
      providerSessionId: 'cs_b',
      checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_live_abc',
    });
  });

  it('webhooks budget : secret exigé', async () => {
    const { lineId } = await seedLine();
    const { id } = await asOwner().mutation(api.budget.createOnlinePaymentIntent, {
      lineId,
      amountMinor: 1000,
    });
    await expect(
      t.mutation(api.budget.markOnlinePaymentSucceeded, {
        webhookSecret: 'faux',
        paymentId: id,
        providerSessionId: 's',
        stripeConnectAccountId: 'acct_test',
      }),
    ).rejects.toThrow('INVALID_WEBHOOK_SECRET');
  });
});

describe('paymentLinks — identité et checkoutUrl (SEC-012)', () => {
  async function seedLink() {
    const { organizationId } = await seedOrg();
    const { id } = await asOwner().mutation(api.paymentLinks.createIntent, {
      organizationId,
      kind: 'free',
      amountMinor: 5000,
      description: 'Acompte photo',
    });
    return { organizationId, linkId: id };
  }

  it('createIntent : anonyme rejeté, étranger FORBIDDEN', async () => {
    const { organizationId } = await seedOrg();
    await expect(
      t.mutation(api.paymentLinks.createIntent, {
        organizationId,
        kind: 'free',
        amountMinor: 5000,
        description: 'x',
      }),
    ).rejects.toThrow('UNAUTHENTICATED');
    await expect(
      asStranger().mutation(api.paymentLinks.createIntent, {
        organizationId,
        kind: 'free',
        amountMinor: 5000,
        description: 'x',
      }),
    ).rejects.toThrow('FORBIDDEN');
  });

  it('listByOrg / remove : identité requise', async () => {
    const { organizationId, linkId } = await seedLink();
    await expect(t.query(api.paymentLinks.listByOrg, { organizationId })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(
      asStranger().mutation(api.paymentLinks.remove, { paymentLinkId: linkId }),
    ).rejects.toThrow('FORBIDDEN');
    expect(await asOwner().query(api.paymentLinks.listByOrg, { organizationId })).toHaveLength(1);
  });

  it('listForEvent : anonyme rejeté, étranger refusé', async () => {
    const { orgEventId } = await seedOrg();
    await expect(t.query(api.paymentLinks.listForEvent, { eventId: orgEventId })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(
      asStranger().query(api.paymentLinks.listForEvent, {
        eventId: orgEventId,
      }),
    ).rejects.toThrow();
  });

  it('attachSession : refuse une URL hors checkout.stripe.com', async () => {
    const { linkId } = await seedLink();
    await expect(
      asOwner().mutation(api.paymentLinks.attachSession, {
        paymentLinkId: linkId,
        providerSessionId: 'cs_l',
        checkoutUrl: 'https://phishing.test',
      }),
    ).rejects.toThrow('INVALID_CHECKOUT_URL');
    await asOwner().mutation(api.paymentLinks.attachSession, {
      paymentLinkId: linkId,
      providerSessionId: 'cs_l',
      checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_live_abc',
    });
  });

  it('webhooks : secret exigé', async () => {
    const { linkId } = await seedLink();
    await expect(
      t.mutation(api.paymentLinks.markSucceeded, {
        webhookSecret: 'faux',
        paymentLinkId: linkId,
        providerSessionId: 's',
        stripeConnectAccountId: 'acct_test',
      }),
    ).rejects.toThrow('INVALID_WEBHOOK_SECRET');
  });
});
