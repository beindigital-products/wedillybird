import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * SEC2-001 / INT2-004 — actions de facturation pro : garde owner/admin côté
 * serveur (via `billingContext`), jamais d'appel Stripe pour un autre rôle, et
 * toute erreur Stripe devient une redirection avec un code traduisible (pas de
 * page 500).
 */
const queryMock = vi.fn();
const getSessionMock = vi.fn();
const createSubscriptionCheckoutMock = vi.fn();
const createPaygCheckoutMock = vi.fn();
const openCustomerPortalMock = vi.fn();

vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ host: 'localhost:3000', 'x-forwarded-proto': 'http' }),
}));
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSessionMock() }));
vi.mock('@/lib/auth/convex-server', () => ({
  getAuthedConvexClient: () => ({ query: queryMock }),
  convexApi: {
    myOrganization: 'organizations:myOrganization',
    billingContext: 'organizations:billingContext',
    getUserById: 'users:getById',
  },
}));
vi.mock('@/lib/payments/drivers/stripe', () => ({
  createSubscriptionCheckout: (...a: unknown[]) => createSubscriptionCheckoutMock(...a),
  createPaygCheckout: (...a: unknown[]) => createPaygCheckoutMock(...a),
  openCustomerPortal: (...a: unknown[]) => openCustomerPortalMock(...a),
}));

const CTX = {
  organizationId: 'org_1',
  name: 'Agence',
  stripeCustomerId: 'cus_1',
  stripeConnectAccountId: null,
  myRole: 'owner',
};

function wire(billingCtx: 'ok' | 'forbidden' | 'none') {
  queryMock.mockImplementation(async (ref: string) => {
    if (ref === 'organizations:billingContext') {
      if (billingCtx === 'forbidden')
        throw new Error('[Request ID: x] Server Error Uncaught Error: FORBIDDEN');
      if (billingCtx === 'none') return null;
      return CTX;
    }
    if (ref === 'users:getById') return { email: 'a@b.fr' };
    return null;
  });
}

async function run(fn: () => Promise<unknown>): Promise<string> {
  try {
    await fn();
  } catch (e) {
    return (e as Error).message;
  }
  return 'NO_REDIRECT';
}

function subscribeForm() {
  const f = new FormData();
  f.set('tier', 'agency');
  f.set('billing', 'annual');
  return f;
}

beforeEach(() => {
  vi.clearAllMocks();
  getSessionMock.mockResolvedValue({ userId: 'u1' });
  createSubscriptionCheckoutMock.mockResolvedValue({ redirectUrl: 'https://stripe.test/sub' });
  createPaygCheckoutMock.mockResolvedValue({ redirectUrl: 'https://stripe.test/payg' });
  openCustomerPortalMock.mockResolvedValue({ url: 'https://stripe.test/portal' });
});

describe('billing actions — garde de rôle', () => {
  it('owner/admin : redirigés vers Stripe', async () => {
    wire('ok');
    const a = await import('@/app/[locale]/(app)/pro/billing/actions');
    expect(await run(() => a.subscribeAction(subscribeForm()))).toBe(
      'REDIRECT:https://stripe.test/sub',
    );
    expect(await run(() => a.payAsYouGoAction())).toBe('REDIRECT:https://stripe.test/payg');
    expect(await run(() => a.openBillingPortalAction())).toBe(
      'REDIRECT:https://stripe.test/portal',
    );
  });

  it('planner/viewer (FORBIDDEN) : redirigés vers forbidden, aucun appel Stripe', async () => {
    wire('forbidden');
    const a = await import('@/app/[locale]/(app)/pro/billing/actions');
    const target = 'REDIRECT:/pro/billing?status=error&code=forbidden';
    expect(await run(() => a.subscribeAction(subscribeForm()))).toBe(target);
    expect(await run(() => a.payAsYouGoAction())).toBe(target);
    expect(await run(() => a.openBillingPortalAction())).toBe(target);
    expect(createSubscriptionCheckoutMock).not.toHaveBeenCalled();
    expect(createPaygCheckoutMock).not.toHaveBeenCalled();
    expect(openCustomerPortalMock).not.toHaveBeenCalled();
  });

  it('sans organisation : onboarding', async () => {
    wire('none');
    const a = await import('@/app/[locale]/(app)/pro/billing/actions');
    expect(await run(() => a.subscribeAction(subscribeForm()))).toBe('REDIRECT:/pro/onboarding');
  });
});

describe('billing actions — grille v3', () => {
  it('refuse un abonnement qui n’est plus vendu (Starter mensuel)', async () => {
    wire('ok');
    const a = await import('@/app/[locale]/(app)/pro/billing/actions');
    const f = new FormData();
    f.set('tier', 'starter');
    f.set('billing', 'monthly');
    expect(await run(() => a.subscribeAction(f))).toBe(
      'REDIRECT:/pro/billing?status=error&code=invalid_tier',
    );
  });
});

describe('billing actions — erreurs Stripe (INT2-004)', () => {
  it('STRIPE_DRIVER_NOT_CONFIGURED → code payments_not_configured', async () => {
    wire('ok');
    const err = new Error('STRIPE_DRIVER_NOT_CONFIGURED');
    createSubscriptionCheckoutMock.mockRejectedValue(err);
    createPaygCheckoutMock.mockRejectedValue(err);
    openCustomerPortalMock.mockRejectedValue(err);
    const a = await import('@/app/[locale]/(app)/pro/billing/actions');
    const target = 'REDIRECT:/pro/billing?status=error&code=payments_not_configured';
    expect(await run(() => a.subscribeAction(subscribeForm()))).toBe(target);
    expect(await run(() => a.payAsYouGoAction())).toBe(target);
    expect(await run(() => a.openBillingPortalAction())).toBe(target);
  });

  it('autre erreur Stripe → code checkout_failed', async () => {
    wire('ok');
    createSubscriptionCheckoutMock.mockRejectedValue(new Error('No such price'));
    createPaygCheckoutMock.mockRejectedValue(new Error('boom'));
    openCustomerPortalMock.mockRejectedValue(new Error('down'));
    const a = await import('@/app/[locale]/(app)/pro/billing/actions');
    const target = 'REDIRECT:/pro/billing?status=error&code=checkout_failed';
    expect(await run(() => a.subscribeAction(subscribeForm()))).toBe(target);
    expect(await run(() => a.payAsYouGoAction())).toBe(target);
    expect(await run(() => a.openBillingPortalAction())).toBe(target);
  });
});
