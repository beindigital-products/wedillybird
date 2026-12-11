/**
 * Rétention de galerie par forfait — source unique côté Convex.
 *
 * Extrait de `convex/payments.ts` (où la règle était privée au module) pour que
 * l'octroi commercial d'un forfait (`admin:grantEventPlan`) produise EXACTEMENT
 * le même état qu'un paiement Stripe. Deux chemins qui écrivent `planTier` sans
 * partager le calcul de `galleryExpiresAt`, c'est la garantie d'une galerie qui
 * expire au mauvais moment sur les comptes offerts.
 *
 * Volontairement convex-local (le bundler Convex ne suit pas les imports
 * app-side). C'est l'UNIQUE implémentation de la réconciliation : l'ancienne
 * copie `lib/payments/reconcile.ts` (jamais appelée en production) a été
 * supprimée (SEN-003) et les tests portent directement sur ce module.
 */

/**
 * Rétention incluse par forfait, en jours après la date de l'event.
 *
 * `0` = pas de galerie partagée : la grille canonique dit que l'Essentiel est
 * « sans galerie partagée » (FON-011). Seul le Prestige (`premium`, 365 jours) ou l'upsell
 * HD (5 ans) ouvre la galerie ; le gating serveur (`galleryAccessFor`) lit
 * `galleryExpiresAt`, absent = `locked`.
 */
export const GALLERY_RETENTION_DAYS: Record<'essential' | 'signature' | 'premium', number> = {
  essential: 0,
  signature: 0,
  premium: 365,
};

/**
 * Forfait offert par défaut à un particulier (`admin:grantEventPlan` sans tier).
 *
 * Un forfait qu'on offre n'est pas un forfait qu'on vend : le geste sert un
 * partenariat, un dédommagement ou une démo. L'Essentiel y montrerait le
 * produit amputé de ce qui le vend — galerie partagée fermée à 30 jours au lieu
 * de six mois, pas d'album PDF. On offre donc le palier complet, comme le
 * compte agence offert (`DEFAULT_PARTNER_COMP_TIER`). Un Essentiel reste
 * possible, en le demandant explicitement.
 */
export const DEFAULT_COMPED_EVENT_PLAN = 'premium' as const;

/** L'upsell HD post-event pousse la rétention à 5 ans. */
export const POST_EVENT_UPSELL_RETENTION_DAYS = 5 * 365;

export const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Date d'expiration de la galerie pour un forfait donné, ou `undefined` quand
 * le forfait n'inclut pas de galerie (Essentiel).
 */
export function galleryExpiresAtFor(
  plan: 'essential' | 'signature' | 'premium',
  eventDate: number,
): number | undefined {
  const days = GALLERY_RETENTION_DAYS[plan];
  return days > 0 ? eventDate + days * MS_PER_DAY : undefined;
}

export type PlanTierName = 'essential' | 'signature' | 'premium';

const PLAN_RANK: Record<PlanTierName, number> = { essential: 0, signature: 1, premium: 2 };

/** Le plus haut des deux forfaits (un forfait ne régresse jamais). */
export function maxPlanTier(a: PlanTierName | undefined, b: PlanTierName): PlanTierName {
  if (a === undefined) return b;
  return PLAN_RANK[a] >= PLAN_RANK[b] ? a : b;
}

/** `true` si `candidate` est strictement au-dessus de `current` (ou si rien n'est payé). */
export function isPlanUpgrade(current: PlanTierName | undefined, candidate: PlanTierName): boolean {
  return current === undefined || PLAN_RANK[candidate] > PLAN_RANK[current];
}

export interface ReconciliationPatch {
  planTier: PlanTierName;
  paidAt: number;
  galleryExpiresAt: number | undefined;
}

/**
 * Réconciliation de l'event avec un paiement de forfait `succeeded`.
 *
 * Règle monotone (FON-002 / SEC-003) : rejouer une confirmation (webhook
 * redélivré, ancienne page de succès, cron) ne fait JAMAIS régresser l'event.
 *  - `planTier` = le plus haut entre l'event et le paiement ;
 *  - `galleryExpiresAt` = le plus tardif entre l'existant et celui du forfait
 *    retenu — la galerie 5 ans de l'upsell HD survit à un rejeu ;
 *  - `paidAt` déjà posé est conservé.
 * Renvoie `null` quand rien ne diverge.
 */
export function computeEventReconciliation(input: {
  event: {
    planTier?: PlanTierName;
    paidAt?: number;
    galleryExpiresAt?: number;
    eventDate: number;
  };
  payment: { plan: PlanTierName };
  now: number;
}): ReconciliationPatch | null {
  const { event, payment, now } = input;
  const planTier = maxPlanTier(event.planTier, payment.plan);
  const planExpires = galleryExpiresAtFor(planTier, event.eventDate);
  const galleryExpiresAt =
    planExpires === undefined
      ? event.galleryExpiresAt
      : Math.max(event.galleryExpiresAt ?? 0, planExpires);
  const paidAt = event.paidAt ?? now;
  const unchanged =
    event.planTier === planTier &&
    event.paidAt !== undefined &&
    event.galleryExpiresAt === galleryExpiresAt;
  if (unchanged) return null;
  return { planTier, paidAt, galleryExpiresAt };
}
