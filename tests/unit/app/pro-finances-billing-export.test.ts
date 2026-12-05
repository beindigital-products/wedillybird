import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * SEC2-001 — finances Connect (`getConnectedFinancesAction`) et export
 * comptable (`/api/pro/billing-export`) réservés owner/admin : la garde est la
 * requête Convex `billingContext`, jamais un simple `myOrganization`.
 */
const queryMock = vi.fn();
const listInvoicesMock = vi.fn();
const balanceMock = vi.fn();

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({
  getSession: async () => ({ userId: 'u1' }),
  getActiveSession: async () => ({ userId: 'u1' }),
}));
vi.mock('@/lib/auth/convex-server', () => ({
  getAuthedConvexClient: () => ({ query: queryMock }),
  convexApi: {
    myOrganization: 'organizations:myOrganization',
    billingContext: 'organizations:billingContext',
    listPaygPurchasesByOrganization: 'paygPurchases:listByOrganization',
  },
}));
vi.mock('@/lib/payments/drivers/stripe', () => ({
  createPaymentLinkCheckout: vi.fn(),
  listConnectedPayments: async () => [],
  listConnectedPayouts: async () => [],
  refundConnectedCharge: vi.fn(),
  retrieveConnectedBalance: (...a: unknown[]) => balanceMock(...a),
  listSubscriptionInvoices: (...a: unknown[]) => listInvoicesMock(...a),
}));

type Mode = 'manager' | 'forbidden' | 'none';
function wire(mode: Mode, connectAccount: string | null = 'acct_1') {
  queryMock.mockImplementation(async (ref: string) => {
    if (ref === 'organizations:billingContext') {
      if (mode === 'forbidden') throw new Error('Uncaught Error: FORBIDDEN');
      if (mode === 'none') return null;
      return {
        organizationId: 'org_1',
        name: 'Agence',
        stripeCustomerId: 'cus_1',
        stripeConnectAccountId: connectAccount,
        myRole: 'owner',
      };
    }
    if (ref === 'organizations:myOrganization') return { _id: 'org_1', myRole: 'viewer' };
    if (ref === 'paygPurchases:listByOrganization') return [];
    return null;
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  balanceMock.mockResolvedValue({ available: [], pending: [] });
  listInvoicesMock.mockResolvedValue([]);
});

describe('getConnectedFinancesAction', () => {
  it('owner/admin : lit les finances', async () => {
    wire('manager');
    const { getConnectedFinancesAction } =
      await import('@/app/[locale]/(app)/pro/payments/actions');
    const res = await getConnectedFinancesAction();
    expect(res.ok).toBe(true);
    expect(balanceMock).toHaveBeenCalledWith('acct_1');
  });

  it('planner/viewer : FORBIDDEN, aucun appel Stripe', async () => {
    wire('forbidden');
    const { getConnectedFinancesAction } =
      await import('@/app/[locale]/(app)/pro/payments/actions');
    expect(await getConnectedFinancesAction()).toEqual({ ok: false, error: 'FORBIDDEN' });
    expect(balanceMock).not.toHaveBeenCalled();
  });

  it('sans compte connecté : NOT_CONNECTED ; sans org : NO_ORG', async () => {
    const { getConnectedFinancesAction } =
      await import('@/app/[locale]/(app)/pro/payments/actions');
    wire('manager', null);
    expect(await getConnectedFinancesAction()).toEqual({ ok: false, error: 'NOT_CONNECTED' });
    wire('none');
    expect(await getConnectedFinancesAction()).toEqual({ ok: false, error: 'NO_ORG' });
  });
});

describe('GET /api/pro/billing-export', () => {
  const call = async () => {
    const { GET } = await import('@/app/api/pro/billing-export/route');
    return GET(new Request('http://localhost/api/pro/billing-export?month=2026-12'));
  };

  it('owner/admin : 200 text/csv', async () => {
    wire('manager');
    const res = await call();
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/csv');
    expect(listInvoicesMock).toHaveBeenCalledWith('cus_1', 100);
  });

  it('planner/viewer : 403, ni export ni appel Stripe', async () => {
    wire('forbidden');
    const res = await call();
    expect(res.status).toBe(403);
    expect(listInvoicesMock).not.toHaveBeenCalled();
  });

  it('sans organisation : 404', async () => {
    wire('none');
    expect((await call()).status).toBe(404);
  });
});
