import { describe, expect, it } from 'vitest';
import {
  ALERT_MIN_INTERVAL_MS,
  ALERT_QUOTA,
  alertQuotaForEvent,
  gateAlert,
} from '../../../convex/lib/guestAlertPolicy';

const now = 10 * ALERT_MIN_INTERVAL_MS;

describe('alertQuotaForEvent', () => {
  it('suit la formule, planner = 2, Essentiel = email seulement', () => {
    expect(alertQuotaForEvent({})).toBe(0);
    expect(alertQuotaForEvent({ planTier: 'essential' })).toBe(ALERT_QUOTA.essential);
    expect(alertQuotaForEvent({ planTier: 'signature' })).toBe(2);
    expect(alertQuotaForEvent({ planTier: 'premium' })).toBe(3);
    expect(alertQuotaForEvent({ organizationId: 'org1', planTier: 'premium' })).toBe(2);
  });
});

describe('gateAlert', () => {
  const sig = { planTier: 'signature' as const };
  it('première alerte: payante dans le quota', () => {
    expect(gateAlert({ event: sig, kind: 'seating', previous: [], now })).toEqual({
      ok: true,
      paid: true,
    });
  });
  it('quota épuisé: part par email (paid false)', () => {
    const previous = [
      { kind: 'seating' as const, sentAt: now - 5 * ALERT_MIN_INTERVAL_MS, paid: true },
      { kind: 'announcement' as const, sentAt: now - 4 * ALERT_MIN_INTERVAL_MS, paid: true },
    ];
    expect(gateAlert({ event: sig, kind: 'announcement', previous, now })).toEqual({
      ok: true,
      paid: false,
    });
  });
  it('Essentiel: toujours email', () => {
    expect(
      gateAlert({ event: { planTier: 'essential' }, kind: 'seating', previous: [], now }),
    ).toEqual({ ok: true, paid: false });
  });
  it('refuse une alerte du même type dans les 24 h', () => {
    const previous = [{ kind: 'seating' as const, sentAt: now - 1000, paid: true }];
    const res = gateAlert({ event: sig, kind: 'seating', previous, now });
    expect(res).toEqual({
      ok: false,
      reason: 'TOO_SOON',
      nextAllowedAt: now - 1000 + ALERT_MIN_INTERVAL_MS,
    });
    // un autre type reste permis
    expect(gateAlert({ event: sig, kind: 'announcement', previous, now }).ok).toBe(true);
  });
});
