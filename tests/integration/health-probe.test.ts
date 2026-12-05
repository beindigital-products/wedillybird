import { afterEach, describe, expect, it } from 'vitest';
import { api } from '../../convex/_generated/api';
import * as healthModule from '../../convex/health';
import { PROBE_MAX_FAILURES } from '../../convex/health';
import { newHarness, WEBHOOK_SECRET } from './utils/convex-harness';

/**
 * SEC-011 — `health.verifyWebhookSecret` (query publique, comparaison non
 * constante, essais illimités) est remplacée par `health.probeWebhookBridge` :
 * comparaison en temps constant, échecs plafonnés, jamais la valeur du secret.
 */
describe('health.probeWebhookBridge', () => {
  afterEach(() => {
    process.env.CONVEX_WEBHOOK_SECRET = WEBHOOK_SECRET;
  });

  it("l'ancienne query publique n'existe plus", () => {
    expect(healthModule).not.toHaveProperty('verifyWebhookSecret');
  });

  it('bon secret : ok', async () => {
    const t = newHarness();
    expect(await t.mutation(api.health.probeWebhookBridge, { secret: WEBHOOK_SECRET })).toEqual({
      ok: true,
    });
  });

  it('mauvais secret : MISMATCH, sans rien révéler', async () => {
    const t = newHarness();
    const res = await t.mutation(api.health.probeWebhookBridge, { secret: 'nope' });
    expect(res).toEqual({ ok: false, reason: 'MISMATCH' });
    expect(JSON.stringify(res)).not.toContain(WEBHOOK_SECRET);
  });

  it('env absente côté Convex : NOT_CONFIGURED', async () => {
    const t = newHarness();
    delete process.env.CONVEX_WEBHOOK_SECRET;
    expect(await t.mutation(api.health.probeWebhookBridge, { secret: 'x' })).toEqual({
      ok: false,
      reason: 'NOT_CONFIGURED',
    });
  });

  it('plafonne les échecs : passé le plafond, même le bon secret est refusé', async () => {
    const t = newHarness();
    for (let i = 0; i < PROBE_MAX_FAILURES; i += 1) {
      const r = await t.mutation(api.health.probeWebhookBridge, { secret: `guess-${i}` });
      expect(r).toEqual({ ok: false, reason: 'MISMATCH' });
    }
    expect(await t.mutation(api.health.probeWebhookBridge, { secret: 'guess-more' })).toEqual({
      ok: false,
      reason: 'RATE_LIMITED',
    });
    expect(await t.mutation(api.health.probeWebhookBridge, { secret: WEBHOOK_SECRET })).toEqual({
      ok: false,
      reason: 'RATE_LIMITED',
    });
  });
});
