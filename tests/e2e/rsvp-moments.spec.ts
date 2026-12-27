import { expect, test, type Page } from '@playwright/test';
import { callConvex, useMemBackend } from './utils/mem-backend';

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
