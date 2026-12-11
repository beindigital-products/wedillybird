#!/usr/bin/env -S pnpm tsx
/**
 * Script ops — crée (ou réutilise) les Stripe Products + Prices de la grille v3
 * (validée par le fondateur le 2026-12-11) et imprime les variables
 * d'environnement versionnées que lit l'application.
 *
 * Usage :
 *   pnpx tsx scripts/sync-stripe-prices.ts            # crée/réutilise les Prices
 *   pnpx tsx scripts/sync-stripe-prices.ts --dry-run  # simule, n'appelle pas Stripe
 *
 * Variable requise (lue depuis `.env.local`) : STRIPE_SECRET_KEY.
 *
 * Les montants ne sont PAS recopiés ici : ils sont lus dans le catalogue de
 * l'application (`lib/payments/plans.ts`, `lib/payments/subscriptions.ts`), ce
 * qui garantit que Stripe débite exactement ce que le site affiche.
 *   - Couples (prix TTC) : Essentiel 49 € / $59, Signature 89 € / $99,
 *     Prestige 149 € / $169, complément après le mariage 29 € / $35.
 *   - Pros (prix affichés HT, débités TTC en EUR via `proChargeMinor`) :
 *     1 mariage 79 € HT / $89, pack 5 349 € HT / $389, pack 12 749 € HT / $829,
 *     Studio annuel 1 190 € HT / $1 329.
 *
 * Les env vars sont toutes préfixées `STRIPE_PRICE_V3_` : l'application ne lit
 * plus les anciennes (`STRIPE_PRICE_ESSENTIAL`, `STRIPE_PRICE_AGENCY_ANNUAL`…),
 * qui pointent sur les montants v2. Tant qu'une variable v3 manque, le
 * checkout facture le montant du catalogue via `price_data` : le site reste
 * juste, seuls les rapports Stripe par Price en pâtissent.
 *
 * Les Products portent un id `v3_*` dans `metadata.wedillybird_plan_id` : ils
 * sont distincts des Products v2, que les abonnés Starter/Business/Agency
 * existants continuent d'utiliser. Rien n'est désactivé automatiquement.
 *
 * ⚠ XOF et TND n'ont pas de processeur de paiement : aucun Price n'est créé.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Stripe from 'stripe';
import { PLANS_TO_SYNC, type PlanSpec } from './lib/stripe-v3-catalog';

const DRY_RUN = process.argv.includes('--dry-run');

// Charge `.env.local` à la main pour ne pas dépendre d'un préchargeur. Ne
// lance pas si le fichier manque — on fait fallback sur process.env.
loadDotEnvLocal();

const SECRET_KEY = process.env.STRIPE_SECRET_KEY;
if (!SECRET_KEY) {
  console.error(
    '❌ STRIPE_SECRET_KEY manquant. Renseigne `.env.local` ou exporte la variable avant le run.',
  );
  process.exit(1);
}

const stripe = new Stripe(SECRET_KEY);

/* -------------------------------------------------------------------------- */
/*  Devises Stripe-supportées                                                  */
/* -------------------------------------------------------------------------- */

// Devises gérées par Stripe pour notre grille. XOF **et TND** n'ont pas de
// processeur de paiement (cf. `priceIdForPlan` qui renvoie undefined pour
// XOF/TND). USD couvre la région americas (US + CA). Les montants viennent du
// catalogue de l'app (`scripts/lib/stripe-v3-catalog.ts`) — donc strictement alignés sur ce qu'elle
// affiche/facture.
type StripeCurrency = 'EUR' | 'USD' | 'MAD';
const SUPPORTED_STRIPE_CURRENCIES: ReadonlyArray<StripeCurrency> = ['EUR', 'USD', 'MAD'];

/* -------------------------------------------------------------------------- */
/*  Logique principale                                                         */
/* -------------------------------------------------------------------------- */

interface SyncResult {
  envVarName: string;
  priceId: string;
  productId: string;
  reused: boolean;
  planId: string;
  currency: StripeCurrency;
  unitAmount: number;
}

async function findProductByPlanId(planId: string): Promise<Stripe.Product | null> {
  // Pas d'index API direct sur metadata → on liste et on filtre. Acceptable :
  // ce script tourne au plus une fois par sprint, et on plafonne à 100 produits
  // (largement plus que la grille canonique).
  const products = await stripe.products.list({ limit: 100, active: true });
  return products.data.find((p) => p.metadata?.wedillybird_plan_id === planId) ?? null;
}

async function findPriceForProduct(
  productId: string,
  unitAmount: number,
  currency: StripeCurrency,
  interval: 'year' | undefined,
): Promise<Stripe.Price | null> {
  const stripeCurrency = currency.toLowerCase();
  const prices = await stripe.prices.list({ product: productId, limit: 100, active: true });
  return (
    prices.data.find((p) => {
      if (p.unit_amount !== unitAmount) return false;
      if (p.currency !== stripeCurrency) return false;
      if (interval === undefined) return p.type === 'one_time';
      return p.type === 'recurring' && p.recurring?.interval === interval;
    }) ?? null
  );
}

async function syncPlanCurrency(
  spec: PlanSpec,
  currency: StripeCurrency,
): Promise<SyncResult | null> {
  const envVarName = `${spec.envVarBase}_${currency}`;
  const unitAmount = spec.amountFor(currency);

  if (DRY_RUN) {
    return {
      envVarName,
      priceId: `price_DRY_RUN_${spec.id}_${currency}`,
      productId: `prod_DRY_RUN_${spec.id}`,
      reused: false,
      planId: spec.id,
      currency,
      unitAmount,
    };
  }

  let product = await findProductByPlanId(spec.id);
  const productReused = !!product;
  if (!product) {
    product = await stripe.products.create({
      name: spec.productName,
      description: spec.productDescription,
      metadata: { wedillybird_plan_id: spec.id },
    });
  }

  let price = await findPriceForProduct(product.id, unitAmount, currency, spec.interval);
  const priceReused = !!price;
  if (!price) {
    try {
      price = await stripe.prices.create({
        product: product.id,
        currency: currency.toLowerCase(),
        unit_amount: unitAmount,
        ...(spec.interval ? { recurring: { interval: spec.interval } } : {}),
        metadata: { wedillybird_plan_id: spec.id, currency },
      });
    } catch (err: unknown) {
      // Si le compte Stripe ne supporte pas cette devise (test mode parfois
      // limité, ou compte sans bank account dans la devise cible), on log un
      // warning et on ignore — le script reste idempotent pour les autres
      // devises. À résoudre côté Stripe Dashboard (ajouter un bank account
      // dans la devise) si la devise est requise.
      const stripeErr = err as { type?: string; raw?: { message?: string }; message?: string };
      if (
        stripeErr.type === 'StripeInvalidRequestError' &&
        (stripeErr.raw?.message ?? stripeErr.message ?? '')
          .toLowerCase()
          .includes('invalid currency')
      ) {
        console.warn(
          `  ⚠  ${spec.id} [${currency}] non créé — devise non supportée par ce compte Stripe (${stripeErr.raw?.message ?? stripeErr.message})`,
        );
        return null;
      }
      throw err;
    }
  }

  return {
    envVarName,
    priceId: price.id,
    productId: product.id,
    reused: productReused && priceReused,
    planId: spec.id,
    currency,
    unitAmount,
  };
}

/* -------------------------------------------------------------------------- */
/*  Entrée                                                                     */
/* -------------------------------------------------------------------------- */

async function main(): Promise<void> {
  console.log(`${DRY_RUN ? '[DRY RUN] ' : ''}Sync Stripe Prices — grille v3 (2026-12-11)`);
  console.log(`Stripe key: ${SECRET_KEY!.startsWith('sk_test_') ? 'TEST mode' : 'LIVE mode'}`);
  console.log(`Devises Stripe : ${SUPPORTED_STRIPE_CURRENCIES.join(', ')} (XOF non supporté)`);

  const results: SyncResult[] = [];
  for (const spec of PLANS_TO_SYNC) {
    for (const currency of SUPPORTED_STRIPE_CURRENCIES) {
      const result = await syncPlanCurrency(spec, currency);
      if (!result) continue; // currency non supportée par le compte Stripe
      results.push(result);
      const tag = result.reused ? '↻ réutilisé' : '+ créé';
      console.log(
        `  ${tag.padEnd(13)} ${spec.id.padEnd(22)} [${currency}] ${String(result.unitAmount).padStart(7)} → ${result.priceId}`,
      );
    }
  }

  console.log('\n--- Bloc à coller dans `.env.local` ---');
  console.log('# Stripe Prices — grille v3 (EUR/USD/MAD). XOF/TND : affichage uniquement.');
  for (const r of results) {
    console.log(`${r.envVarName}=${r.priceId}`);
  }
  console.log('--- Fin du bloc ---\n');

  if (DRY_RUN) {
    console.log(
      '⚠ Dry-run actif : aucun appel Stripe écrit. Relance sans `--dry-run` pour appliquer.',
    );
  }
}

main().catch((err) => {
  console.error('❌ Sync échouée :', err);
  process.exit(1);
});

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                    */
/* -------------------------------------------------------------------------- */

/** Mini-loader `.env.local` sans dépendance à `dotenv`. */
function loadDotEnvLocal(): void {
  try {
    const raw = readFileSync(join(process.cwd(), '.env.local'), 'utf8');
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq < 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      // Retire les commentaires inline et guillemets potentiels.
      const hashIdx = value.indexOf(' #');
      if (hashIdx >= 0) value = value.slice(0, hashIdx).trim();
      if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
      if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
      // Ne pas écraser ce qui est déjà défini dans l'environnement parent.
      if (process.env[key] === undefined) process.env[key] = value;
    }
  } catch {
    // Pas de .env.local → on continue, l'utilisateur exporte peut-être
    // STRIPE_SECRET_KEY ailleurs.
  }
}
