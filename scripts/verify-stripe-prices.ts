#!/usr/bin/env -S pnpm tsx
/**
 * Vérification post-sync des Stripe Prices.
 *
 * Lit les `STRIPE_PRICE_V3_*` configurées dans `.env.local`, interroge l'API
 * Stripe (read-only — `prices.retrieve`) et confirme que chaque Price a :
 *   - le bon `unit_amount`
 *   - la bonne `currency`
 *   - le bon `type` (one-shot vs recurring)
 *   - le bon `recurring.interval` (year pour le Studio)
 *   - bien `active: true`
 *
 * Usage :
 *   pnpx tsx scripts/verify-stripe-prices.ts
 *
 * Sortie : ✓ OK ou ✗ FAIL pour chaque Price, puis un résumé. Exit code 0 si
 * tout passe, 1 sinon. Ne fait AUCUN write — safe à lancer en live.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Stripe from 'stripe';
import { PLANS_TO_SYNC } from './lib/stripe-v3-catalog';

loadDotEnvLocal();

const SECRET_KEY = process.env.STRIPE_SECRET_KEY;
if (!SECRET_KEY) {
  console.error('❌ STRIPE_SECRET_KEY manquant dans .env.local');
  process.exit(1);
}

const stripe = new Stripe(SECRET_KEY);

interface ExpectedPrice {
  envVar: string;
  planId: string;
  unitAmount: number;
  currency: string; // lowercase ISO 4217
  type: 'one_time' | 'recurring';
  interval?: 'year';
}

/**
 * Prices attendus côté Stripe : la grille v3, dérivée du même catalogue que
 * `sync-stripe-prices.ts` (`scripts/lib/stripe-v3-catalog.ts`), lui-même lu
 * dans le catalogue de l'application.
 */
const EXPECTED: ExpectedPrice[] = PLANS_TO_SYNC.flatMap((spec) =>
  (['EUR', 'USD', 'MAD'] as const).map((currency) => ({
    envVar: `${spec.envVarBase}_${currency}`,
    planId: spec.id,
    unitAmount: spec.amountFor(currency),
    currency: currency.toLowerCase(),
    type: spec.interval ? ('recurring' as const) : ('one_time' as const),
    ...(spec.interval ? { interval: spec.interval } : {}),
  })),
);

interface CheckResult {
  envVar: string;
  status: 'ok' | 'missing_env' | 'not_found' | 'inactive' | 'mismatch';
  details?: string;
}

async function retrieveWithRetry(priceId: string, attempt = 0): Promise<Stripe.Price> {
  try {
    return await stripe.prices.retrieve(priceId);
  } catch (err) {
    const stripeErr = err as { code?: string; type?: string; message?: string };
    const isRateLimit =
      stripeErr.type === 'StripeRateLimitError' ||
      (stripeErr.message ?? '').toLowerCase().includes('rate limit');
    if (isRateLimit && attempt < 3) {
      // Backoff exponentiel : 1s, 2s, 4s.
      await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
      return retrieveWithRetry(priceId, attempt + 1);
    }
    throw err;
  }
}

async function checkPrice(spec: ExpectedPrice): Promise<CheckResult> {
  const priceId = process.env[spec.envVar];
  if (!priceId) {
    return { envVar: spec.envVar, status: 'missing_env' };
  }

  let price: Stripe.Price;
  try {
    price = await retrieveWithRetry(priceId);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { envVar: spec.envVar, status: 'not_found', details: `${priceId}: ${msg}` };
  }

  if (!price.active) {
    return {
      envVar: spec.envVar,
      status: 'inactive',
      details: `Price ${priceId} exists but is inactive`,
    };
  }

  const issues: string[] = [];
  if (price.unit_amount !== spec.unitAmount) {
    issues.push(`unit_amount=${price.unit_amount} (expected ${spec.unitAmount})`);
  }
  if (price.currency !== spec.currency) {
    issues.push(`currency=${price.currency} (expected ${spec.currency})`);
  }
  if (price.type !== spec.type) {
    issues.push(`type=${price.type} (expected ${spec.type})`);
  }
  if (spec.type === 'recurring') {
    if (price.recurring?.interval !== spec.interval) {
      issues.push(`recurring.interval=${price.recurring?.interval} (expected ${spec.interval})`);
    }
  }

  if (issues.length > 0) {
    return {
      envVar: spec.envVar,
      status: 'mismatch',
      details: `${priceId}: ${issues.join(', ')}`,
    };
  }

  return { envVar: spec.envVar, status: 'ok' };
}

async function main(): Promise<void> {
  console.log(`Stripe key: ${SECRET_KEY!.startsWith('sk_test_') ? 'TEST mode' : 'LIVE mode'}`);
  console.log(`Vérification de ${EXPECTED.length} Stripe Prices (read-only, séquentiel)…\n`);

  // Séquentiel + retry sur rate limit (cf. retrieveWithRetry). Stripe burst
  // limit en live ≈ 100/s, mais en parallèle les 40 reqs partent en même
  // microseconde et trippent le limiter — l'enchaînement séquentiel évite ça.
  const results: CheckResult[] = [];
  for (const spec of EXPECTED) {
    results.push(await checkPrice(spec));
  }

  const ok = results.filter((r) => r.status === 'ok');
  const missingEnv = results.filter((r) => r.status === 'missing_env');
  const failed = results.filter(
    (r) => r.status === 'not_found' || r.status === 'inactive' || r.status === 'mismatch',
  );

  for (const r of results) {
    const icon = r.status === 'ok' ? '✓' : r.status === 'missing_env' ? '⏭' : '✗';
    const label =
      r.status === 'ok'
        ? 'OK'
        : r.status === 'missing_env'
          ? 'env var absente'
          : r.status.toUpperCase();
    console.log(`  ${icon}  ${r.envVar.padEnd(45)} ${label}${r.details ? ` — ${r.details}` : ''}`);
  }

  console.log(
    `\nRésumé : ${ok.length} OK · ${missingEnv.length} env absente · ${failed.length} échec(s)`,
  );

  if (missingEnv.length > 0) {
    console.log(
      `\nNote : les ${missingEnv.length} env var(s) absente(s) sont normales si ton compte Stripe ne supporte pas la devise (TND souvent) ou si tu n'as pas encore poussé les env vars vers Vercel.`,
    );
  }

  process.exit(failed.length > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('❌ Vérification échouée :', err);
  process.exit(1);
});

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
      const hashIdx = value.indexOf(' #');
      if (hashIdx >= 0) value = value.slice(0, hashIdx).trim();
      if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
      if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
      if (process.env[key] === undefined) process.env[key] = value;
    }
  } catch {
    /* pas de .env.local → on continue avec process.env existant */
  }
}
