/**
 * Catalogue Stripe de la grille v3, partagé par `sync-stripe-prices.ts` (qui
 * crée les Prices) et `verify-stripe-prices.ts` (qui les contrôle). Les
 * montants sont lus dans le catalogue de l'application : Stripe débite donc
 * exactement ce que le site affiche.
 */
import { getPlanPrice, getUpsellPrice, type Currency } from '../../lib/payments/plans';
import {
  PRO_CREDIT_PACKS,
  SUBSCRIPTION_TIER_ANNUAL_PRICES,
  proChargeMinor,
} from '../../lib/payments/subscriptions';

export interface PlanSpec {
  /** Identifiant interne, persisté dans `metadata.wedillybird_plan_id`. */
  id: string;
  productName: string;
  productDescription: string;
  /** Montant débité, en unités mineures, lu dans le catalogue de l'app. */
  amountFor: (currency: Currency) => number;
  /** undefined = one-shot, 'year' = abonnement annuel. */
  interval: 'year' | undefined;
  /** Préfixe d'env var. Le suffixe `_<CURRENCY>` est ajouté automatiquement. */
  envVarBase: string;
}

export const PLANS_TO_SYNC: ReadonlyArray<PlanSpec> = [
  // Couples — one-shot, prix TTC
  {
    id: 'v3_essential',
    productName: 'Wedillybird — Essentiel',
    productDescription:
      'Invitation (univers Sceau), envoi WhatsApp, RSVP temps réel, rappels, QR et check-in. Jusqu’à 120 invités.',
    amountFor: (c) => getPlanPrice('essential', c),
    interval: undefined,
    envVarBase: 'STRIPE_PRICE_V3_ESSENTIAL',
  },
  {
    id: 'v3_signature',
    productName: 'Wedillybird — Signature',
    productDescription:
      'Tous les univers d’invitation, musique et photo, plan de table, questions RSVP personnalisées. Jusqu’à 250 invités.',
    amountFor: (c) => getPlanPrice('signature', c),
    interval: undefined,
    envVarBase: 'STRIPE_PRICE_V3_SIGNATURE',
  },
  {
    id: 'v3_premium',
    productName: 'Wedillybird — Prestige',
    productDescription:
      'Tout Signature, galerie partagée 12 mois, album PDF, recherche par visage. Jusqu’à 400 invités.',
    amountFor: (c) => getPlanPrice('premium', c),
    interval: undefined,
    envVarBase: 'STRIPE_PRICE_V3_PREMIUM',
  },
  {
    id: 'v3_post_event_upsell',
    productName: 'Wedillybird — Archive HD (galerie 5 ans)',
    productDescription: 'Prolonge la galerie à 5 ans et débloque le téléchargement HD.',
    amountFor: (c) => getUpsellPrice(c),
    interval: undefined,
    envVarBase: 'STRIPE_PRICE_V3_POST_EVENT_UPSELL',
  },
  // Pros — crédits mariage (one-shot), HT majoré de la TVA incluse
  {
    id: 'v3_pro_single',
    productName: 'Wedillybird Pro — 1 mariage',
    productDescription: 'Un crédit mariage, jusqu’à 200 invités. Sans abonnement.',
    amountFor: (c) => proChargeMinor(PRO_CREDIT_PACKS.single.prices[c], c),
    interval: undefined,
    envVarBase: 'STRIPE_PRICE_V3_PRO_SINGLE',
  },
  {
    id: 'v3_pro_pack5',
    productName: 'Wedillybird Pro — pack 5 mariages',
    productDescription: 'Cinq crédits mariage, jusqu’à 200 invités chacun.',
    amountFor: (c) => proChargeMinor(PRO_CREDIT_PACKS.pack5.prices[c], c),
    interval: undefined,
    envVarBase: 'STRIPE_PRICE_V3_PRO_PACK5',
  },
  {
    id: 'v3_pro_pack12',
    productName: 'Wedillybird Pro — pack 12 mariages',
    productDescription: 'Douze crédits mariage et la marque blanche pendant 24 mois.',
    amountFor: (c) => proChargeMinor(PRO_CREDIT_PACKS.pack12.prices[c], c),
    interval: undefined,
    envVarBase: 'STRIPE_PRICE_V3_PRO_PACK12',
  },
  // Pros — Studio annuel
  {
    id: 'v3_studio_annual',
    productName: 'Wedillybird Studio — abonnement annuel',
    productDescription:
      'Jusqu’à 30 mariages par an, 200 invités chacun, marque blanche et back-office complet.',
    amountFor: (c) => proChargeMinor(SUBSCRIPTION_TIER_ANNUAL_PRICES.agency.prices[c], c),
    interval: 'year',
    envVarBase: 'STRIPE_PRICE_V3_STUDIO_ANNUAL',
  },
];
