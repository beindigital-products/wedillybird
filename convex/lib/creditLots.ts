/**
 * Crédits mariage pro rangés par lots (un lot = un achat Stripe).
 *
 * Chaque lot porte son solde (`creditsRemaining`) et son échéance
 * (`expiresAt`, 24 mois après l'achat). `organizations.paygCredits` reste le
 * solde affiché et lu par les gates : c'est la somme des lots ouverts plus les
 * crédits historiques sans lot (achats antérieurs, qui n'expirent pas).
 *
 * Invariant tenu par toutes les écritures de ce module :
 *   paygCredits = crédits historiques + Σ creditsRemaining des lots ouverts.
 * Chaque mouvement applique donc le même delta au lot ET à l'organisation.
 */

import type { MutationCtx } from '../_generated/server';
import type { Doc, Id } from '../_generated/dataModel';
import { CREDIT_PACK_GRANTS, MONTH_MS } from './creditPacks';

type Lot = Doc<'paygPurchases'>;

async function openLots(ctx: MutationCtx, organizationId: Id<'organizations'>): Promise<Lot[]> {
  const rows = await ctx.db
    .query('paygPurchases')
    .withIndex('by_organization', (q) => q.eq('organizationId', organizationId))
    .collect();
  return rows.filter((r) => r.lotOpen === true && (r.creditsRemaining ?? 0) > 0);
}

/** Ferme un lot et retire son solde de l'organisation. Retourne le solde retiré. */
async function closeLot(ctx: MutationCtx, lot: Lot, patch: Partial<Lot>): Promise<number> {
  const removed = lot.creditsRemaining ?? 0;
  await ctx.db.patch(lot._id, { ...patch, creditsRemaining: 0, lotOpen: false });
  if (removed > 0) {
    const org = await ctx.db.get(lot.organizationId);
    if (org) {
      await ctx.db.patch(org._id, {
        paygCredits: Math.max(0, (org.paygCredits ?? 0) - removed),
        updatedAt: Date.now(),
      });
    }
  }
  return removed;
}

/** Ferme les lots échus d'une organisation. */
async function sweepOrgLots(
  ctx: MutationCtx,
  organizationId: Id<'organizations'>,
  now: number,
): Promise<Lot[]> {
  const lots = await openLots(ctx, organizationId);
  const alive: Lot[] = [];
  for (const lot of lots) {
    if ((lot.expiresAt ?? Infinity) <= now) await closeLot(ctx, lot, {});
    else alive.push(lot);
  }
  return alive;
}

/**
 * Consomme un crédit : le lot vivant qui expire le plus tôt d'abord, puis les
 * crédits historiques sans lot. Throw `PAYG_CREDIT_REQUIRED` si rien ne reste.
 * Retourne le nouveau solde.
 */
export async function consumeOrgCredit(
  ctx: MutationCtx,
  organizationId: Id<'organizations'>,
  now: number,
): Promise<number> {
  const alive = await sweepOrgLots(ctx, organizationId, now);
  const org = await ctx.db.get(organizationId);
  if (!org) throw new Error('ORGANIZATION_NOT_FOUND');
  const balance = org.paygCredits ?? 0;
  if (balance <= 0) throw new Error('PAYG_CREDIT_REQUIRED');

  alive.sort((a, b) => (a.expiresAt ?? Infinity) - (b.expiresAt ?? Infinity));
  const lot = alive[0];
  if (lot) {
    const remaining = (lot.creditsRemaining ?? 0) - 1;
    await ctx.db.patch(lot._id, { creditsRemaining: remaining, lotOpen: remaining > 0 });
  } else {
    const lotted = alive.reduce((sum, l) => sum + (l.creditsRemaining ?? 0), 0);
    if (balance - lotted <= 0) throw new Error('PAYG_CREDIT_REQUIRED');
  }
  const next = balance - 1;
  await ctx.db.patch(organizationId, { paygCredits: next, updatedAt: now });
  return next;
}

/** Ferme jusqu'à `limit` lots échus, toutes organisations confondues. */
export async function expireDueLots(ctx: MutationCtx, now: number, limit: number) {
  const due = await ctx.db
    .query('paygPurchases')
    .withIndex('by_open_expiry', (q) => q.eq('lotOpen', true).lte('expiresAt', now))
    .take(limit);
  let credits = 0;
  for (const lot of due) credits += await closeLot(ctx, lot, {});
  return { lots: due.length, credits };
}

/**
 * Achat remboursé ou contesté : retire, au prorata du montant remboursé, les
 * crédits encore inutilisés du lot. Un remboursement total (ou un litige)
 * retire aussi la marque blanche ajoutée par un pack 12. Les crédits déjà
 * dépensés sur un mariage publié ne sont pas repris.
 *
 * Stripe donne le CUMUL remboursé : on calcule la cible cumulée de crédits à
 * retirer et on n'applique que l'écart, ce qui rend l'appel idempotent.
 */
export async function revokeLot(
  ctx: MutationCtx,
  lot: Lot,
  now: number,
  refund: { refundedMinor: number; chargedMinor: number },
) {
  const credits = lot.credits ?? 1;
  const full = refund.chargedMinor <= 0 || refund.refundedMinor >= refund.chargedMinor;
  const target = full
    ? credits
    : Math.min(credits, Math.ceil((credits * refund.refundedMinor) / refund.chargedMinor));
  const already = lot.creditsRevoked ?? 0;
  const wanted = Math.max(0, target - already);
  const remaining = lot.creditsRemaining ?? 0;
  const removed = Math.min(wanted, remaining);
  const nextRemaining = remaining - removed;

  await ctx.db.patch(lot._id, {
    creditsRemaining: nextRemaining,
    lotOpen: lot.lotOpen === true && nextRemaining > 0,
    creditsRevoked: already + wanted,
    refundedAt: lot.refundedAt ?? now,
  });
  const org = await ctx.db.get(lot.organizationId);
  if (!org) return { removed };
  const patch: Partial<Doc<'organizations'>> = { updatedAt: now };
  if (removed > 0) patch.paygCredits = Math.max(0, (org.paygCredits ?? 0) - removed);
  const months = CREDIT_PACK_GRANTS[lot.pack ?? 'single'].whiteLabelMonths;
  if (full && months > 0 && !lot.whiteLabelRevoked && org.whiteLabelUntil) {
    patch.whiteLabelUntil = org.whiteLabelUntil - months * MONTH_MS;
    await ctx.db.patch(lot._id, { whiteLabelRevoked: true });
  }
  await ctx.db.patch(org._id, patch);
  return { removed };
}
