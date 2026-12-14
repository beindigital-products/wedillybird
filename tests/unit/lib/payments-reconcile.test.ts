import { describe, expect, it } from 'vitest';
import {
  GALLERY_RETENTION_DAYS,
  MS_PER_DAY,
  POST_EVENT_UPSELL_RETENTION_DAYS,
  computeEventReconciliation,
} from '../../../convex/lib/eventPlan';

/**
 * Ces tests portent sur la fonction que `convex/payments.ts:markSucceeded`
 * exécute réellement (il n'existe plus de copie dans `lib/`, cf. SEN-003).
 * Règle (FON-002) : un forfait ne régresse jamais par réconciliation.
 */
const NOW = Date.parse('2026-04-27T10:00:00Z');
const EVENT_DATE = Date.parse('2026-06-15T12:00:00Z');
const PREMIUM_EXPIRES = EVENT_DATE + 365 * MS_PER_DAY;
const HD_EXPIRES = EVENT_DATE + POST_EVENT_UPSELL_RETENTION_DAYS * MS_PER_DAY;

describe('computeEventReconciliation', () => {
  it('Essentiel (FON-011) : pose le forfait et la date de paiement, aucune galerie', () => {
    const patch = computeEventReconciliation({
      event: { eventDate: EVENT_DATE },
      payment: { plan: 'essential' },
      now: NOW,
    });
    expect(patch).toEqual({ planTier: 'essential', paidAt: NOW, galleryExpiresAt: undefined });
    expect(GALLERY_RETENTION_DAYS.essential).toBe(0);
  });

  it('Prestige : galerie = date de l’événement + 365 jours', () => {
    const patch = computeEventReconciliation({
      event: { eventDate: EVENT_DATE },
      payment: { plan: 'premium' },
      now: NOW,
    });
    expect(patch).toEqual({
      planTier: 'premium',
      paidAt: NOW,
      galleryExpiresAt: PREMIUM_EXPIRES,
    });
  });

  it('répare un Premium dont paidAt et galleryExpiresAt manquent', () => {
    const patch = computeEventReconciliation({
      event: { planTier: 'premium', eventDate: EVENT_DATE },
      payment: { plan: 'premium' },
      now: NOW,
    });
    expect(patch).toEqual({
      planTier: 'premium',
      paidAt: NOW,
      galleryExpiresAt: PREMIUM_EXPIRES,
    });
  });

  it('renvoie null quand un Premium est déjà cohérent', () => {
    expect(
      computeEventReconciliation({
        event: {
          planTier: 'premium',
          paidAt: NOW - 60_000,
          galleryExpiresAt: PREMIUM_EXPIRES,
          eventDate: EVENT_DATE,
        },
        payment: { plan: 'premium' },
        now: NOW,
      }),
    ).toBeNull();
  });

  it('renvoie null quand un Essentiel est déjà cohérent (sans galerie)', () => {
    expect(
      computeEventReconciliation({
        event: { planTier: 'essential', paidAt: NOW - 1_000, eventDate: EVENT_DATE },
        payment: { plan: 'essential' },
        now: NOW,
      }),
    ).toBeNull();
  });

  it('ne rétrograde JAMAIS un Premium quand on rejoue le paiement Essentiel (FON-002)', () => {
    const patch = computeEventReconciliation({
      event: {
        planTier: 'premium',
        paidAt: NOW - 10_000,
        galleryExpiresAt: PREMIUM_EXPIRES,
        eventDate: EVENT_DATE,
      },
      payment: { plan: 'essential' },
      now: NOW,
    });
    expect(patch).toBeNull();
  });

  it('un Premium dont la galerie est plus courte que prévu est remonté, pas l’inverse', () => {
    const patch = computeEventReconciliation({
      event: {
        planTier: 'premium',
        paidAt: NOW - 10_000,
        galleryExpiresAt: EVENT_DATE + 7 * MS_PER_DAY,
        eventDate: EVENT_DATE,
      },
      payment: { plan: 'premium' },
      now: NOW,
    });
    expect(patch?.galleryExpiresAt).toBe(PREMIUM_EXPIRES);
  });

  it('conserve la galerie 5 ans de l’upsell HD quand on rejoue le forfait', () => {
    const patch = computeEventReconciliation({
      event: {
        planTier: 'premium',
        paidAt: NOW - 10_000,
        galleryExpiresAt: HD_EXPIRES,
        eventDate: EVENT_DATE,
      },
      payment: { plan: 'premium' },
      now: NOW,
    });
    expect(patch).toBeNull();
  });

  it('passer Essentiel → Premium monte le forfait et ouvre la galerie, paidAt conservé', () => {
    const paidAt = NOW - 5 * MS_PER_DAY;
    const patch = computeEventReconciliation({
      event: { planTier: 'essential', paidAt, eventDate: EVENT_DATE },
      payment: { plan: 'premium' },
      now: NOW,
    });
    expect(patch).toEqual({
      planTier: 'premium',
      paidAt,
      galleryExpiresAt: PREMIUM_EXPIRES,
    });
  });

  it('conserve une galerie héritée d’un ancien Essentiel (pas de retrait rétroactif)', () => {
    const legacy = EVENT_DATE + 30 * MS_PER_DAY;
    expect(
      computeEventReconciliation({
        event: {
          planTier: 'essential',
          paidAt: NOW - 1_000,
          galleryExpiresAt: legacy,
          eventDate: EVENT_DATE,
        },
        payment: { plan: 'essential' },
        now: NOW,
      }),
    ).toBeNull();
  });

  it('préserve paidAt au lieu de l’écraser par now', () => {
    const t0 = NOW - 7 * MS_PER_DAY;
    const patch = computeEventReconciliation({
      event: { planTier: 'premium', paidAt: t0, eventDate: EVENT_DATE },
      payment: { plan: 'premium' },
      now: NOW,
    });
    expect(patch?.paidAt).toBe(t0);
  });
});
