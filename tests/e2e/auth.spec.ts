import { expect, test } from '@playwright/test';

test.describe('Auth — sign-in page', () => {
  test('renders the sign-in form with accessible labels', async ({ page }) => {
    await page.goto('/sign-in');

    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Bienvenue|Connexion/i);
    await expect(page.getByLabel('Numéro WhatsApp')).toBeVisible();
    await expect(page.getByRole('button', { name: /envoyer le code/i })).toBeVisible();
  });

  test('shows an inline error for invalid phone on submit', async ({ page }) => {
    await page.goto('/sign-in');

    const phone = page.getByLabel('Numéro WhatsApp');
    await phone.fill('abc');
    await page.getByRole('button', { name: /envoyer le code/i }).click();

    // `abc` est vidé par le champ (chiffres seulement) : « Saisissez votre numéro ».
    // INT-022 : l'erreur de champ s'affiche sous le champ (`#phone-error`), plus
    // en bandeau `#auth-error` (qui doublait le message).
    await expect(page.locator('#phone-error')).toBeVisible();
    await expect(page.locator('#phone-error')).toContainText(
      /saisissez votre numéro|invalide|trop court/i,
    );
    await expect(page.locator('#auth-error')).toHaveCount(0);
  });
});

test.describe('Auth — sign-up (entrée de tunnel)', () => {
  test('renders the auth form directly and preserves plan/billing attribution', async ({
    page,
  }) => {
    await page.goto('/sign-up?plan=business&billing=monthly');
    // Pas de redirection vers /sign-in : /sign-up rend le formulaire (même UI)
    // pour instrumenter l'entrée de tunnel (signup_started) et conserver les
    // paramètres d'attribution plan/billing passés par les CTA pricing.
    await expect(page).toHaveURL(/\/sign-up/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Bienvenue|Connexion/i);
    await expect(page.getByLabel('Numéro WhatsApp')).toBeVisible();
  });
});

test.describe('Auth — verify page', () => {
  test('redirects to /sign-in when no phone in query', async ({ page }) => {
    await page.goto('/verify');
    await page.waitForURL((url) => url.pathname.endsWith('/sign-in'));
  });

  test('redirects to /sign-in when phone is not a valid E.164', async ({ page }) => {
    await page.goto('/verify?phone=abc');
    await page.waitForURL((url) => url.pathname.endsWith('/sign-in'));
  });

  test('renders the OTP form when given a valid phone', async ({ page }) => {
    await page.goto('/verify?phone=%2B33612345678');

    await expect(page.getByRole('heading', { level: 1 })).toContainText('Vérifiez');
    const cells = page.getByRole('textbox');
    await expect(cells).toHaveCount(6);
    await expect(page.getByRole('button', { name: /^vérifier/i })).toBeVisible();
  });

  test('allows pasting the code into the first cell', async ({ page }) => {
    await page.goto('/verify?phone=%2B33612345678');
    const cells = page.getByRole('textbox');
    // La première case prend le focus d'elle-même une fois React hydraté
    // (`autoFocus`). Taper avant revient à écrire dans un champ sans
    // gestionnaire : la valeur s'affiche mais le focus n'avance jamais —
    // course qui dépendait du poids du bundle, pas du composant.
    await expect(cells.first()).toBeFocused({ timeout: 15_000 });
    await page.keyboard.insertText('1');
    // Vérifie d'abord que le caractère est enregistré (cross-browser fiable),
    // puis le focus auto-advance avec timeout étendu (webkit plus lent que
    // chromium sur les transitions de focus React).
    await expect(cells.first()).toHaveValue('1');
    await expect(cells.nth(1)).toBeFocused({ timeout: 10_000 });
  });
});

test.describe('Auth — protected routes', () => {
  test('unauthenticated /onboarding redirects to /sign-in', async ({ page }) => {
    await page.goto('/onboarding');
    await page.waitForURL((url) => url.pathname.endsWith('/sign-in'));
  });

  test('unauthenticated /dashboard redirects to /sign-in', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForURL((url) => url.pathname.endsWith('/sign-in'));
  });
});
