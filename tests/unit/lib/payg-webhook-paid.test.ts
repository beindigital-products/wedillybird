import { beforeAll, describe, expect, it } from 'vitest';
import Stripe from 'stripe';
import { verifyAndParseSubscriptionWebhook } from '../../../lib/payments/drivers/stripe';

/**
 * Crédits pro : seul un Checkout réellement ENCAISSÉ crédite l'agence. Une
 * session `completed` mais `unpaid` (moyen de paiement différé) n'ouvre rien ;
 * le dépassement invités passe par le même webhook signé.
 */
const SECRET = 'whsec_payg_paid_test';

beforeAll(() => {
  process.env.STRIPE_SECRET_KEY = 'sk_test_dummy_no_network';
  process.env.STRIPE_WEBHOOK_SECRET = SECRET;
});

function signed(session: Record<string, unknown>) {
  const stripe = new Stripe('sk_test_dummy_no_network');
  const payload = JSON.stringify({
    id: 'evt_1',
    object: 'event',
    type: 'checkout.session.completed',
    data: { object: { object: 'checkout.session', ...session } },
  });
  return { payload, header: stripe.webhooks.generateTestHeaderString({ payload, secret: SECRET }) };
}

const payg = {
  id: 'cs_payg',
  currency: 'eur',
  amount_total: 41880,
  metadata: { kind: 'payg', pack: 'pack5', organizationId: 'o1', requesterId: 'u1' },
};

describe('webhook crédits pro', () => {
  it('payé → crédits du pack', async () => {
    const { payload, header } = signed({ ...payg, payment_status: 'paid' });
    await expect(verifyAndParseSubscriptionWebhook(payload, header)).resolves.toMatchObject({
      kind: 'payg.purchased',
      pack: 'pack5',
      stripeSessionId: 'cs_payg',
    });
  });

  it('pas encore payé → rien', async () => {
    const { payload, header } = signed({ ...payg, payment_status: 'unpaid' });
    await expect(verifyAndParseSubscriptionWebhook(payload, header)).resolves.toBeNull();
  });

  it('pack inconnu dans les métadonnées → 1 crédit, jamais plus', async () => {
    const { payload, header } = signed({
      ...payg,
      payment_status: 'paid',
      metadata: { ...payg.metadata, pack: 'pack999' },
    });
    await expect(verifyAndParseSubscriptionWebhook(payload, header)).resolves.toMatchObject({
      pack: 'single',
    });
  });

  it('dépassement invités au bon montant → événement dédié', async () => {
    const { payload, header } = signed({
      id: 'cs_g',
      currency: 'eur',
      amount_total: 1200,
      payment_status: 'paid',
      metadata: {
        kind: 'pro-guests',
        blocks: '1',
        eventId: 'e1',
        organizationId: 'o1',
        requesterId: 'u1',
      },
    });
    await expect(verifyAndParseSubscriptionWebhook(payload, header)).resolves.toMatchObject({
      kind: 'pro-guests.purchased',
      blocks: 1,
    });
  });
});
