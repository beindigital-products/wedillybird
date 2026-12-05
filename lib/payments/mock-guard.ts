/**
 * Garde du fournisseur de paiement « mock » (SEC-002).
 *
 * Le driver mock accepte une signature constante (`mock-signature`) et déclare
 * toute session « payée » : joignable en production, il offrirait n'importe
 * quel forfait gratuitement. Il n'est donc autorisé que dans deux cas :
 *  - `E2E_MODE=1` : le commutateur de la pile de test (Playwright sert un
 *    build de production, donc `NODE_ENV=production` y est normal) ;
 *  - `PAYMENTS_DRIVER=mock` HORS production (développement local).
 *
 * Jamais pour une production réelle : ni `E2E_MODE` ni `PAYMENTS_DRIVER=mock`
 * n'y sont posés. Même règle côté Convex (`convex/lib/mockPayments.ts`, qui ne
 * peut pas importer ce module).
 */
export function isMockPaymentAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.E2E_MODE === '1') return true;
  return env.PAYMENTS_DRIVER === 'mock' && env.NODE_ENV !== 'production';
}

export function assertMockPaymentAllowed(): void {
  if (!isMockPaymentAllowed()) throw new Error('MOCK_PAYMENTS_DISABLED');
}
