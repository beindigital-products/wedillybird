/**
 * Cœur crypto des JWT Convex (RS256, WebCrypto uniquement — aucune dépendance).
 *
 * Volontairement SANS `import 'server-only'` : il est aussi chargé par le
 * backend Convex en mémoire des tests E2E (`tests/e2e/support`), sous Vite, où
 * le marqueur ne se résout pas. L'accès aux variables d'environnement et à la
 * session vit dans `convex-jwt.ts` (server-only), pas ici.
 */
import {
  CONVEX_AUTH_AUDIENCE,
  CONVEX_AUTH_ISSUER,
  CONVEX_JWT_TTL_SECONDS,
} from '../../convex/lib/authConstants';

const RSA_SIGN = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } as const;

export interface JsonWebKeySet {
  keys: Array<JsonWebKey & { kid?: string; alg?: string; use?: string }>;
}

export interface ConvexJwtClaims {
  sub: string;
  iss: string;
  aud: string;
  iat: number;
  exp: number;
}

function b64urlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

const textEncoder = new TextEncoder();

function toPem(der: ArrayBuffer): string {
  const b64 = btoa(String.fromCharCode(...new Uint8Array(der)));
  const lines = b64.match(/.{1,64}/g) ?? [];
  return `-----BEGIN PRIVATE KEY-----\n${lines.join('\n')}\n-----END PRIVATE KEY-----\n`;
}

/** PEM PKCS#8 → DER. Tolère les `\n` littéraux (variable d'environnement sur une ligne). */
function pemToDer(pem: string): ArrayBuffer {
  const body = pem
    .replace(/\\n/g, '\n')
    .replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const bytes = b64urlDecode(body.replace(/\+/g, '-').replace(/\//g, '_'));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

const keyCache = new Map<string, Promise<CryptoKey>>();

function importPrivateKey(pem: string): Promise<CryptoKey> {
  let key = keyCache.get(pem);
  if (!key) {
    key = crypto.subtle.importKey('pkcs8', pemToDer(pem), RSA_SIGN, false, ['sign']);
    keyCache.set(pem, key);
  }
  return key;
}

/** Identifiant stable de clé (`kid`) : empreinte du modulus public. */
async function thumbprint(n: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(n));
  return b64urlEncode(new Uint8Array(digest)).slice(0, 16);
}

/**
 * Génère une paire RSA 2048. `privateKeyPem` → `CONVEX_AUTH_PRIVATE_KEY` (Next),
 * `jwks` → `CONVEX_AUTH_JWKS` (variable d'environnement Convex, JSON.stringify).
 */
export async function generateConvexAuthKeyPair(): Promise<{
  privateKeyPem: string;
  jwks: JsonWebKeySet;
}> {
  const pair = await crypto.subtle.generateKey(
    { ...RSA_SIGN, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) },
    true,
    ['sign', 'verify'],
  );
  const pkcs8 = await crypto.subtle.exportKey('pkcs8', pair.privateKey);
  const publicJwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
  return {
    privateKeyPem: toPem(pkcs8),
    jwks: {
      keys: [
        {
          kty: publicJwk.kty,
          n: publicJwk.n,
          e: publicJwk.e,
          alg: 'RS256',
          use: 'sig',
          kid: await thumbprint(publicJwk.n as string),
        },
      ],
    },
  };
}

/** `kid` à poser dans l'en-tête, déduit du modulus de la clé privée. */
async function keyIdOf(pem: string): Promise<string> {
  const der = pemToDer(pem);
  const key = await crypto.subtle.importKey('pkcs8', der, RSA_SIGN, true, ['sign']);
  const jwk = await crypto.subtle.exportKey('jwk', key);
  return thumbprint(jwk.n as string);
}

const kidCache = new Map<string, Promise<string>>();

export interface SignConvexJwtOptions {
  privateKeyPem: string;
  /** `_id` du document `users`. */
  subject: string;
  /** Epoch ms (tests). Défaut : maintenant. */
  now?: number;
  ttlSeconds?: number;
}

export async function signConvexJwt(opts: SignConvexJwtOptions): Promise<string> {
  const key = await importPrivateKey(opts.privateKeyPem);
  let kid = kidCache.get(opts.privateKeyPem);
  if (!kid) {
    kid = keyIdOf(opts.privateKeyPem);
    kidCache.set(opts.privateKeyPem, kid);
  }
  const iat = Math.floor((opts.now ?? Date.now()) / 1000);
  const claims: ConvexJwtClaims = {
    sub: opts.subject,
    iss: CONVEX_AUTH_ISSUER,
    aud: CONVEX_AUTH_AUDIENCE,
    iat,
    exp: iat + (opts.ttlSeconds ?? CONVEX_JWT_TTL_SECONDS),
  };
  const header = { alg: 'RS256', typ: 'JWT', kid: await kid };
  const signingInput = `${b64urlEncode(textEncoder.encode(JSON.stringify(header)))}.${b64urlEncode(
    textEncoder.encode(JSON.stringify(claims)),
  )}`;
  const signature = await crypto.subtle.sign(RSA_SIGN, key, textEncoder.encode(signingInput));
  return `${signingInput}.${b64urlEncode(new Uint8Array(signature))}`;
}

/**
 * Vérifie signature (clé publique du JWKS), `alg`, `iss`, `aud` et expiration.
 * Renvoie les claims, ou `null` pour TOUT défaut (jamais d'exception).
 */
export async function verifyConvexJwt(
  token: string,
  jwks: JsonWebKeySet,
  now: number = Date.now(),
): Promise<ConvexJwtClaims | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [h, p, s] = parts as [string, string, string];
    const header = JSON.parse(new TextDecoder().decode(b64urlDecode(h))) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256') return null;

    const candidates = jwks.keys.filter((k) => !header.kid || !k.kid || k.kid === header.kid);
    let valid = false;
    for (const jwk of candidates) {
      const publicKey = await crypto.subtle.importKey('jwk', jwk, RSA_SIGN, false, ['verify']);
      if (
        await crypto.subtle.verify(
          RSA_SIGN,
          publicKey,
          b64urlDecode(s) as BufferSource,
          textEncoder.encode(`${h}.${p}`),
        )
      ) {
        valid = true;
        break;
      }
    }
    if (!valid) return null;

    const claims = JSON.parse(new TextDecoder().decode(b64urlDecode(p))) as ConvexJwtClaims;
    if (claims.iss !== CONVEX_AUTH_ISSUER || claims.aud !== CONVEX_AUTH_AUDIENCE) return null;
    if (typeof claims.sub !== 'string' || claims.sub === '') return null;
    if (typeof claims.exp !== 'number' || claims.exp * 1000 <= now) return null;
    return claims;
  } catch {
    return null;
  }
}
