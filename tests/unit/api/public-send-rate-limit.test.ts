import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * SEC-010 / FON-021 — /api/contact et /api/newsletter : limitation de débit par
 * IP réelle (en-tête plateforme), plafond partagé côté Convex, adresse stricte.
 */

const mutationMock = vi.fn();
const sendEmailMock = vi.fn();

vi.mock('@/lib/auth/convex-server', () => ({
  getConvexServerClient: () => ({ mutation: mutationMock }),
  convexApi: {
    consumePublicSendQuota: 'newsletter:consumePublicSendQuota',
    newsletterSubscribe: 'newsletter:subscribe',
  },
}));
vi.mock('@/lib/email', () => ({ sendEmail: (...a: unknown[]) => sendEmailMock(...a) }));
vi.mock('@/lib/email/templates', () => ({
  renderContactMessage: () => ({ subject: 's', html: 'h', text: 't' }),
  renderNewsletterSignup: () => ({ subject: 's', html: 'h', text: 't' }),
}));
vi.mock('@/lib/analytics/posthog-server', () => ({
  captureServer: async () => undefined,
  EVENTS: { newsletterSubscribed: 'newsletter_subscribed' },
}));

const VALID_CONTACT = {
  name: 'Awa Diop',
  email: 'awa@exemple.sn',
  subject: 'Une question',
  message: 'Bonjour, je voudrais en savoir plus sur vos forfaits pros.',
};

function post(url: string, body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`http://localhost${url}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

beforeEach(async () => {
  vi.stubEnv('CONVEX_WEBHOOK_SECRET', 'secret');
  mutationMock.mockReset();
  sendEmailMock.mockReset();
  sendEmailMock.mockResolvedValue({ ok: true, messageId: 'm1' });
  const { resetLocalRateLimit } = await import('@/app/api/newsletter/_rate-limit');
  resetLocalRateLimit();
});
afterEach(() => vi.unstubAllEnvs());

describe('trustedClientIp', () => {
  it('préfère l’en-tête posé par la plateforme au X-Forwarded-For forgeable', async () => {
    const { trustedClientIp } = await import('@/app/api/newsletter/_rate-limit');
    const h = (o: Record<string, string>) => new Headers(o);
    expect(trustedClientIp(h({ 'x-real-ip': '9.9.9.9', 'x-forwarded-for': '1.1.1.1' }))).toBe(
      '9.9.9.9',
    );
    expect(trustedClientIp(h({ 'x-vercel-forwarded-for': '8.8.8.8, 7.7.7.7' }))).toBe('8.8.8.8');
  });

  it('en repli, prend la DERNIÈRE entrée de X-Forwarded-For (la première est forgeable)', async () => {
    const { trustedClientIp } = await import('@/app/api/newsletter/_rate-limit');
    expect(trustedClientIp(new Headers({ 'x-forwarded-for': '6.6.6.6, 5.5.5.5' }))).toBe('5.5.5.5');
  });

  it('sans information : clé commune « unknown »', async () => {
    const { trustedClientIp } = await import('@/app/api/newsletter/_rate-limit');
    expect(trustedClientIp(new Headers())).toBe('unknown');
  });
});

describe('POST /api/contact', () => {
  it('429 quand Convex refuse le jeton de débit, sans envoyer d’e-mail', async () => {
    mutationMock.mockResolvedValue({ allow: false, retryAfterMs: 90_000 });
    const { POST } = await import('@/app/api/contact/route');
    const res = await POST(post('/api/contact', VALID_CONTACT, { 'x-real-ip': '4.4.4.4' }));
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('90');
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it('transmet une empreinte de l’IP plateforme (jamais l’IP en clair ni un champ client)', async () => {
    mutationMock.mockResolvedValue({ allow: true });
    const { POST } = await import('@/app/api/contact/route');
    const res = await POST(
      post(
        '/api/contact',
        { ...VALID_CONTACT, ipAddress: '1.2.3.4' },
        { 'x-real-ip': '4.4.4.4', 'x-forwarded-for': '1.2.3.4' },
      ),
    );
    expect(res.status).toBe(200);
    const [, args] = mutationMock.mock.calls[0]!;
    expect(args).toMatchObject({ scope: 'contact', webhookSecret: 'secret' });
    expect(args.key).toMatch(/^[0-9a-f]{24}$/);
    expect(JSON.stringify(args)).not.toContain('4.4.4.4');
  });

  it('plafond local par instance même si Convex est injoignable', async () => {
    mutationMock.mockRejectedValue(new Error('down'));
    const { POST } = await import('@/app/api/contact/route');
    const statuses: number[] = [];
    for (let i = 0; i < 10; i += 1) {
      statuses.push(
        (await POST(post('/api/contact', VALID_CONTACT, { 'x-real-ip': '3.3.3.3' }))).status,
      );
    }
    expect(statuses.slice(0, 8).every((s) => s === 200)).toBe(true);
    expect(statuses.slice(8)).toEqual([429, 429]);
  });
});

describe('POST /api/newsletter', () => {
  it('FON-021 : « <script>@x.test » est rejeté en 400 INVALID_INPUT', async () => {
    const { POST } = await import('@/app/api/newsletter/route');
    const res = await POST(post('/api/newsletter', { email: '<script>@x.test' }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ ok: false, error: 'INVALID_INPUT' });
    expect(mutationMock).not.toHaveBeenCalled();
  });

  it('429 quand le plafond partagé est atteint', async () => {
    mutationMock.mockResolvedValueOnce({ allow: false, retryAfterMs: 5000 });
    const { POST } = await import('@/app/api/newsletter/route');
    const res = await POST(
      post('/api/newsletter', { email: 'ok@exemple.sn' }, { 'x-real-ip': '2.2.2.2' }),
    );
    expect(res.status).toBe(429);
    expect(mutationMock).toHaveBeenCalledTimes(1);
  });

  it('429 quand la mutation Convex répond rateLimited (plafond par adresse)', async () => {
    mutationMock
      .mockResolvedValueOnce({ allow: true })
      .mockResolvedValueOnce({ rateLimited: true, retryAfterMs: 61_000 });
    const { POST } = await import('@/app/api/newsletter/route');
    const res = await POST(
      post('/api/newsletter', { email: 'ok@exemple.sn' }, { 'x-real-ip': '2.2.2.3' }),
    );
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('61');
  });

  it('inscription normale : 200', async () => {
    mutationMock
      .mockResolvedValueOnce({ allow: true })
      .mockResolvedValueOnce({ rateLimited: false, alreadyActive: false, reactivated: false });
    const { POST } = await import('@/app/api/newsletter/route');
    const res = await POST(
      post('/api/newsletter', { email: 'ok@exemple.sn' }, { 'x-real-ip': '2.2.2.4' }),
    );
    expect(res.status).toBe(200);
  });
});
