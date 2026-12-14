/**
 * Offre pro v3 — ce que chaque formule ouvre réellement, décidé côté serveur.
 *
 * Grille (validée par le fondateur le 2026-12-11, droits fixés le 2026-12-13) :
 *
 * | Formule               | Mariages  | Validité | Sans mention Wedillybird | Sièges   |
 * |-----------------------|-----------|----------|--------------------------|----------|
 * | 1 mariage (79 € HT)   | 1         | 24 mois  | non                      | 3        |
 * | Pack 5 (349 € HT)     | 5         | 24 mois  | non                      | 3        |
 * | Pack 12 (749 € HT)    | 12        | 24 mois  | oui, pendant 24 mois     | 6        |
 * | Studio (1 190 € HT/an)| 30 par an | l'année  | oui                      | illimité |
 *
 * Réservé au Studio : statistiques multi-mariages et intégrations.
 *
 * Toutes les formules ouvrent, pour chaque mariage, tout le contenu Prestige
 * (cinématiques, plan de table, galerie HD, reconnaissance faciale…) jusqu'à
 * 200 invités (+0,20 € HT par invité au-delà), et tous les outils du planner
 * (rétroplanning, prestataires, budget, devis, contrats, CRM, encaissements).
 * La différence entre formules tient au volume, à la marque et à l'équipe.
 *
 * Le module est **pur** (aucun import serveur Convex) : il est importé tel quel
 * par les mutations Convex ET par les pages Next, pour que l'écran et le
 * serveur appliquent la même règle. Le serveur reste l'autorité.
 */

import { isCompActive } from './partnerInvite';

export type ProTier = 'starter' | 'business' | 'agency';

type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled' | 'unpaid';

/** Champs d'organisation lus par les règles d'offre. */
export interface ProOfferOrg {
  subscriptionTier?: ProTier | null;
  subscriptionStatus?: SubscriptionStatus | null;
  paygCredits?: number | null;
  /** Fin de l'accès au back-office gagné en publiant un mariage sur crédit. */
  creditAccessUntil?: number | null;
  /** Fin de la marque blanche offerte par un pack 12. */
  whiteLabelUntil?: number | null;
  /** Le planner a choisi de retirer la mention Wedillybird. */
  whiteLabelFull?: boolean | null;
  compedSubscription?: { tier?: ProTier; expiresAt: number } | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH_MS = 30 * DAY_MS;

/** Durée de validité d'un crédit mariage acheté (packs compris). */
export const CREDIT_VALIDITY_MONTHS = 24;
export const CREDIT_VALIDITY_MS = CREDIT_VALIDITY_MONTHS * MONTH_MS;

/**
 * Après la publication d'un mariage payé par crédit, le planner garde son
 * back-office (et les couples leur galerie) jusqu'à 12 mois après la date du
 * mariage, même avec un solde de crédits à zéro.
 */
export const CREDIT_ACCESS_AFTER_WEDDING_MS = 12 * MONTH_MS;

/** Usage raisonnable du Studio : mariages couverts par année d'abonnement. */
export const STUDIO_FAIR_USE_PER_YEAR = 30;

/** Sièges équipe (membres actifs + invitations en attente). `null` = illimité. */
export const PRO_SEATS = {
  credits: 3,
  pack12: 6,
  studio: null,
  legacyStarter: 2,
  legacyBusiness: 8,
  none: 2,
} as const;

function subscriptionLive(org: ProOfferOrg): boolean {
  return org.subscriptionStatus === 'active' || org.subscriptionStatus === 'trialing';
}

/** Tier couvert par un abonnement Stripe en cours ou un compte offert actif. */
export function subscribedTier(org: ProOfferOrg | null | undefined, now: number): ProTier | null {
  if (!org) return null;
  if (subscriptionLive(org) && org.subscriptionTier) return org.subscriptionTier;
  if (isCompActive(org.compedSubscription, now)) {
    return org.compedSubscription?.tier ?? org.subscriptionTier ?? null;
  }
  return null;
}

/** Studio (tier technique `agency`) actif : abonnement en cours ou compte offert. */
export function studioActive(org: ProOfferOrg | null | undefined, now: number): boolean {
  return subscribedTier(org, now) === 'agency';
}

/** Fenêtre de marque blanche d'un pack 12 encore ouverte. */
export function pack12WindowActive(org: ProOfferOrg | null | undefined, now: number): boolean {
  return (org?.whiteLabelUntil ?? 0) > now;
}

/** Le planner a payé des crédits qui le couvrent encore (solde ou mariage récent). */
export function creditCoverageActive(org: ProOfferOrg | null | undefined, now: number): boolean {
  if (!org) return false;
  return (org.paygCredits ?? 0) > 0 || (org.creditAccessUntil ?? 0) > now;
}

/**
 * Palier de fonctionnalités **effectif** : celui que les gates serveur lisent.
 *
 * - Studio actif → `agency`.
 * - Ancien abonnement Starter/Business encore en cours → son tier.
 * - Crédits (1 mariage, pack 5, pack 12) → `business` : tous les outils du
 *   planner, sans les options réservées au Studio.
 * - Rien ne couvre l'organisation → `null` (back-office verrouillé).
 *
 * `subscriptionTier` seul ne suffit jamais : il reste écrit après une
 * résiliation, et le lire directement ouvrait le Studio à vie.
 */
export function effectiveProTierFor(
  org: ProOfferOrg | null | undefined,
  now: number,
): ProTier | null {
  const subscribed = subscribedTier(org, now);
  if (subscribed === 'agency' || subscribed === 'business') return subscribed;
  if (pack12WindowActive(org, now) || creditCoverageActive(org, now)) return 'business';
  return subscribed; // ancien Starter en cours, ou null
}

const TIER_RANK: Record<ProTier, number> = { starter: 0, business: 1, agency: 2 };

/** Le palier effectif atteint-il `min` ? */
export function orgTierAtLeast(
  org: ProOfferOrg | null | undefined,
  min: ProTier,
  now: number,
): boolean {
  const tier = effectiveProTierFor(org, now);
  return tier != null && TIER_RANK[tier] >= TIER_RANK[min];
}

/** Droit de retirer la mention Wedillybird (Studio actif ou pack 12 en cours). */
export function orgHasWhiteLabel(org: ProOfferOrg | null | undefined, now: number): boolean {
  return studioActive(org, now) || pack12WindowActive(org, now);
}

/**
 * La mention « Créé avec Wedillybird » est-elle retirée ? Il faut le droit ET
 * le choix du planner. Le droit expire seul : la mention revient à la fin du
 * pack 12 ou du Studio sans qu'aucune tâche n'ait à repasser sur l'organisation.
 */
export function whiteLabelApplied(org: ProOfferOrg | null | undefined, now: number): boolean {
  return Boolean(org?.whiteLabelFull) && orgHasWhiteLabel(org, now);
}

/** Sièges équipe de l'organisation. `null` = illimité. */
export function seatLimitForOrg(org: ProOfferOrg | null | undefined, now: number): number | null {
  const subscribed = subscribedTier(org, now);
  if (subscribed === 'agency') return PRO_SEATS.studio;
  if (pack12WindowActive(org, now)) return PRO_SEATS.pack12;
  if (subscribed === 'business') return PRO_SEATS.legacyBusiness;
  if (creditCoverageActive(org, now)) return PRO_SEATS.credits;
  if (subscribed === 'starter') return PRO_SEATS.legacyStarter;
  return PRO_SEATS.none;
}

/** Annuaire prestataires : illimité pour toute formule payante. */
export function vendorCapForOrg(org: ProOfferOrg | null | undefined, now: number): number | null {
  const tier = effectiveProTierFor(org, now);
  return tier === 'business' || tier === 'agency' ? null : 25;
}

/**
 * Début de l'année d'abonnement Studio en cours. Sans date de fin connue
 * (compte offert), on prend les 365 derniers jours.
 */
export function studioYearStart(
  org: { subscriptionPeriodEnd?: number | null } | null | undefined,
  now: number,
): number {
  const end = org?.subscriptionPeriodEnd;
  if (typeof end === 'number' && end > now) return end - 365 * DAY_MS;
  return now - 365 * DAY_MS;
}

/**
 * Nouvelle fin d'accès back-office après la publication d'un mariage sur
 * crédit : 12 mois après la date du mariage (ou après aujourd'hui si la date
 * est passée), sans jamais raccourcir un accès déjà acquis.
 *
 * La date du mariage est saisie par le planner : elle est bornée à 24 mois
 * devant nous, sinon un seul crédit publié sur un mariage « en 2099 » ouvrait
 * le back-office pour des décennies.
 */
export function nextCreditAccessUntil(
  current: number | null | undefined,
  eventDate: number,
  now: number,
): number {
  const weddingDate = Math.min(Math.max(eventDate, now), now + CREDIT_VALIDITY_MS);
  const candidate = weddingDate + CREDIT_ACCESS_AFTER_WEDDING_MS;
  return Math.max(current ?? 0, candidate);
}
