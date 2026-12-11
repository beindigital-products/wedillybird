import { describe, expect, it } from 'vitest';
import {
  guestCapForEvent,
  GUEST_CAP_ESSENTIAL,
  GUEST_CAP_PREMIUM,
  GUEST_CAP_PRO_EVENT,
  GUEST_CAP_SIGNATURE,
} from '../../../convex/lib/guestCap';

/** FON2-001 — le plafond suit le forfait PAYÉ, jamais le forfait seulement choisi. */
describe('guestCapForEvent', () => {
  it('grille v3 : Essentiel 120, Signature 250, Prestige 400, mariage d’agence 200', () => {
    expect(GUEST_CAP_ESSENTIAL).toBe(120);
    expect(GUEST_CAP_SIGNATURE).toBe(250);
    expect(GUEST_CAP_PREMIUM).toBe(400);
    expect(GUEST_CAP_PRO_EVENT).toBe(200);
  });

  it('Essentiel payé avec pendingPlanTier premium ⇒ plafond Essentiel', () => {
    expect(guestCapForEvent({ planTier: 'essential', pendingPlanTier: 'premium' })).toBe(
      GUEST_CAP_ESSENTIAL,
    );
  });

  it('Signature payé ⇒ plafond Signature', () => {
    expect(guestCapForEvent({ planTier: 'signature', pendingPlanTier: 'premium' })).toBe(
      GUEST_CAP_SIGNATURE,
    );
  });

  it('Prestige payé avec pendingPlanTier essential ⇒ plafond Prestige', () => {
    expect(guestCapForEvent({ planTier: 'premium', pendingPlanTier: 'essential' })).toBe(
      GUEST_CAP_PREMIUM,
    );
  });

  it('Essentiel payé rattaché à une organisation ⇒ le forfait payé prime', () => {
    expect(guestCapForEvent({ planTier: 'essential', organizationId: 'org_1' })).toBe(120);
  });

  it('rien de payé : forfait choisi, sinon Essentiel ; event d’agence 200', () => {
    expect(guestCapForEvent({ pendingPlanTier: 'premium' })).toBe(400);
    expect(guestCapForEvent({ pendingPlanTier: 'signature' })).toBe(250);
    expect(guestCapForEvent({})).toBe(120);
    expect(guestCapForEvent({ organizationId: 'org_1', pendingPlanTier: 'premium' })).toBe(
      GUEST_CAP_PRO_EVENT,
    );
  });
});
