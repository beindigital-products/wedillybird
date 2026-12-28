import { expect, test, type Page } from '@playwright/test';
import { TEST_USERS } from '../../lib/dev/test-users';
import { callConvex, signInByEmail, useMemBackend } from './utils/mem-backend';

/**
 * Réponse par moment, côté invité, dans un vrai navigateur (desktop + mobile)
 * contre les vraies fonctions Convex : cérémonie, dîner, brunch ; un invité
 * convié à la cérémonie seule ; le plan de table n'arrive que pour qui vient
 * au dîner.
 */
async function skipCinematic(page: Page) {
  await page
    .getByRole('button', { name: 'Passer la cinématique' })
    .click({ timeout: 4000 })
    .catch(() => undefined);
}

interface Seeded {
  ownerId: string;
  eventId: string;
  tokens: { full: string; ceremonyOnly: string };
  guestIds: { full: string; ceremonyOnly: string };
}

async function seed(): Promise<Seeded> {
  const users = await callConvex<Array<{ phone: string; userId: string }>>(
    'mutation',
    'seed:seedTestUsers',
  );
  const fx = await callConvex<{ premium: { ownerPhone: string; eventId: string } }>(
    'mutation',
    'seed:seedTierFixtures',
  );
  const ownerId = users.find((u) => u.phone === fx.premium.ownerPhone)!.userId;
  const eventId = fx.premium.eventId;
  const base = Date.now() + 90 * 24 * 3600 * 1000;

  await callConvex(
    'mutation',
    'events:updateMoments',
    {
      eventId,
      moments: [
        { id: 'cer', label: 'Cérémonie', startsAt: base },
        { id: 'din', label: 'Dîner', startsAt: base + 5 * 3600 * 1000, seated: true },
        { id: 'bru', label: 'Brunch du lendemain', startsAt: base + 24 * 3600 * 1000 },
      ],
    },
    ownerId,
  );
  for (const name of ['Aminata Diallo', 'Oncle Paul']) {
    await callConvex(
      'mutation',
      'guests:add',
      { eventId, fullName: name, plusOnesAllowed: 0 },
      ownerId,
    );
  }
  await callConvex(
    'mutation',
    'seating:createTable',
    { eventId, name: 'Table des Pivoines', capacity: 8 },
    ownerId,
  );
  const guests = await callConvex<Array<{ _id: string; fullName: string; qrCodeToken: string }>>(
    'query',
    'guests:listByEvent',
    { eventId },
    ownerId,
  );
  const full = guests.find((g) => g.fullName === 'Aminata Diallo')!;
  const paul = guests.find((g) => g.fullName === 'Oncle Paul')!;
  await callConvex(
    'mutation',
    'guests:setMoments',
    { eventId, guestIds: [paul._id], momentIds: ['cer'] },
    ownerId,
  );
  return {
    ownerId,
    eventId,
    tokens: { full: full.qrCodeToken, ceremonyOnly: paul.qrCodeToken },
    guestIds: { full: full._id, ceremonyOnly: paul._id },
  };
}

test.describe('Réponse par moment — invité', () => {
  useMemBackend();

  test('répond moment par moment, puis reçoit sa table', async ({ page }) => {
    const { token, ownerId, eventId, guestId } = await seed().then((s) => ({
      token: s.tokens.full,
      ownerId: s.ownerId,
      eventId: s.eventId,
      guestId: s.guestIds.full,
    }));
    await callConvex(
      'mutation',
      'events:setInvitationSections',
      { eventId, sections: { seating: { shared: true } } },
      ownerId,
    );

    await page.goto(`/fr/i/${token}`);
    await skipCinematic(page);
    const form = page.getByTestId('rsvp-moments');
    await expect(form).toBeVisible();
    await expect(page.getByTestId('rsvp-moment-cer')).toBeVisible();
    await expect(page.getByTestId('rsvp-moment-din')).toBeVisible();
    await expect(page.getByTestId('rsvp-moment-bru')).toBeVisible();

    if (process.env.SHOTS) {
      await form.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: `${process.env.SHOTS}/moments-${test.info().project.name}.png`,
      });
    }

    // Envoi incomplet : refusé, message clair.
    await page.getByTestId('rsvp-moment-cer-attending').click();
    await page.getByTestId('submit-rsvp').click();
    await expect(page.locator('#rsvp-error')).toContainText('chacun des moments');

    await page.getByTestId('rsvp-moment-din-attending').click();
    await page.getByTestId('rsvp-moment-bru-declined').click();
    await page.getByTestId('submit-rsvp').click();
    await expect(page.getByTestId('rsvp-success')).toBeVisible();

    // Pas de défilement horizontal (téléphone).
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);

    // Côté organisateur : statut global dérivé + réponses par moment.
    const guests = await callConvex<
      Array<{
        _id: string;
        rsvpStatus: string;
        momentRsvps?: Array<{ momentId: string; status: string }>;
      }>
    >('query', 'guests:listByEvent', { eventId }, ownerId);
    const me = guests.find((g) => g._id === guestId)!;
    expect(me.rsvpStatus).toBe('attending');
    expect(me.momentRsvps?.map((a) => `${a.momentId}:${a.status}`)).toEqual([
      'cer:attending',
      'din:attending',
      'bru:declined',
    ]);

    // Il dîne : « Votre table » apparaît.
    await page.goto(`/fr/i/${token}`);
    await skipCinematic(page);
    await expect(page.getByTestId('guest-seating')).toBeVisible();
  });

  test('un invité convié à la cérémonie seule ne voit que la cérémonie, sans table', async ({
    page,
  }) => {
    const s = await seed();
    await callConvex(
      'mutation',
      'events:setInvitationSections',
      { eventId: s.eventId, sections: { seating: { shared: true } } },
      s.ownerId,
    );
    await page.goto(`/fr/i/${s.tokens.ceremonyOnly}`);
    await skipCinematic(page);
    await expect(page.getByTestId('rsvp-moment-cer')).toBeVisible();
    await expect(page.getByTestId('rsvp-moment-din')).toHaveCount(0);
    await expect(page.getByTestId('rsvp-moment-bru')).toHaveCount(0);

    await page.getByTestId('rsvp-moment-cer-attending').click();
    await page.getByTestId('submit-rsvp').click();
    await expect(page.getByTestId('rsvp-success')).toBeVisible();

    await page.goto(`/fr/i/${s.tokens.ceremonyOnly}`);
    await skipCinematic(page);
    await expect(page.getByTestId('guest-seating')).toHaveCount(0);

    // Plan de table côté organisateur : il n'a pas de place à trouver.
    const plan = await callConvex<{ unassigned: Array<{ fullName: string }> }>(
      'query',
      'seating:getSeatingPlan',
      { eventId: s.eventId },
      s.ownerId,
    );
    expect(plan.unassigned.map((u) => u.fullName)).not.toContain('Oncle Paul');
  });
});

test.describe('Page invité — agenda par moment', () => {
  useMemBackend();

  test('un invité du brunch seul enregistre l’heure du brunch', async ({ page }) => {
    const s = await seed();
    await callConvex(
      'mutation',
      'guests:setMoments',
      { eventId: s.eventId, guestIds: [s.guestIds.ceremonyOnly], momentIds: ['bru'] },
      s.ownerId,
    );
    await page.goto(`/fr/i/${s.tokens.ceremonyOnly}`);
    await skipCinematic(page);
    const list = page.getByTestId('invitation-moments');
    await expect(list).toContainText('Brunch du lendemain');
    await expect(list).not.toContainText('Cérémonie');
    const cal = page.getByTestId('moments-calendar');
    await expect(cal.getByRole('group')).toHaveCount(1);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      cal.getByRole('button').first().click(),
    ]);
    const path = await download.path();
    const ics = (await import('node:fs')).readFileSync(path, 'utf8');
    expect(ics).toContain('Brunch du lendemain');
    expect(ics).not.toContain('Cérémonie');
  });
});

test.describe('Réponse par moment — organisateur', () => {
  useMemBackend();

  test('éditeur de moments, liste d’invités et pointage', async ({ page }) => {
    const users = await callConvex<Array<{ phone: string; userId: string }>>(
      'mutation',
      'seed:seedTestUsers',
    );
    const fx = await callConvex<{ premium: { ownerPhone: string; eventId: string } }>(
      'mutation',
      'seed:seedTierFixtures',
    );
    const ownerId = users.find((u) => u.phone === fx.premium.ownerPhone)!.userId;
    const eventId = fx.premium.eventId;
    const email = TEST_USERS.find((u) => u.phone === fx.premium.ownerPhone)!.email;
    await signInByEmail(page, email);

    // 1. Éditeur : ajouter deux moments depuis les suggestions, enregistrer.
    await page.goto(`/fr/events/${eventId}/edit`);
    const editor = page.getByTestId('moments-editor');
    await expect(editor).toBeVisible();
    await editor.getByRole('button', { name: 'Cérémonie', exact: true }).click();
    await editor.getByRole('button', { name: 'Ajouter un moment' }).click();
    await editor.getByLabel('Nom du moment').nth(1).fill('Dîner');
    await editor.getByRole('button', { name: 'Enregistrer les moments' }).click();
    await expect(editor.getByText('Moments enregistrés.')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);

    // 2. Liste d'invités : compteurs par moment, pastilles, sélection en lot.
    await callConvex(
      'mutation',
      'guests:add',
      { eventId, fullName: 'Awa Moment', plusOnesAllowed: 0 },
      ownerId,
    );
    await page.goto(`/fr/events/${eventId}/guests`);
    await expect(page.getByTestId('moments-summary')).toBeVisible();
    const row = page.getByTestId('guest-row').filter({ hasText: 'Awa Moment' });
    await expect(row.getByTestId('guest-moment-chips')).toBeVisible();
    await row.getByTestId('guest-select').check();
    const bar = page.getByTestId('moments-bulk-bar');
    await expect(bar).toBeVisible();
    await bar.getByTestId('moment-pick-' + (await momentIds(ownerId, eventId))[1]).uncheck();
    await bar.getByRole('button', { name: 'Appliquer' }).click();
    await expect(bar).toHaveCount(0);
    await expect(row.getByTestId('guest-moment-chips').getByRole('listitem')).toHaveCount(1);

    // 3. Pointage : un onglet par moment.
    await page.goto(`/fr/events/${eventId}/check-in`);
    const tabs = page.getByTestId('checkin-moments');
    await expect(tabs).toBeVisible();
    await expect(tabs.getByRole('tab')).toHaveCount(2);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
  });
});

async function momentIds(ownerId: string, eventId: string): Promise<string[]> {
  const ev = await callConvex<{ moments?: Array<{ id: string }> }>(
    'query',
    'events:getById',
    { eventId },
    ownerId,
  );
  return (ev.moments ?? []).map((m) => m.id);
}
