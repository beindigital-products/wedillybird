import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('next-intl', () => ({
  useLocale: () => 'fr',
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/i18n/navigation', () => ({ Link: (props: object) => <a {...props} /> }));

import { SmartLink } from '@/components/ui/smart-link';

const HREF = 'https://bookself.app/wedillybird/30min';

describe('SmartLink — bouton « Demander une démo »', () => {
  it('ouvre la réservation Bookself dans une fenêtre, sans quitter la page', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <SmartLink href={HREF} onClick={onClick}>
        Demander une démo
      </SmartLink>,
    );
    const link = screen.getByRole('link', { name: 'Demander une démo' });
    // Sans JavaScript, le lien mène toujours à la page de réservation.
    expect(link).toHaveAttribute('href', HREF);
    expect(link).toHaveAttribute('target', '_blank');

    await user.click(link);

    expect(onClick).toHaveBeenCalledOnce();
    const dialog = screen.getByRole('dialog');
    const frame = dialog.querySelector('iframe');
    expect(frame).toHaveAttribute(
      'src',
      'https://bookself.app/wedillybird/30min/embed?theme=light&layout=month_view',
    );
    expect(frame).toHaveAttribute('title', 'frameTitle');
    expect(screen.getByRole('link', { name: 'openInNewTab' })).toHaveAttribute('href', HREF);

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('ouvre un nouvel onglet pour une réservation qui ne s’intègre pas', () => {
    render(<SmartLink href="https://example.com/rdv">RDV</SmartLink>);
    const link = screen.getByRole('link', { name: 'RDV' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).not.toHaveAttribute('aria-haspopup');
  });
});
