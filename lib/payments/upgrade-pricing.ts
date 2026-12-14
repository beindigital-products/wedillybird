import { PLANS, type Currency, type PlanTier } from './plans';

interface CheckoutAmount {
  /** Montant à payer maintenant, en unités mineures de la devise. */
  amountMinor: number;
  /** Prix plein du forfait visé (le total payé une fois l'upgrade terminé). */
  fullMinor: number;
  /** Déjà réglé pour le forfait actuel (déduit), 0 pour un forfait neuf. */
  credit: number;
}

const RANK: Record<PlanTier, number> = { essential: 0, signature: 1, premium: 2 };

/**
 * Montant du checkout d'un forfait (FON-009).
 *
 * Event sans forfait : prix plein de la grille. Event déjà sur un forfait
 * inférieur (Essentiel → Premium) : la DIFFÉRENCE — le total payé revient au
 * prix du Premium, rien n'est payé deux fois. Renvoie `null` quand le forfait
 * visé n'est pas strictement supérieur à l'actuel (il n'y a rien à acheter).
 * Source unique du montant : la grille `PLANS`, dans la devise de facturation.
 */
export function checkoutAmountMinor(
  target: PlanTier,
  current: PlanTier | undefined,
  currency: Currency,
): CheckoutAmount | null {
  const fullMinor = PLANS[target].prices[currency];
  if (current === undefined) return { amountMinor: fullMinor, fullMinor, credit: 0 };
  if (RANK[target] <= RANK[current]) return null;
  const credit = PLANS[current].prices[currency];
  return { amountMinor: fullMinor - credit, fullMinor, credit };
}
