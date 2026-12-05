import type { FunctionReturnType } from 'convex/server';
import { convexApi, type getAuthedConvexClient } from '@/lib/auth/convex-server';

/**
 * Contexte de facturation de l'agence (SEC2-001). La garde owner/admin est
 * appliquée CÔTÉ SERVEUR par la requête Convex `organizations.billingContext` ;
 * ce helper ne fait que traduire sa réponse pour les actions et routes Stripe.
 */
export type BillingContext = NonNullable<FunctionReturnType<typeof convexApi.billingContext>>;

export type BillingContextResult =
  | { ok: true; ctx: BillingContext }
  | { ok: false; error: 'NO_ORG' | 'FORBIDDEN' | 'UNKNOWN' };

export async function loadBillingContext(
  convex: ReturnType<typeof getAuthedConvexClient>,
): Promise<BillingContextResult> {
  try {
    const ctx = await convex.query(convexApi.billingContext, {});
    if (!ctx) return { ok: false, error: 'NO_ORG' };
    return { ok: true, ctx };
  } catch (e) {
    const m = e instanceof Error ? e.message : '';
    if (m.includes('FORBIDDEN')) return { ok: false, error: 'FORBIDDEN' };
    return { ok: false, error: 'UNKNOWN' };
  }
}
