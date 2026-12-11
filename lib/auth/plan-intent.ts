/**
 * Intention d'achat portée de la page tarifs jusqu'au bon écran (INT-011).
 *
 * Les CTA tarifs ouvrent `/sign-up?plan=…[&billing=…]`. Entre là et l'écran où
 * le forfait se choisit, la personne traverse la connexion (OTP ou lien
 * magique), l'onboarding et un aiguillage par rôle : chaque étape perdait le
 * paramètre. On le valide ici (liste blanche, jamais une valeur recopiée) puis
 * on le recolle aux destinations qui le lisent.
 *
 * Fonctions pures, sans dépendance serveur.
 */

export type ConsumerPlan = 'essential' | 'signature' | 'premium';
/** `agency` = Studio annuel (grille v3) ; `payg` / `pack5` / `pack12` = crédits mariage. */
export type ProPlan = 'starter' | 'business' | 'agency' | 'payg' | 'pack5' | 'pack12';
export type IntentBilling = 'monthly' | 'annual';

export type PlanIntent =
  | { kind: 'consumer'; plan: ConsumerPlan }
  | { kind: 'pro'; plan: ProPlan; billing?: IntentBilling };

const CONSUMER_PLANS: ReadonlyArray<string> = ['essential', 'signature', 'premium'];
const PRO_PLANS: ReadonlyArray<string> = [
  'starter',
  'business',
  'agency',
  'payg',
  'pack5',
  'pack12',
];

export function parsePlanIntent(
  rawPlan: string | null | undefined,
  rawBilling: string | null | undefined,
): PlanIntent | null {
  const plan = rawPlan?.trim();
  if (!plan) return null;
  if (CONSUMER_PLANS.includes(plan)) return { kind: 'consumer', plan: plan as ConsumerPlan };
  if (PRO_PLANS.includes(plan)) {
    const billing = rawBilling === 'monthly' || rawBilling === 'annual' ? rawBilling : undefined;
    return { kind: 'pro', plan: plan as ProPlan, ...(billing ? { billing } : {}) };
  }
  return null;
}

/** `plan=…[&billing=…]` — uniquement des valeurs issues de la liste blanche. */
export function intentToQuery(intent: PlanIntent): string {
  if (intent.kind === 'pro' && intent.billing) {
    return `plan=${intent.plan}&billing=${intent.billing}`;
  }
  return `plan=${intent.plan}`;
}

/** Destination « après connexion » qui garde l'intention jusqu'à l'onboarding. */
export function intentOnboardingPath(intent: PlanIntent): string {
  return `/onboarding?${intentToQuery(intent)}`;
}

/**
 * Remplace la destination par défaut par celle qui lit l'intention :
 *  - particulier arrivé sur `/dashboard` → `/events/new?plan=…` (le forfait est
 *    présélectionné à l'étape forfait) ;
 *  - pro arrivé sur `/pro/onboarding` → même page, forfait en paramètre.
 * Toute autre combinaison reste inchangée.
 */
export function intentDestination(intent: PlanIntent | null, destination: string): string {
  if (!intent) return destination;
  if (intent.kind === 'consumer' && destination === '/dashboard') {
    return `/events/new?${intentToQuery(intent)}`;
  }
  if (intent.kind === 'pro' && destination === '/pro/onboarding') {
    return `/pro/onboarding?${intentToQuery(intent)}`;
  }
  return destination;
}
