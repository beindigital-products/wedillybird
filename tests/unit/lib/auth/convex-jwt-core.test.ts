import { describe, expect, it } from 'vitest';
import {
  generateConvexAuthKeyPair,
  signConvexJwt,
  verifyConvexJwt,
} from '@/lib/auth/convex-jwt-core';
import { CONVEX_AUTH_AUDIENCE, CONVEX_AUTH_ISSUER } from '@/convex/lib/authConstants';

function decodePart(token: string, index: number): Record<string, unknown> {
  const part = token.split('.')[index] as string;
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as Record<string, unknown>;
}

describe('convex-jwt-core', () => {
  it('signs a RS256 token that verifies against the public JWKS', async () => {
    const { privateKeyPem, jwks } = await generateConvexAuthKeyPair();
    const token = await signConvexJwt({ privateKeyPem, subject: 'user_123' });

    expect(decodePart(token, 0)).toMatchObject({ alg: 'RS256', typ: 'JWT' });
    expect(decodePart(token, 1)).toMatchObject({
      sub: 'user_123',
      iss: CONVEX_AUTH_ISSUER,
      aud: CONVEX_AUTH_AUDIENCE,
    });

    const claims = await verifyConvexJwt(token, jwks);
    expect(claims?.sub).toBe('user_123');
  });

  it('mints a short-lived token (10 minutes by default)', async () => {
    const { privateKeyPem } = await generateConvexAuthKeyPair();
    const token = await signConvexJwt({ privateKeyPem, subject: 'u', now: 1_000_000 });
    const claims = decodePart(token, 1);
    expect(claims.iat).toBe(1000);
    expect(claims.exp).toBe(1000 + 600);
  });

  it('rejects an expired token', async () => {
    const { privateKeyPem, jwks } = await generateConvexAuthKeyPair();
    const token = await signConvexJwt({ privateKeyPem, subject: 'u', now: Date.now() - 3_600_000 });
    expect(await verifyConvexJwt(token, jwks)).toBeNull();
  });

  it('rejects a token signed by another key', async () => {
    const a = await generateConvexAuthKeyPair();
    const b = await generateConvexAuthKeyPair();
    const token = await signConvexJwt({ privateKeyPem: a.privateKeyPem, subject: 'u' });
    expect(await verifyConvexJwt(token, b.jwks)).toBeNull();
  });

  it('rejects a tampered payload', async () => {
    const { privateKeyPem, jwks } = await generateConvexAuthKeyPair();
    const token = await signConvexJwt({ privateKeyPem, subject: 'victim' });
    const [h, , s] = token.split('.');
    const forged = Buffer.from(JSON.stringify({ ...decodePart(token, 1), sub: 'admin' })).toString(
      'base64url',
    );
    expect(await verifyConvexJwt(`${h}.${forged}.${s}`, jwks)).toBeNull();
  });

  it('rejects alg=none and garbage', async () => {
    const { jwks } = await generateConvexAuthKeyPair();
    const header = Buffer.from('{"alg":"none"}').toString('base64url');
    const body = Buffer.from('{"sub":"admin"}').toString('base64url');
    expect(await verifyConvexJwt(`${header}.${body}.`, jwks)).toBeNull();
    expect(await verifyConvexJwt('not-a-jwt', jwks)).toBeNull();
    expect(await verifyConvexJwt('', jwks)).toBeNull();
  });

  it('accepts a PEM whose newlines are escaped as \\n (env var friendly)', async () => {
    const { privateKeyPem, jwks } = await generateConvexAuthKeyPair();
    const token = await signConvexJwt({
      privateKeyPem: privateKeyPem.replace(/\n/g, '\\n'),
      subject: 'u',
    });
    expect((await verifyConvexJwt(token, jwks))?.sub).toBe('u');
  });
});
