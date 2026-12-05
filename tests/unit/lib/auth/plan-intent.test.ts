import { describe, expect, it } from 'vitest';
import {
  intentDestination,
  intentOnboardingPath,
  intentToQuery,
  parsePlanIntent,
} from '@/lib/auth/plan-intent';
import { safeNextPath } from '@/lib/auth/safe-next';

describe('parsePlanIntent', () => {
  it('reconnaît un forfait particulier', () => {
    expect(parsePlanIntent('premium', undefined)).toEqual({ kind: 'consumer', plan: 'premium' });
    expect(parsePlanIntent(' essential ', 'monthly')).toEqual({
      kind: 'consumer',
      plan: 'essential',
    });
  });

  it('reconnaît un forfait pro, avec ou sans facturation', () => {
    expect(parsePlanIntent('business', 'annual')).toEqual({
      kind: 'pro',
      plan: 'business',
      billing: 'annual',
    });
    expect(parsePlanIntent('payg', undefined)).toEqual({ kind: 'pro', plan: 'payg' });
    expect(parsePlanIntent('starter', 'weekly')).toEqual({ kind: 'pro', plan: 'starter' });
  });

  it('rejette tout le reste (valeur inconnue, vide, forgée)', () => {
    for (const raw of [undefined, null, '', 'free', 'PREMIUM', '../x', 'premium&x=1']) {
      expect(parsePlanIntent(raw as string | undefined, undefined)).toBeNull();
    }
  });
});

describe('intentToQuery / intentOnboardingPath', () => {
  it('sérialise le forfait et la facturation', () => {
    expect(intentToQuery({ kind: 'pro', plan: 'starter', billing: 'monthly' })).toBe(
      'plan=starter&billing=monthly',
    );
    expect(intentToQuery({ kind: 'consumer', plan: 'premium' })).toBe('plan=premium');
  });

  it('produit un chemin accepté par safeNextPath (pas de redirection ouverte)', () => {
    const path = intentOnboardingPath({ kind: 'pro', plan: 'agency', billing: 'annual' });
    expect(path).toBe('/onboarding?plan=agency&billing=annual');
    expect(safeNextPath(path)).toBe(path);
  });
});

describe('intentDestination', () => {
  it('particulier : /dashboard devient la création d’événement avec le forfait', () => {
    expect(intentDestination({ kind: 'consumer', plan: 'premium' }, '/dashboard')).toBe(
      '/events/new?plan=premium',
    );
  });

  it('pro : /pro/onboarding garde le forfait', () => {
    expect(
      intentDestination({ kind: 'pro', plan: 'business', billing: 'monthly' }, '/pro/onboarding'),
    ).toBe('/pro/onboarding?plan=business&billing=monthly');
  });

  it('ne change rien quand l’intention ne correspond pas à la destination', () => {
    expect(intentDestination({ kind: 'pro', plan: 'business' }, '/dashboard')).toBe('/dashboard');
    expect(intentDestination({ kind: 'consumer', plan: 'premium' }, '/admin')).toBe('/admin');
    expect(intentDestination(null, '/dashboard')).toBe('/dashboard');
  });
});
