import { convexApi, getConvexServerClient } from '@/lib/auth/convex-server';

/**
 * Limitation de débit des points d'envoi publics (`/api/contact`,
 * `/api/newsletter`) — SEC-010.
 *
 * Deux couches :
 *  1. un compteur mémoire par instance (rapide, borne le gros du bruit même si
 *     Convex est injoignable) ;
 *  2. un compteur partagé dans Convex (`newsletter.consumePublicSendQuota`,
 *     gardé par `CONVEX_WEBHOOK_SECRET`) : plafond par IP ET plafond global,
 *     valable d'une instance serverless à l'autre.
 *
 * L'IP vient d'un en-tête posé par la plateforme, jamais d'un champ du
 * formulaire (cf. {@link trustedClientIp}).
 */

export type PublicSendScope = 'contact' | 'newsletter';

const LOCAL_MAX = 8;
const LOCAL_WINDOW_MS = 10 * 60 * 1000;
const LOCAL_MAX_KEYS = 5000;
const localHits = new Map<string, number[]>();

/**
 * IP de l'appelant, de façon prudente :
 *  - Vercel pose `x-real-ip` / `x-vercel-forwarded-for` à partir de la
 *    connexion réelle et écrase les valeurs envoyées par le client : à préférer ;
 *  - `x-forwarded-for` n'est qu'un repli, et on prend sa DERNIÈRE entrée (celle
 *    ajoutée par le proxy le plus proche) : la première est librement forgeable
 *    par le client (`X-Forwarded-For: 1.2.3.4` faisait changer de seau à chaque
 *    requête).
 * Sans aucune information : clé commune `unknown` (seau partagé, donc plus
 * strict, jamais plus permissif).
 */
export function trustedClientIp(headers: Pick<Headers, 'get'>): string {
  const platform = headers.get('x-vercel-forwarded-for') ?? headers.get('x-real-ip');
  if (platform?.trim()) return platform.split(',')[0]!.trim();
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const parts = forwarded
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    const last = parts[parts.length - 1];
    if (last) return last;
  }
  return 'unknown';
}

async function fingerprint(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest).slice(0, 12))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function localAllow(key: string, now: number): boolean {
  const recent = (localHits.get(key) ?? []).filter((t) => now - t < LOCAL_WINDOW_MS);
  if (recent.length >= LOCAL_MAX) {
    localHits.set(key, recent);
    return false;
  }
  recent.push(now);
  if (!localHits.has(key) && localHits.size >= LOCAL_MAX_KEYS) {
    const oldest = localHits.keys().next().value;
    if (oldest !== undefined) localHits.delete(oldest);
  }
  localHits.set(key, recent);
  return true;
}

/** Vide le compteur mémoire (tests). */
export function resetLocalRateLimit(): void {
  localHits.clear();
}

export type QuotaDecision = { allowed: true } | { allowed: false; retryAfterSec: number };

export async function checkPublicSendQuota(
  scope: PublicSendScope,
  headers: Pick<Headers, 'get'>,
): Promise<QuotaDecision> {
  const ip = trustedClientIp(headers);
  const key = await fingerprint(`${scope}:${ip}`);
  const now = Date.now();

  if (!localAllow(key, now)) {
    return { allowed: false, retryAfterSec: Math.ceil(LOCAL_WINDOW_MS / 1000) };
  }

  const secret = process.env.CONVEX_WEBHOOK_SECRET;
  if (!secret) return { allowed: true };
  try {
    const decision = await getConvexServerClient().mutation(convexApi.consumePublicSendQuota, {
      webhookSecret: secret,
      scope,
      key,
    });
    if (!decision.allow) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil(decision.retryAfterMs / 1000)),
      };
    }
  } catch (err) {
    // Convex injoignable : la couche mémoire a déjà borné le débit.
    console.error('[rate-limit] shared quota unavailable', err);
  }
  return { allowed: true };
}

export function tooManyRequests(retryAfterSec: number): Response {
  return Response.json(
    { ok: false, error: 'RATE_LIMITED' },
    { status: 429, headers: { 'Retry-After': String(retryAfterSec) } },
  );
}
