// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConvexHttpClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';
import { generateConvexAuthKeyPair, signConvexJwt } from '@/lib/auth/convex-jwt-core';

/**
 * Chemin d'authentification du backend en mémoire : le jeton Bearer est vérifié
 * (signature) puis l'appel s'exécute sous `withIdentity`. Tout jeton douteux
 * donne un appel ANONYME.
 */
const PORT = 3400 + Math.floor(Math.random() * 400);
const BASE = `http://127.0.0.1:${PORT}`;

const whoAmI = makeFunctionReference<'query'>('users:getById');

let privateKeyPem: string;
let otherKeyPem: string;
let close: () => Promise<void>;
let userId: string;

async function seedUser(): Promise<string> {
  const res = await fetch(`${BASE}/__test__/call`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'mutation',
      path: 'seed:seedEmailOnlyUser',
      args: { email: 'mem-auth@wedillybird.test' },
    }),
  });
  const body = (await res.json()) as { value: { userId: string } };
  return body.value.userId;
}

beforeAll(async () => {
  const pair = await generateConvexAuthKeyPair();
  privateKeyPem = pair.privateKeyPem;
  otherKeyPem = (await generateConvexAuthKeyPair()).privateKeyPem;
  process.env.CONVEX_AUTH_JWKS = JSON.stringify(pair.jwks);
  process.env.CONVEX_MEM_PORT = String(PORT);
  const { startConvexMemServer } = await import('../../e2e/support/convex-mem-server');
  ({ close } = await startConvexMemServer());
  userId = await seedUser();
});

afterAll(async () => {
  await close?.();
});

function clientWith(token?: string): ConvexHttpClient {
  const client = new ConvexHttpClient(BASE);
  if (token) client.setAuth(token);
  return client;
}

describe('convex-mem-server — authentification Bearer', () => {
  it('anonyme sans jeton : UNAUTHENTICATED', async () => {
    await expect(clientWith().query(whoAmI, {})).rejects.toThrow('UNAUTHENTICATED');
  });

  it('jeton valide : identité résolue (sub = users._id)', async () => {
    const token = await signConvexJwt({ privateKeyPem, subject: userId });
    expect(await clientWith(token).query(whoAmI, {})).toMatchObject({
      _id: userId,
      role: 'couple',
    });
  });

  it('jeton signé par une autre clé : traité en anonyme', async () => {
    const token = await signConvexJwt({ privateKeyPem: otherKeyPem, subject: userId });
    await expect(clientWith(token).query(whoAmI, {})).rejects.toThrow('UNAUTHENTICATED');
  });

  it('jeton expiré : traité en anonyme', async () => {
    const token = await signConvexJwt({
      privateKeyPem,
      subject: userId,
      now: Date.now() - 3_600_000,
    });
    await expect(clientWith(token).query(whoAmI, {})).rejects.toThrow('UNAUTHENTICATED');
  });

  it('jeton non signé (alg=none) : traité en anonyme', async () => {
    const h = Buffer.from('{"alg":"none"}').toString('base64url');
    const p = Buffer.from(JSON.stringify({ sub: userId })).toString('base64url');
    await expect(clientWith(`${h}.${p}.`).query(whoAmI, {})).rejects.toThrow('UNAUTHENTICATED');
  });

  it('les endpoints /__test__/* restent accessibles sans jeton', async () => {
    const res = await fetch(`${BASE}/__test__/health`);
    expect(res.status).toBe(200);
  });
});
