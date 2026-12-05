import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import frMessages from '@/messages/fr.json';

const requestOtpActionMock = vi.fn();
const requestMagicLinkActionMock = vi.fn();
const pushMock = vi.fn();

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ push: pushMock, refresh: vi.fn() }),
}));
vi.mock('@/app/[locale]/(auth)/actions', () => ({
  requestOtpAction: (fd: FormData) => requestOtpActionMock(fd),
  requestMagicLinkAction: (fd: FormData) => requestMagicLinkActionMock(fd),
  verifyOtpAction: vi.fn(),
}));
vi.mock('@/lib/analytics/posthog-client', () => ({
  analytics: { signupStarted: vi.fn() },
}));

import { SignInForm } from '@/components/auth/sign-in-form';
import { MagicLinkForm } from '@/components/auth/magic-link-form';
import { AuthMethodSwitcher } from '@/components/auth/auth-method-switcher';

function wrap(ui: React.ReactNode) {
  return render(
    <NextIntlClientProvider locale="fr" messages={frMessages}>
      {ui}
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  requestOtpActionMock.mockReset();
  requestMagicLinkActionMock.mockReset();
  pushMock.mockReset();
});

describe('INT-022 — un seul message d’erreur, précis', () => {
  it('téléphone vide : message « saisissez votre numéro », sans appel serveur ni doublon', async () => {
    const user = userEvent.setup();
    wrap(<SignInForm />);
    await user.click(screen.getByRole('button', { name: frMessages.Auth.sendCode }));
    expect(screen.getByText(frMessages.Auth.errors.phoneRequired)).toBeInTheDocument();
    expect(screen.queryByText(frMessages.Auth.errors.invalidPhone)).toBeNull();
    expect(screen.queryByText(frMessages.Validation.phoneTooShort)).toBeNull();
    expect(requestOtpActionMock).not.toHaveBeenCalled();
  });

  it('téléphone refusé par le serveur : un seul message (celui du champ), pas deux', async () => {
    requestOtpActionMock.mockResolvedValue({
      ok: false,
      error: 'INVALID_INPUT',
      fieldErrors: { phone: ['Validation.phoneTooShort', 'Validation.phoneInvalid'] },
    });
    const user = userEvent.setup();
    wrap(<SignInForm />);
    await user.type(screen.getByRole('textbox'), '123');
    await user.click(screen.getByRole('button', { name: frMessages.Auth.sendCode }));
    await waitFor(() =>
      expect(screen.getByText(frMessages.Validation.phoneTooShort)).toBeVisible(),
    );
    expect(screen.queryByText(frMessages.Validation.phoneInvalid)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('le champ téléphone refuse les lettres', async () => {
    const user = userEvent.setup();
    wrap(<SignInForm />);
    const input = screen.getByRole('textbox') as HTMLInputElement;
    await user.type(input, 'abc0612');
    expect(input.value).toBe('0612');
  });

  it('l’erreur disparaît dès que la personne corrige le numéro', async () => {
    const user = userEvent.setup();
    wrap(<SignInForm />);
    await user.click(screen.getByRole('button', { name: frMessages.Auth.sendCode }));
    expect(screen.getByText(frMessages.Auth.errors.phoneRequired)).toBeInTheDocument();
    await user.type(screen.getByRole('textbox'), '6');
    expect(screen.queryByText(frMessages.Auth.errors.phoneRequired)).toBeNull();
  });

  it('e-mail invalide : un seul message', async () => {
    requestMagicLinkActionMock.mockResolvedValue({
      ok: false,
      error: 'INVALID_INPUT',
      fieldErrors: { email: ['Validation.emailInvalid'] },
    });
    const user = userEvent.setup();
    wrap(<MagicLinkForm />);
    await user.type(screen.getByRole('textbox'), 'pas-un-email');
    await user.click(screen.getByRole('button', { name: frMessages.Auth.magicLinkSendCta }));
    await waitFor(() => expect(screen.getByText(frMessages.Validation.emailInvalid)).toBeVisible());
    expect(screen.queryByText(frMessages.Auth.errors.invalidEmail)).toBeNull();
  });

  it('e-mail vide : « saisissez votre adresse », sans appel serveur', async () => {
    const user = userEvent.setup();
    wrap(<MagicLinkForm />);
    await user.click(screen.getByRole('button', { name: frMessages.Auth.magicLinkSendCta }));
    expect(screen.getByText(frMessages.Auth.errors.emailRequired)).toBeInTheDocument();
    expect(requestMagicLinkActionMock).not.toHaveBeenCalled();
  });
});

describe('A11Y-001 — aria-controls pointe vers un panneau qui existe', () => {
  it('chaque onglet qui déclare aria-controls renvoie à un élément présent', () => {
    wrap(<AuthMethodSwitcher />);
    const tabs = screen.getAllByRole('tab');
    for (const tab of tabs) {
      const controls = tab.getAttribute('aria-controls');
      if (controls) expect(document.getElementById(controls)).not.toBeNull();
    }
    const selected = tabs.find((t) => t.getAttribute('aria-selected') === 'true')!;
    expect(selected.getAttribute('aria-controls')).toBeTruthy();
  });

  it('le panneau actif est étiqueté par son onglet', () => {
    wrap(<AuthMethodSwitcher />);
    const panel = screen.getByRole('tabpanel');
    const labelledBy = panel.getAttribute('aria-labelledby');
    expect(labelledBy && document.getElementById(labelledBy)).toBeTruthy();
  });
});
