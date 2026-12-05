import { describe, expect, it } from 'vitest';
import {
  guestCapForEvent,
  GUEST_CAP_ESSENTIAL,
  GUEST_CAP_PREMIUM,
  GUEST_CAP_PRO_EVENT,
} from '../../../convex/lib/guestCap';

/** FON2-001 — le plafond suit le forfait PAYÉ, jamais le forfait seulement choisi. */
describe('guestCapForEvent', () => {
  it('Essentiel payé avec pendingPlanTier premium ⇒ plafond 100', () => {
    expect(guestCapForEvent({ planTier: 'essential', pendingPlanTier: 'premium' })).toBe(
      GUEST_CAP_ESSENTIAL,
    );
    expect(GUEST_CAP_ESSENTIAL).toBe(100);
  });

  it('Premium payé avec pendingPlanTier essential ⇒ plafond 250', () => {
    expect(guestCapForEvent({ planTier: 'premium', pendingPlanTier: 'essential' })).toBe(
      GUEST_CAP_PREMIUM,
    );
  });

  it('Essentiel payé rattaché à une organisation ⇒ le forfait payé prime (100)', () => {
    expect(guestCapForEvent({ planTier: 'essential', organizationId: 'org_1' })).toBe(100);
  });

  it('rien de payé : forfait choisi (premium 250), sinon 100 ; event d’agence 150', () => {
    expect(guestCapForEvent({ pendingPlanTier: 'premium' })).toBe(250);
    expect(guestCapForEvent({})).toBe(100);
    expect(guestCapForEvent({ organizationId: 'org_1', pendingPlanTier: 'premium' })).toBe(
      GUEST_CAP_PRO_EVENT,
    );
  });
});
