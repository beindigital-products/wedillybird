/**
 * Garde du fournisseur de paiement « mock » côté Convex (SEC-002).
 *
 * Miroir de `lib/payments/mock-guard.ts` (le bundler Convex ne suit pas les
 * imports app-side). Un paiement « mock » est confirmé sans qu'aucun argent ne
 * bouge : il n'est donc accepté que si `E2E_MODE=1`, ou si `PAYMENTS_DRIVER=mock`
 * hors production. Aucune de ces variables n'est posée sur un déploiement réel :
 * sans elles, tout enregistrement ou toute confirmation « mock » est refusé.
 */
export function isMockPaymentAllowed(): boolean {
  if (process.env.E2E_MODE === '1') return true;
  return process.env.PAYMENTS_DRIVER === 'mock' && process.env.NODE_ENV !== 'production';
}

export function assertProviderAllowed(provider: 'stripe' | 'mock'): void {
  if (provider === 'mock' && !isMockPaymentAllowed()) {
    throw new Error('MOCK_PAYMENTS_DISABLED');
  }
}
