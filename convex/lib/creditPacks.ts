/**
 * Packs de crédits mariage pro (grille v3) — miroir Convex de
 * `lib/payments/subscriptions.ts` (`PRO_CREDIT_PACKS`) : le bundler Convex ne
 * suit pas les imports de `lib/`. Un test vérifie que les deux restent alignés.
 */
import { v } from 'convex/values';

export const CREDIT_PACK = v.union(v.literal('single'), v.literal('pack5'), v.literal('pack12'));

export type CreditPack = 'single' | 'pack5' | 'pack12';

export const CREDIT_PACK_GRANTS: Record<CreditPack, { credits: number; whiteLabelMonths: number }> =
  {
    single: { credits: 1, whiteLabelMonths: 0 },
    pack5: { credits: 5, whiteLabelMonths: 0 },
    pack12: { credits: 12, whiteLabelMonths: 24 },
  };

export const MONTH_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Nouvelle échéance de marque blanche après l'achat d'un pack : prolonge
 * l'échéance en cours si elle court encore, sinon part de maintenant.
 */
export function nextWhiteLabelUntil(
  currentUntil: number | undefined,
  months: number,
  now: number,
): number | undefined {
  if (months <= 0) return currentUntil;
  const base = currentUntil && currentUntil > now ? currentUntil : now;
  return base + months * MONTH_MS;
}

/**
 * L'organisation a-t-elle droit à la marque blanche totale ? Studio **actif**
 * (abonnement en cours ou compte offert) ou pack 12 encore dans sa fenêtre.
 * Règle unique : `proOffer.ts`.
 */
export { orgHasWhiteLabel } from './proOffer';
