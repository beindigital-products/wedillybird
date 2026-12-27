import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next-intl/server', () => ({
  getTranslations: async (namespace?: string) => (key: string) => `${namespace ?? 'T'}.${key}`,
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('@/components/invitation/wedding-countdown', () => ({ WeddingCountdown: () => null }));
vi.mock('@/components/invitation/rsvp-form-v4', () => ({ RsvpFormV4: () => null }));
vi.mock('@/components/invitation/guestbook', () => ({ Guestbook: () => null }));
vi.mock('@/components/invitation/reveal', () => ({
  Reveal: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/landing/footer-rich', () => ({ LandingFooterRich: () => null }));

import { InvitationContent } from '@/components/invitation/invitation-content';

const base = {
  token: 'ABCDEFGHJKMN',
  locale: 'fr',
  accentColor: 'oklch(72% 0.09 20)',
  guest: { fullName: 'Aminata', plusOnesAllowed: 0, rsvpStatus: 'pending' as const },
};
const event = {
  coupleNames: { partnerA: 'Alice', partnerB: 'Bob' },
  eventDate: Date.UTC(2027, 5, 12, 14, 0),
  timezone: 'Europe/Paris',
  venue: { name: 'Domaine', address: '1 rue des Vignes, Lyon' },
};

describe('InvitationContent — rubriques', () => {
  it('affiche programme, galerie, FAQ et cadeaux, et l’itinéraire', async () => {
    render(
      await InvitationContent({
        ...base,
        event: {
          ...event,
          ceremonySchedule: [{ time: '15 h', title: 'Cérémonie' }],
          invitationGallery: [{ url: 'https://cdn.example/a.webp' }],
          invitationSections: {
            faq: [{ q: 'Parking ?', a: 'Oui.' }],
            gifts: { account: 'FR76 3000' },
          },
        },
      }),
    );
    expect(screen.getByText('Cérémonie')).toBeInTheDocument();
    expect(screen.getByText('Parking ?')).toBeInTheDocument();
    expect(screen.getByText('FR76 3000')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /galleryOpen/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Invitation.directions' })).toHaveAttribute(
      'href',
      expect.stringContaining('google.com/maps'),
    );
  });

  it('respecte les rubriques masquées et n’affiche rien de vide', async () => {
    render(
      await InvitationContent({
        ...base,
        event: {
          ...event,
          ceremonySchedule: [{ time: '15 h', title: 'Cérémonie' }],
          invitationSections: { hidden: ['schedule'] },
        },
      }),
    );
    expect(screen.queryByText('Cérémonie')).not.toBeInTheDocument();
    expect(screen.queryByText('Invitation.faqEyebrow')).not.toBeInTheDocument();
  });
});
