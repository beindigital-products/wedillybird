import { describe, expect, it } from 'vitest';
import { proPlanKind, seatLimitForOrg } from '@/lib/payments/entitlements';

const NOW = Date.UTC(2026, 11, 25, 12, 0, 0);
const DAY = 24 * 60 * 60 * 1000;

describe('proPlanKind — quelle consommation afficher', () => {
  it('crédits : pas de quotas mensuels d’ancien abonnement', () => {
    expect(proPlanKind({ paygCredits: 4 }, NOW)).toBe('credits');
    // Dernier crédit publié : l'accès court encore.
    expect(proPlanKind({ paygCredits: 0, creditAccessUntil: NOW + DAY }, NOW)).toBe('credits');
  });

  it('crédits achetés après un ancien Business résilié : crédits, pas Business', () => {
    expect(
      proPlanKind(
        { subscriptionTier: 'business', subscriptionStatus: 'canceled', paygCredits: 1 },
        NOW,
      ),
    ).toBe('credits');
  });

  it('Studio actif : studio ; compte offert Studio aussi', () => {
    expect(proPlanKind({ subscriptionTier: 'agency', subscriptionStatus: 'active' }, NOW)).toBe(
      'studio',
    );
    expect(
      proPlanKind(
        {
          subscriptionTier: 'agency',
          compedSubscription: { tier: 'agency', expiresAt: NOW + DAY },
        },
        NOW,
      ),
    ).toBe('studio');
  });

  it('ancien abonnement Starter/Business en cours : legacy (quotas mensuels)', () => {
    expect(proPlanKind({ subscriptionTier: 'starter', subscriptionStatus: 'active' }, NOW)).toBe(
      'legacy',
    );
    expect(proPlanKind({ subscriptionTier: 'business', subscriptionStatus: 'trialing' }, NOW)).toBe(
      'legacy',
    );
  });

  it('rien ne couvre : none', () => {
    expect(proPlanKind({}, NOW)).toBe('none');
    expect(proPlanKind(null, NOW)).toBe('none');
    expect(proPlanKind({ paygCredits: 0, creditAccessUntil: NOW - 1 }, NOW)).toBe('none');
  });

  it('sièges : 3 en crédits, 6 en pack 12, illimité en Studio', () => {
    expect(seatLimitForOrg({ paygCredits: 1 }, NOW)).toBe(3);
    expect(seatLimitForOrg({ paygCredits: 1, whiteLabelUntil: NOW + DAY }, NOW)).toBe(6);
    expect(seatLimitForOrg({ subscriptionTier: 'agency', subscriptionStatus: 'active' }, NOW)).toBe(
      null,
    );
  });
});
