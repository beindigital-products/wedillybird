import 'fake-indexeddb/auto';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

/**
 * Lot C — correctifs d'interface : INT-008 (formulaire invité conservé après
 * erreur), INT-016 (modifier un invité, lien + QR), INT-015 (caméra check-in),
 * INT-005/INT-031 (validation du wizard), INT-033 (RSVP).
 */

const addGuestActionMock = vi.fn();
const updateGuestActionMock = vi.fn();
const checkInActionMock = vi.fn();
const createEventActionMock = vi.fn();
const submitRsvpMock = vi.fn();
let unavailableProblem: string | null = null;

vi.mock('@/app/[locale]/(app)/events/[eventId]/guests/actions', () => ({
  addGuestAction: (eventId: string, fd: FormData) => addGuestActionMock(eventId, fd),
  removeGuestAction: vi.fn(),
  updateGuestAction: (guestId: string, eventId: string, fd: FormData) =>
    updateGuestActionMock(guestId, eventId, fd),
}));
vi.mock('@/app/[locale]/(app)/events/[eventId]/check-in/actions', () => ({
  checkInByTokenAction: (eventId: string, token: string) => checkInActionMock(eventId, token),
  undoCheckInAction: vi.fn(),
}));
vi.mock('@/app/[locale]/(app)/events/actions', () => ({
  createEventAction: (fd: FormData) => createEventActionMock(fd),
}));
vi.mock('@/app/[locale]/i/[token]/actions', () => ({
  submitRsvpAction: (token: string, fd: FormData) => submitRsvpMock(token, fd),
}));
vi.mock('@/lib/analytics/posthog-client', () => ({
  analytics: { rsvpSubmitted: vi.fn() },
  track: vi.fn(),
}));
vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, vars?: Record<string, unknown>) => {
    const base = `${namespace ? namespace + '.' : ''}${key}`;
    if (!vars) return base;
    return `${base}(${Object.entries(vars)
      .map(([k, v]) => `${k}=${String(v)}`)
      .join(',')})`;
  },
  useLocale: () => 'fr',
}));
vi.mock('next/dynamic', () => ({
  default: () => {
    const Component = (props: { onUnavailable?: (p: string) => void }) => {
      if (unavailableProblem) props.onUnavailable?.(unavailableProblem);
      return <div data-testid="qr-scanner-stub" />;
    };
    return Component;
  },
}));

import { GuestsManager, type GuestItem } from '@/components/guests/guests-manager';
import { CheckInManager } from '@/components/checkin/checkin-manager';
import { EventCreateWizard } from '@/components/events/event-create-wizard';
import { RsvpFormV4 } from '@/components/invitation/rsvp-form-v4';

beforeEach(() => {
  for (const m of [
    addGuestActionMock,
    updateGuestActionMock,
    checkInActionMock,
    createEventActionMock,
    submitRsvpMock,
  ])
    m.mockReset();
  unavailableProblem = null;
});

const guest = (o: Partial<GuestItem> = {}): GuestItem => ({
  _id: 'g_1',
  fullName: 'Aminata Diallo',
  phone: '+3361234567',
  plusOnesAllowed: 1,
  rsvpStatus: 'attending',
  qrCodeToken: 'QRTOKEN12345',
  createdAt: 0,
  updatedAt: 0,
  ...o,
});

describe('INT-008 — ajout d’invité', () => {
  it('garde nom, e-mail et accompagnants saisis quand le serveur refuse', async () => {
    addGuestActionMock.mockResolvedValue({
      ok: false,
      error: 'INVALID_INPUT',
      fieldErrors: { phone: ['Validation.phoneE164Invalid'] },
    });
    const user = userEvent.setup();
    render(<GuestsManager eventId="evt" initialGuests={[]} maxGuests={100} />);
    await user.click(screen.getByRole('button', { name: 'Guests.addGuest' }));
    await user.type(screen.getByLabelText('Guests.fullNameLabel'), 'Awa Ndiaye');
    await user.type(screen.getByLabelText('Guests.emailLabel'), 'awa@exemple.com');
    await user.clear(screen.getByLabelText('Guests.plusOnesLabel'));
    await user.type(screen.getByLabelText('Guests.plusOnesLabel'), '3');
    await user.click(screen.getByTestId('submit-guest'));

    // L'erreur est traduite (plus de clé brute)…
    expect(await screen.findByText('Validation.phoneE164Invalid')).toBeInTheDocument();
    // …et les autres saisies restent.
    expect(screen.getByLabelText('Guests.fullNameLabel')).toHaveValue('Awa Ndiaye');
    expect(screen.getByLabelText('Guests.emailLabel')).toHaveValue('awa@exemple.com');
    expect(screen.getByLabelText('Guests.plusOnesLabel')).toHaveValue(3);
  });
});

describe('INT-016 — modifier un invité, lien et QR', () => {
  it('corrige le numéro sans recréer l’invité', async () => {
    updateGuestActionMock.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    render(<GuestsManager eventId="evt" initialGuests={[guest()]} maxGuests={100} />);

    await user.click(screen.getByTestId('edit-guest'));
    const form = screen.getByTestId('edit-guest-form');
    expect(form).toBeInTheDocument();
    const name = screen.getByLabelText('Guests.fullNameLabel');
    await user.clear(name);
    await user.type(name, 'Aminata Diallo-Sow');
    await user.click(screen.getByTestId('save-guest'));

    await waitFor(() => expect(updateGuestActionMock).toHaveBeenCalledTimes(1));
    const [guestId, eventId, fd] = updateGuestActionMock.mock.calls[0]!;
    expect(guestId).toBe('g_1');
    expect(eventId).toBe('evt');
    expect(fd.get('fullName')).toBe('Aminata Diallo-Sow');
    expect(await screen.findByText('Aminata Diallo-Sow')).toBeInTheDocument();
    // Le RSVP est conservé (même ligne, même statut).
    expect(screen.getByText('Guests.rsvpAttending')).toBeInTheDocument();
  });

  it('affiche le lien d’invitation et le QR de l’invité', async () => {
    const user = userEvent.setup();
    render(<GuestsManager eventId="evt" initialGuests={[guest()]} maxGuests={100} />);
    await user.click(screen.getByTestId('guest-link-toggle'));
    const panel = screen.getByTestId('guest-link-panel');
    expect(panel).toBeInTheDocument();
    expect(screen.getByLabelText('Guests.linkLabel')).toHaveValue(
      `${window.location.origin}/fr/i/QRTOKEN12345`,
    );
    expect(screen.getByTestId('guest-qr')).toBeInTheDocument();
  });
});

describe('INT-015 / FON-020 — check-in sans caméra', () => {
  const GUESTS = [
    {
      _id: 'g1',
      fullName: 'Élodie Martin',
      plusOnesAllowed: 0,
      rsvpStatus: 'attending' as const,
      qrCodeToken: 'TK1',
    },
    {
      _id: 'g2',
      fullName: 'Moussa Sow',
      plusOnesAllowed: 0,
      rsvpStatus: 'pending' as const,
      qrCodeToken: 'TK2',
    },
  ];

  it('valide un invité retrouvé par son nom, sans accent ni majuscule', async () => {
    unavailableProblem = 'denied';
    checkInActionMock.mockResolvedValue({
      ok: true,
      alreadyCheckedIn: false,
      checkedInAt: 1,
      guest: { _id: 'g1', fullName: 'Élodie Martin', plusOnesAllowed: 0, rsvpStatus: 'attending' },
    });
    const user = userEvent.setup();
    render(<CheckInManager eventId="evt" initialGuests={GUESTS} />);
    await user.type(screen.getByTestId('manual-token'), 'elodie');
    const matches = await screen.findByTestId('manual-matches');
    expect(matches).toHaveTextContent('Élodie Martin');
    expect(matches).not.toHaveTextContent('Moussa');
    await user.click(screen.getByRole('button', { name: /Élodie Martin/ }));
    await waitFor(() => expect(checkInActionMock).toHaveBeenCalledWith('evt', 'TK1'));
  });
});

describe('INT-005 / INT-031 — wizard de création', () => {
  async function toDateStep(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText('EventCreate.titleLabel'), 'Mariage');
    await user.type(screen.getByLabelText('EventCreate.partnerALabel'), 'Fatou');
    await user.type(screen.getByLabelText('EventCreate.partnerBLabel'), 'Amadou');
    await user.click(screen.getByRole('button', { name: 'EventCreate.next' }));
  }

  it('refuse tout de suite une date passée, avec un message traduit', async () => {
    const user = userEvent.setup();
    render(<EventCreateWizard hasOrganization />);
    await toDateStep(user);
    fireEvent.change(screen.getByLabelText('EventCreate.dateLabel'), {
      target: { value: '2020-01-01T10:00' },
    });
    expect(screen.getByText('Validation.dateMustBeFuture')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'EventCreate.next' })).toBeDisabled();
  });

  it('signale un titre trop long dès la saisie', async () => {
    const user = userEvent.setup();
    render(<EventCreateWizard hasOrganization />);
    fireEvent.change(screen.getByLabelText('EventCreate.titleLabel'), {
      target: { value: 'x'.repeat(121) },
    });
    expect(screen.getByText('Validation.titleTooLong')).toBeInTheDocument();
    await user.type(screen.getByLabelText('EventCreate.partnerALabel'), 'A');
    await user.type(screen.getByLabelText('EventCreate.partnerBLabel'), 'B');
    expect(screen.getByRole('button', { name: 'EventCreate.next' })).toBeDisabled();
  });

  it('A11Y-009 : l’indicateur d’étapes est un groupe nommé, pas un div muet', () => {
    render(<EventCreateWizard hasOrganization />);
    expect(screen.getByRole('group')).toHaveAttribute('aria-label');
  });
});

describe('INT-033 — RSVP', () => {
  it('efface « choisissez une option » dès qu’une option est choisie, et borne la note', async () => {
    const user = userEvent.setup();
    render(
      <RsvpFormV4 token="TK" plusOnesAllowed={0} initial={{ rsvpStatus: 'pending' }} mode="live" />,
    );
    await user.click(screen.getByTestId('submit-rsvp'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invitation.errors.pickStatus');
    await user.click(screen.getByTestId('rsvp-option-attending'));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(screen.getByLabelText('Invitation.notesLabel')).toHaveAttribute('maxLength', '500');
  });
});
