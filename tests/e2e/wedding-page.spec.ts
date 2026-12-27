import { expect, test, type Page } from '@playwright/test';
import { TEST_USERS } from '../../lib/dev/test-users';
import { callConvex, signInByEmail, useMemBackend } from './utils/mem-backend';

/**
 * Page de mariage côté invité : programme, galerie, rubriques, annonce, et
 * « Votre table » une fois la présence confirmée. Backend Convex en mémoire.
 */
/** Passe l'ouverture animée si elle est encore à l'écran (elle peut se terminer seule). */
async function skipCinematic(page: Page) {
  await page
    .getByRole('button', { name: 'Passer la cinématique' })
    .click({ timeout: 4000 })
    .catch(() => undefined);
}

interface Seeded {
  ownerPhone: string;
  guestId: string;
  token: string;
  ownerId: string;
  eventId: string;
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

  await callConvex(
    'mutation',
    'guests:add',
    { eventId, fullName: 'Aminata Diallo', plusOnesAllowed: 1 },
    ownerId,
  );
  const guests = await callConvex<Array<{ _id: string; fullName: string; qrCodeToken: string }>>(
    'query',
    'guests:listByEvent',
    { eventId },
    ownerId,
  );
  const me = guests.find((g) => g.fullName === 'Aminata Diallo')!;

  await callConvex(
    'mutation',
    'coupleSpace:setCeremonySchedule',
    {
      eventId,
      schedule: [
        { time: '15 h 00', title: 'Cérémonie', note: 'Jardin des Oliviers' },
        { time: '19 h 30', title: 'Dîner' },
      ],
    },
    ownerId,
  );
  await callConvex(
    'mutation',
    'events:setInvitationSections',
    {
      eventId,
      sections: {
        announcement: { text: 'Pensez à un petit gilet : la cérémonie est en extérieur.' },
        seating: { shared: true },
        story: { text: 'Nous nous sommes rencontrés à Lyon, un soir de pluie.' },
        faq: [{ q: 'Y a-t-il un parking ?', a: 'Oui, gratuit sur place.' }],
        gifts: { holder: 'A & B', account: 'FR76 3000 1234 5678' },
      },
    },
    ownerId,
  );
  return {
    ownerPhone: fx.premium.ownerPhone,
    guestId: me._id,
    token: me.qrCodeToken,
    ownerId,
    eventId,
  };
}

test.describe('Page de mariage — invité', () => {
  useMemBackend();

  test('affiche programme, rubriques et annonce ; la table arrive après la confirmation', async ({
    page,
  }) => {
    const { token, ownerId, eventId } = await seed();

    // Avant confirmation : ni table, ni bloc « Votre table ».
    await page.goto(`/fr/i/${token}`);
    await skipCinematic(page);
    await expect(page.getByText('Pensez à un petit gilet')).toBeVisible();
    await expect(page.getByText('Cérémonie', { exact: true })).toBeVisible();
    await expect(page.getByText('Y a-t-il un parking ?')).toBeVisible();
    await expect(page.getByTestId('guest-seating')).toHaveCount(0);

    // Confirmation avant placement : message d'attente.
    await callConvex('mutation', 'rsvps:submit', {
      token,
      rsvpStatus: 'attending',
      plusOnesNames: [],
    });
    await page.goto(`/fr/i/${token}`);
    await skipCinematic(page);
    await expect(page.getByTestId('guest-seating')).toContainText('Votre table arrive bientôt');

    // Le couple place l'invité : la table s'affiche.
    const { tableId } = await callConvex<{ tableId: string }>(
      'mutation',
      'seating:createTable',
      { eventId, name: 'Table des Pivoines', capacity: 8 },
      ownerId,
    );
    const guests = await callConvex<Array<{ _id: string; fullName: string }>>(
      'query',
      'guests:listByEvent',
      { eventId },
      ownerId,
    );
    const me = guests.find((g) => g.fullName === 'Aminata Diallo')!;
    await callConvex(
      'mutation',
      'seating:assignSeat',
      { eventId, guestId: me._id, memberIndex: 0, tableId },
      ownerId,
    );
    await page.goto(`/fr/i/${token}`);
    await skipCinematic(page);
    await expect(page.getByTestId('guest-seating')).toContainText('Table des Pivoines');
    // Barre de navigation de la page : une entrée par rubrique remplie, qui mène à son ancre.
    const nav = page.getByTestId('wedding-page-nav');
    await expect(nav).toContainText('Programme');
    await nav.getByRole('link', { name: 'Réponse' }).click();
    await expect(page.locator('#rsvp')).toBeInViewport();
    // Pas de défilement horizontal (la plupart des invités ouvrent la page sur téléphone).
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);
    if (process.env.SHOTS) {
      await page.getByRole('button', { name: 'Continuer sans accepter' }).click();
      // Les rubriques se révèlent au scroll : on parcourt la page avant la capture.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 400) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 120));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${process.env.SHOTS}/guest-full.png`, fullPage: true });
    }
  });

  test('affiche le plan de la salle avec la table de l’invité et ses voisins', async ({ page }) => {
    const { guestId, token, ownerId, eventId } = await seed();
    await callConvex(
      'mutation',
      'coupleSpace:saveRoom',
      {
        eventId,
        name: 'Salle des fêtes',
        widthM: 18,
        lengthM: 12,
        floor: 'parquet',
        elements: [
          { id: 'e1', kind: 'dancefloor', x: 9, y: 8.5, w: 5, h: 4, rotation: 0 },
          { id: 'e2', kind: 'bar', x: 15, y: 1.5, w: 3.6, h: 0.8, rotation: 0 },
          { id: 'e3', kind: 'entrance', x: 9, y: 11.8, w: 1.8, h: 0.4, rotation: 0 },
        ],
      },
      ownerId,
    );
    const tableIds: string[] = [];
    for (const [i, [x, y]] of [
      [4, 3],
      [9, 3],
      [4, 8],
    ].entries()) {
      const r = await callConvex<{ tableId?: string; id?: string }>(
        'mutation',
        'coupleSpace:upsertTable',
        {
          eventId,
          name: `Table ${i + 1}`,
          shape: 'round',
          capacity: 8,
          x,
          y,
          rotation: 0,
        },
        ownerId,
      );
      tableIds.push((r.tableId ?? r.id ?? (r as unknown as string)) as string);
    }
    await callConvex('mutation', 'rsvps:submit', { token, rsvpStatus: 'attending' });
    await callConvex(
      'mutation',
      'coupleSpace:assignGuestTable',
      { guestId, tableId: tableIds[1] },
      ownerId,
    );
    await callConvex(
      'mutation',
      'events:setInvitationSections',
      { eventId, sections: { seating: { shared: true, showNeighbors: true } } },
      ownerId,
    );
    await page.goto(`/fr/i/${token}`);
    await skipCinematic(page);
    const card = page.getByTestId('guest-seating');
    await expect(card).toContainText('Table 2');
    await expect(card.getByRole('img', { name: /Plan de la salle/ })).toBeVisible();
    if (process.env.SHOTS) {
      await page.getByRole('button', { name: 'Continuer sans accepter' }).click();
      await card.scrollIntoViewIfNeeded();
      await page.waitForTimeout(800);
      await card.screenshot({ path: `${process.env.SHOTS}/seating-card.png` });
    }
  });

  test('le couple règle le contenu de sa page depuis son espace', async ({ page }) => {
    const { ownerPhone, token, eventId } = await seed();
    const ownerEmail = TEST_USERS.find((u) => u.phone === ownerPhone)!.email;
    await signInByEmail(page, ownerEmail);
    await page.goto(`/fr/events/${eventId}/edit`);
    const editor = page.getByTestId('wedding-page-editor');
    await editor.scrollIntoViewIfNeeded();
    await editor.getByLabel('Annonce en haut de page').fill('Navette à 14 h devant la mairie.');
    await editor.getByRole('button', { name: /Notre histoire/ }).click();
    await editor.getByLabel('Votre histoire').fill('Rencontrés à Dakar en 2019.');
    if (process.env.SHOTS) await editor.screenshot({ path: `${process.env.SHOTS}/editor.png` });
    await editor.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(editor.getByRole('status')).toContainText('Enregistré');

    await page.goto(`/fr/i/${token}`);
    await skipCinematic(page);
    await expect(page.getByText('Navette à 14 h devant la mairie.')).toBeVisible();
  });

  test('livre d’or : l’invité écrit, le couple valide, le message devient visible', async ({
    page,
  }) => {
    const { ownerPhone, token, eventId } = await seed();
    const ownerEmail = TEST_USERS.find((u) => u.phone === ownerPhone)!.email;
    await signInByEmail(page, ownerEmail);
    await page.goto(`/fr/events/${eventId}/edit`);
    const editor = page.getByTestId('wedding-page-editor');
    await editor.getByLabel('Permettre aux invités de laisser un message').check();
    await editor.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(editor.getByRole('status')).toContainText('Enregistré');

    await page.goto(`/fr/i/${token}`);
    await skipCinematic(page);
    const book = page.getByTestId('guest-guestbook');
    await book.getByRole('textbox').fill('Tous nos vœux de bonheur !');
    await book.getByRole('button', { name: 'Envoyer mon message' }).click();
    await expect(book.getByRole('status')).toContainText('après validation');

    await page.goto(`/fr/events/${eventId}/edit`);
    const moderation = page.getByTestId('guestbook-moderation');
    await expect(moderation).toContainText('Tous nos vœux de bonheur !');
    await moderation.getByRole('button', { name: 'Publier' }).click();
    await expect(moderation.getByText('En attente')).toBeHidden();

    await page.goto(`/fr/i/${token}`);
    await skipCinematic(page);
    await expect(page.getByTestId('guest-guestbook')).toContainText('Tous nos vœux de bonheur !');
    await expect(page.getByTestId('guest-guestbook')).toContainText('Votre message est publié');
  });

  test('un planner ouvre l’éditeur depuis la fiche du mariage et publie une annonce', async ({
    page,
  }) => {
    const users = await callConvex<Array<{ phone: string; userId: string }>>(
      'mutation',
      'seed:seedTestUsers',
    );
    const fx = await callConvex<{ business: { ownerPhone: string; eventId: string } }>(
      'mutation',
      'seed:seedTierFixtures',
    );
    const { ownerPhone, eventId } = fx.business;
    const plannerId = users.find((u) => u.phone === ownerPhone)!.userId;
    const email = TEST_USERS.find((u) => u.phone === ownerPhone)!.email;
    await callConvex(
      'mutation',
      'guests:add',
      { eventId, fullName: 'Aminata Diallo', plusOnesAllowed: 0 },
      plannerId,
    );
    const guests = await callConvex<Array<{ fullName: string; qrCodeToken: string }>>(
      'query',
      'guests:listByEvent',
      { eventId },
      plannerId,
    );
    const token = guests.find((g) => g.fullName === 'Aminata Diallo')!.qrCodeToken;

    await signInByEmail(page, email);
    await page.goto(`/fr/pro/weddings/${eventId}`);
    await page
      .getByRole('button', { name: 'Continuer sans accepter' })
      .click({ timeout: 3000 })
      .catch(() => undefined);
    await page.getByRole('tab', { name: 'Page de mariage' }).click();
    await page.waitForURL(`**/events/${eventId}/edit`);
    const editor = page.getByTestId('wedding-page-editor');
    await editor.getByLabel('Annonce en haut de page').fill('Le bal commence à 22 h.');
    await editor.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(editor.getByRole('status')).toContainText('Enregistré');

    await page.goto(`/fr/i/${token}`);
    await skipCinematic(page);
    await expect(page.getByText('Le bal commence à 22 h.')).toBeVisible();
  });
});
