import { describe, expect, it } from 'vitest';
import {
  PRO_EXTRA_GUEST_BLOCK,
  PRO_EXTRA_GUEST_BLOCK_PRICES,
  PRO_GUESTS_INCLUDED,
  extraGuestsChargeMinor,
  isExtraGuestBlocks,
} from '@/lib/payments/subscriptions';
import { GUEST_CAP_PRO_EVENT, guestCapForEvent } from '../../../convex/lib/guestCap';
import { classifyProGuestsSession } from '@/lib/payments/drivers/stripe';

describe('dépassement invités pro', () => {
  it('0,20 € HT par invité : 10 € HT les 50, USD ≥ EUR', () => {
    expect(PRO_EXTRA_GUEST_BLOCK).toBe(50);
    expect(PRO_EXTRA_GUEST_BLOCK_PRICES.EUR / PRO_EXTRA_GUEST_BLOCK).toBe(20);
    expect(PRO_EXTRA_GUEST_BLOCK_PRICES.USD).toBeGreaterThanOrEqual(
      PRO_EXTRA_GUEST_BLOCK_PRICES.EUR * 1.08,
    );
  });

  it('TVA 20 % ajoutée en EUR, rien en USD', () => {
    expect(extraGuestsChargeMinor(2, 'EUR')).toBe(2400);
    expect(extraGuestsChargeMinor(2, 'USD')).toBe(2200);
  });

  it('blocs bornés de 1 à 20, entiers', () => {
    expect(isExtraGuestBlocks(1)).toBe(true);
    expect(isExtraGuestBlocks(20)).toBe(true);
    for (const bad of [0, 21, 1.5, -1, Number.NaN, '2'])
      expect(isExtraGuestBlocks(bad)).toBe(false);
  });

  it('plafond pro : 200 + places achetées, miroir app/Convex', () => {
    expect(PRO_GUESTS_INCLUDED).toBe(GUEST_CAP_PRO_EVENT);
    expect(guestCapForEvent({ organizationId: 'o' })).toBe(200);
    expect(guestCapForEvent({ organizationId: 'o', extraGuestSlots: 100 })).toBe(300);
    expect(guestCapForEvent({ organizationId: 'o', extraGuestSlots: -50 })).toBe(200);
    // Un forfait couple ne profite pas des places pro.
    expect(guestCapForEvent({ planTier: 'essential', extraGuestSlots: 500 })).toBe(120);
  });
});

describe('webhook — session de dépassement invités', () => {
  const base = {
    id: 'cs_1',
    currency: 'eur',
    amount_total: 2400,
    payment_status: 'paid' as const,
    metadata: {
      kind: 'pro-guests',
      blocks: '2',
      eventId: 'e1',
      organizationId: 'o1',
      requesterId: 'u1',
    },
  };

  it('montant exact et payé → événement', () => {
    expect(classifyProGuestsSession(base)).toMatchObject({
      kind: 'pro-guests.purchased',
      blocks: 2,
      eventId: 'e1',
      amountMinor: 2400,
      currency: 'EUR',
    });
  });

  it('montant différent du catalogue → ignoré', () => {
    expect(classifyProGuestsSession({ ...base, amount_total: 1200 })).toBeNull();
    expect(
      classifyProGuestsSession({ ...base, metadata: { ...base.metadata, blocks: '20' } }),
    ).toBeNull();
  });

  it('non payé, blocs invalides ou métadonnées manquantes → ignoré', () => {
    expect(classifyProGuestsSession({ ...base, payment_status: 'unpaid' })).toBeNull();
    expect(
      classifyProGuestsSession({ ...base, metadata: { ...base.metadata, blocks: '0' } }),
    ).toBeNull();
    expect(
      classifyProGuestsSession({ ...base, metadata: { ...base.metadata, eventId: '' } }),
    ).toBeNull();
  });
});
