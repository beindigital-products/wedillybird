import { describe, expect, it } from 'vitest';
import {
  CREDIT_ACCESS_AFTER_WEDDING_MS,
  CREDIT_VALIDITY_MS,
  effectiveProTierFor,
  nextCreditAccessUntil,
  orgHasWhiteLabel,
  orgTierAtLeast,
  seatLimitForOrg,
  studioActive,
  studioYearStart,
  vendorCapForOrg,
  whiteLabelApplied,
} from '../../../convex/lib/proOffer';
import { decidePublishGate } from '../../../convex/events';
import type { Id } from '../../../convex/_generated/dataModel';

const NOW = 1_800_000_000_000;
const DAY = 24 * 60 * 60 * 1000;
const ORG = 'org_1' as Id<'organizations'>;

describe('palier effectif par formule (grille v3)', () => {
  it('crédits → outils planner (business), sans Studio', () => {
    expect(effectiveProTierFor({ paygCredits: 1 }, NOW)).toBe('business');
    expect(effectiveProTierFor({ creditAccessUntil: NOW + DAY }, NOW)).toBe('business');
    expect(orgTierAtLeast({ paygCredits: 3 }, 'agency', NOW)).toBe(false);
  });

  it('Studio actif → agency ; Studio résilié → plus rien', () => {
    expect(
      effectiveProTierFor({ subscriptionTier: 'agency', subscriptionStatus: 'active' }, NOW),
    ).toBe('agency');
    expect(
      effectiveProTierFor({ subscriptionTier: 'agency', subscriptionStatus: 'canceled' }, NOW),
    ).toBeNull();
    expect(studioActive({ subscriptionTier: 'agency', subscriptionStatus: 'past_due' }, NOW)).toBe(
      false,
    );
  });

  it('compte offert Studio → agency tant qu’il court', () => {
    const comp = { tier: 'agency' as const, expiresAt: NOW + DAY };
    expect(effectiveProTierFor({ compedSubscription: comp }, NOW)).toBe('agency');
    expect(effectiveProTierFor({ compedSubscription: comp }, NOW + 2 * DAY)).toBeNull();
  });

  it('rien → null (back-office verrouillé)', () => {
    expect(effectiveProTierFor({}, NOW)).toBeNull();
    expect(effectiveProTierFor(null, NOW)).toBeNull();
    expect(effectiveProTierFor({ creditAccessUntil: NOW - 1 }, NOW)).toBeNull();
  });
});

describe('marque blanche', () => {
  it('droit : Studio actif ou pack 12 en cours', () => {
    expect(orgHasWhiteLabel({ whiteLabelUntil: NOW + 1 }, NOW)).toBe(true);
    expect(orgHasWhiteLabel({ whiteLabelUntil: NOW }, NOW)).toBe(false);
    expect(orgHasWhiteLabel({ paygCredits: 5 }, NOW)).toBe(false);
  });

  it('appliquée seulement si droit ET choix du planner', () => {
    expect(whiteLabelApplied({ whiteLabelFull: true, whiteLabelUntil: NOW + 1 }, NOW)).toBe(true);
    expect(whiteLabelApplied({ whiteLabelFull: false, whiteLabelUntil: NOW + 1 }, NOW)).toBe(false);
    // Le choix reste écrit après la fin du pack 12 : la mention revient seule.
    expect(whiteLabelApplied({ whiteLabelFull: true, whiteLabelUntil: NOW - 1 }, NOW)).toBe(false);
  });
});

describe('équipe et annuaire', () => {
  it('sièges : crédits 3, pack 12 6, Studio illimité, rien 2', () => {
    expect(seatLimitForOrg({ paygCredits: 1 }, NOW)).toBe(3);
    expect(seatLimitForOrg({ whiteLabelUntil: NOW + 1, paygCredits: 12 }, NOW)).toBe(6);
    expect(
      seatLimitForOrg({ subscriptionTier: 'agency', subscriptionStatus: 'active' }, NOW),
    ).toBeNull();
    expect(seatLimitForOrg({}, NOW)).toBe(2);
  });

  it('annuaire prestataires illimité pour toute formule payante', () => {
    expect(vendorCapForOrg({ paygCredits: 1 }, NOW)).toBeNull();
    expect(vendorCapForOrg({}, NOW)).toBe(25);
  });
});

describe('dates', () => {
  it('accès après crédit : 12 mois après le mariage, jamais raccourci', () => {
    const date = NOW + 100 * DAY;
    expect(nextCreditAccessUntil(undefined, date, NOW)).toBe(date + CREDIT_ACCESS_AFTER_WEDDING_MS);
    expect(nextCreditAccessUntil(NOW + 1000 * DAY, date, NOW)).toBe(NOW + 1000 * DAY);
    // Mariage passé : 12 mois à partir d'aujourd'hui.
    expect(nextCreditAccessUntil(undefined, NOW - DAY, NOW)).toBe(
      NOW + CREDIT_ACCESS_AFTER_WEDDING_MS,
    );
  });

  it('année Studio : 365 jours avant la fin de période, sinon les 365 derniers jours', () => {
    expect(studioYearStart({ subscriptionPeriodEnd: NOW + 10 * DAY }, NOW)).toBe(NOW - 355 * DAY);
    expect(studioYearStart({}, NOW)).toBe(NOW - 365 * DAY);
  });
});

describe('decidePublishGate — couverture grille v3', () => {
  const active = { subscriptionStatus: 'active' as const, paygCredits: 0 };

  it('mariage déjà payé : republication gratuite, même sans crédit', () => {
    expect(
      decidePublishGate({
        event: { organizationId: ORG, alreadyCovered: true },
        organization: { paygCredits: 0 },
      }),
    ).toEqual({ ok: true, consumeCredit: false, coverage: 'existing' });
  });

  it('le quota simultané s’applique aussi à une republication sous abonnement', () => {
    expect(
      decidePublishGate({
        event: { organizationId: ORG, alreadyCovered: true },
        organization: active,
        activeEventsQuota: 5,
        activeEventCount: 5,
      }),
    ).toEqual({ ok: false, error: 'EVENT_QUOTA_EXCEEDED' });
  });

  it('Studio sous les 30 : couvert par l’abonnement', () => {
    expect(
      decidePublishGate({
        event: { organizationId: ORG },
        organization: active,
        studioFairUse: { used: 29, limit: 30 },
      }),
    ).toEqual({ ok: true, consumeCredit: false, coverage: 'subscription' });
  });

  it('Studio à 30 : un crédit, sinon refus', () => {
    expect(
      decidePublishGate({
        event: { organizationId: ORG },
        organization: { ...active, paygCredits: 2 },
        studioFairUse: { used: 30, limit: 30 },
      }),
    ).toEqual({ ok: true, consumeCredit: true, nextCredits: 1, coverage: 'credit' });
    expect(
      decidePublishGate({
        event: { organizationId: ORG },
        organization: active,
        studioFairUse: { used: 30, limit: 30 },
      }),
    ).toEqual({ ok: false, error: 'STUDIO_FAIR_USE_REACHED' });
  });

  it('crédit : couverture « credit »', () => {
    expect(
      decidePublishGate({ event: { organizationId: ORG }, organization: { paygCredits: 1 } }),
    ).toEqual({ ok: true, consumeCredit: true, nextCredits: 0, coverage: 'credit' });
  });
});
