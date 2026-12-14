import { describe, expect, it } from 'vitest';
import { PRO_CREDIT_PACKS, PRO_CREDIT_PACK_ORDER } from '@/lib/payments/subscriptions';
import {
  CREDIT_PACK_GRANTS,
  nextWhiteLabelUntil,
  orgHasWhiteLabel,
} from '../../../convex/lib/creditPacks';

const MONTH = 30 * 24 * 60 * 60 * 1000;

describe('packs de crédits — miroir Convex', () => {
  it('pose les mêmes crédits et la même marque blanche que le catalogue', () => {
    for (const pack of PRO_CREDIT_PACK_ORDER) {
      expect(CREDIT_PACK_GRANTS[pack]).toEqual({
        credits: PRO_CREDIT_PACKS[pack].credits,
        whiteLabelMonths: PRO_CREDIT_PACKS[pack].whiteLabelMonths,
      });
    }
  });
});

describe('nextWhiteLabelUntil', () => {
  const now = 1_000_000_000_000;
  it('part de maintenant quand rien ne court', () => {
    expect(nextWhiteLabelUntil(undefined, 24, now)).toBe(now + 24 * MONTH);
  });
  it('prolonge une échéance encore active', () => {
    expect(nextWhiteLabelUntil(now + MONTH, 24, now)).toBe(now + 25 * MONTH);
  });
  it('ne change rien sans marque blanche dans le pack', () => {
    expect(nextWhiteLabelUntil(undefined, 0, now)).toBeUndefined();
  });
});

describe('orgHasWhiteLabel', () => {
  it('Studio (agency) actif ou pack 12 en cours', () => {
    expect(orgHasWhiteLabel({ subscriptionTier: 'agency', subscriptionStatus: 'active' }, 0)).toBe(
      true,
    );
    // Studio résilié : le tier reste écrit, le droit tombe.
    expect(
      orgHasWhiteLabel({ subscriptionTier: 'agency', subscriptionStatus: 'canceled' }, 0),
    ).toBe(false);
    expect(orgHasWhiteLabel({ whiteLabelUntil: 10 }, 5)).toBe(true);
    expect(orgHasWhiteLabel({ whiteLabelUntil: 10 }, 20)).toBe(false);
    expect(orgHasWhiteLabel({ subscriptionTier: 'business' }, 0)).toBe(false);
  });
});
