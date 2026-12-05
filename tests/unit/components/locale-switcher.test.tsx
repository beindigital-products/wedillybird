import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const replaceMock = vi.fn();

vi.mock('next-intl', () => ({ useLocale: () => 'fr' }));
vi.mock('@/i18n/navigation', () => ({
  usePathname: () => '/forfaits-pros',
  useRouter: () => ({ replace: replaceMock }),
}));

import { LocaleSwitcher } from '@/components/layout/locale-switcher';
import { useCurrencyStore } from '@/stores/currency-store';

beforeEach(() => {
  replaceMock.mockReset();
  useCurrencyStore.setState({ selected: null });
});

describe('LocaleSwitcher — changer de langue ne change ni n’efface la devise (FON-008/012/INT-018)', () => {
  it('conserve le choix de devise explicite du visiteur', async () => {
    useCurrencyStore.getState().setCurrency('USD');
    const user = userEvent.setup();
    render(<LocaleSwitcher />);
    await user.click(screen.getByRole('button', { name: /language/i }));
    await user.click(screen.getByRole('option', { name: /english/i }));
    expect(replaceMock).toHaveBeenCalledWith('/forfaits-pros', { locale: 'en' });
    expect(useCurrencyStore.getState().selected).toBe('USD');
  });

  it('ne pose aucune devise quand le visiteur n’en a pas choisi', async () => {
    const user = userEvent.setup();
    render(<LocaleSwitcher />);
    await user.click(screen.getByRole('button', { name: /language/i }));
    await user.click(screen.getByRole('option', { name: /english/i }));
    expect(useCurrencyStore.getState().selected).toBeNull();
  });
});
