import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

/**
 * INT2-001 — la déconnexion du back-office doit appeler `signOutAction` depuis
 * le menu compte. Le formulaire vivait dans le contenu du menu Radix, démonté
 * à la fermeture avant l'envoi (« Form submission canceled because the form is
 * not connected ») : aucune requête ne partait.
 */
const signOutMock = vi.fn(async () => undefined);

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => `${ns ?? 'T'}.${key}`,
  useLocale: () => 'fr',
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href, ...rest }: React.ComponentProps<'a'> & { href: string }) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
  usePathname: () => '/admin',
}));
vi.mock('@/app/[locale]/(auth)/actions', () => ({
  signOutAction: () => signOutMock(),
}));
vi.mock('@/components/admin/admin-command-palette', () => ({
  AdminCommandPalette: () => null,
}));

import { AdminShell } from '@/components/admin/admin-shell';

beforeEach(() => signOutMock.mockClear());

describe('AdminShell — déconnexion', () => {
  it('cliquer « Déconnexion » dans le menu compte appelle signOutAction', async () => {
    const user = userEvent.setup();
    render(
      <AdminShell current="overview" adminName="Root Admin">
        <div>contenu</div>
      </AdminShell>,
    );
    await user.click(screen.getByRole('button', { name: /Root Admin/ }));
    // Cause du bug : un <form> dans le contenu du menu est démonté avec lui.
    expect(screen.getByRole('menu').querySelector('form')).toBeNull();
    await user.click(await screen.findByRole('menuitem', { name: 'Admin.shell.signOut' }));
    await waitFor(() => expect(signOutMock).toHaveBeenCalledTimes(1));
  });
});
