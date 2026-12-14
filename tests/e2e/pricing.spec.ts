import { expect, test } from '@playwright/test';

test.describe('Landing pricing', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Scroll into section to trigger whileInView Motion animations
    await page.locator('#pricing').scrollIntoViewIfNeeded();
  });

  test('section couples visible avec son surtitre et son titre', async ({ page }) => {
    const section = page.locator('#pricing');
    await expect(section).toBeVisible();
    await expect(section.getByText(/vous vous mariez/i)).toBeVisible();
    await expect(
      section.getByRole('heading', { name: /créez votre invitation gratuitement/i }),
    ).toBeVisible();
  });

  test('grille v3 : Essentiel 49 €, Signature 89 €, Prestige 149 €', async ({ page }) => {
    const section = page.locator('#pricing');
    // Scope au h3 : "Essentiel" et "Signature" reviennent dans "Tout … inclus".
    await expect(section.getByRole('heading', { name: /^Essentiel$/i, level: 3 })).toBeVisible();
    await expect(section.getByRole('heading', { name: /^Signature$/i, level: 3 })).toBeVisible();
    await expect(section.getByRole('heading', { name: /^Prestige$/i, level: 3 })).toBeVisible();
    // Prix ronds affichés sans décimales (fr-FR, espace insécable avant €).
    await expect(section.getByTestId('price-essential')).toContainText(/^49\s€$/);
    await expect(section.getByTestId('price-signature')).toContainText(/^89\s€$/);
    await expect(section.getByTestId('price-premium')).toContainText(/^149\s€$/);
  });

  test('Signature porte le badge Recommandé et reprend l’Essentiel', async ({ page }) => {
    const section = page.locator('#pricing');
    await expect(section.getByText(/Recommandé/i)).toBeVisible();
    await expect(section.getByText(/Tout l'Essentiel inclus/i)).toBeVisible();
    await expect(section.getByText(/univers d'ouverture filmés/i)).toBeVisible();
  });

  test('Prestige contient la galerie et la recherche par visage', async ({ page }) => {
    const section = page.locator('#pricing');
    await expect(section.getByText(/Tout Signature inclus/i)).toBeVisible();
    await expect(section.getByText(/Recherche par visage/i)).toBeVisible();
  });

  test('section upsell présente avec mention "5 ans" et un prix €', async ({ page }) => {
    const upsell = page.getByTestId('upsell-note');
    await upsell.scrollIntoViewIfNeeded();
    await expect(upsell).toBeVisible();
    await expect(upsell).toContainText(/5 ans/i);
    await expect(upsell).toContainText(/29/);
    await expect(upsell).toContainText(/€/);
  });
});

test.describe('Tarifs pros', () => {
  // L'accueil est réservé aux couples (décision 2026-12-12) : la grille pros
  // vit sur /pros et /forfaits-pros, jamais à côté de la grille couples.
  test('l’accueil ne montre pas la grille pros', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#pricing-pros')).toHaveCount(0);
  });

  for (const path of ['/pros', '/forfaits-pros']) {
    test.describe(path, () => {
      test.beforeEach(async ({ page }) => {
        await page.goto(path);
        await page.locator('#pricing-pros').scrollIntoViewIfNeeded();
      });

      test('quatre offres : 1 mariage, Pack 5, Pack 12, Studio', async ({ page }) => {
        const section = page.locator('#pricing-pros');
        await expect(section).toBeVisible();
        for (const name of [/^1 mariage$/i, /^Pack 5$/i, /^Pack 12$/i, /^Studio$/i]) {
          await expect(section.getByRole('heading', { name, level: 3 })).toBeVisible();
        }
        // Plus de toggle mensuel / annuel : Starter, Business et Agency ne sont plus vendus.
        await expect(section.getByRole('radiogroup')).toHaveCount(0);
        await expect(section.getByRole('heading', { name: /^Starter$/i })).toHaveCount(0);
      });

      test('prix HT de la grille v3', async ({ page }) => {
        const section = page.locator('#pricing-pros');
        await expect(section).toContainText(/79\s€/);
        await expect(section).toContainText(/349\s€/);
        await expect(section).toContainText(/749\s€/);
        await expect(section).toContainText(/1\s190\s€/);
        await expect(section.getByText(/HT/).first()).toBeVisible();
      });

      test('le Pack 5 porte le badge "Le plus choisi"', async ({ page }) => {
        const section = page.locator('#pricing-pros');
        await expect(section.getByText(/Le plus choisi/i)).toBeVisible();
      });

      test('dépassement à 0,20 € HT par invité et note TVA', async ({ page }) => {
        const section = page.locator('#pricing-pros');
        await expect(section.getByText(/0,20/).first()).toBeVisible();
        await expect(section.getByText(/TVA française de 20 %/i)).toBeVisible();
      });

      test('aucune mention du programme planners fondateurs', async ({ page }) => {
        await expect(page.locator('body')).not.toContainText(/fondateur/i);
      });
    });
  }
});
