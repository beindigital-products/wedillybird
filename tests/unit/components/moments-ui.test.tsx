import 'fake-indexeddb/auto';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const submitRsvpMock = vi.fn();
const checkInMock = vi.fn();

vi.mock('@/app/[locale]/i/[token]/actions', () => ({
  submitRsvpAction: (token: string, fd: FormData) => submitRsvpMock(token, fd),
}));
vi.mock('@/app/[locale]/(app)/events/[eventId]/guests/actions', () => ({
  addGuestAction: vi.fn(),
  removeGuestAction: vi.fn(),
  updateGuestAction: vi.fn(),
  setGuestMomentsAction: vi.fn(),
}));
vi.mock('@/app/[locale]/(app)/events/[eventId]/check-in/actions', () => ({
  checkInByTokenAction: (eventId: string, token: string, momentId?: string) =>
    checkInMock(eventId, token, momentId),
  undoCheckInAction: vi.fn(),
}));
vi.mock('@/lib/analytics/posthog-client', () => ({
  analytics: { rsvpSubmitted: vi.fn() },
  track: vi.fn(),
}));
vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
vi.mock('next/dynamic', () => ({
  default: () => () => <div data-testid="qr-scanner-stub" />,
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

import { RsvpFormV4 } from '@/components/invitation/rsvp-form-v4';
import { GuestsManager, type GuestItem } from '@/components/guests/guests-manager';
import { CheckInManager } from '@/components/checkin/checkin-manager';

const MOMENTS = [
  { id: 'c', label: 'Cérémonie', startsAt: 1_800_000_000_000 },
  { id: 'd', label: 'Dîner', startsAt: 1_800_010_000_000, seated: true },
  { id: 'b', label: 'Brunch', startsAt: 1_800_090_000_000 },
];

beforeEach(() => {
  submitRsvpMock.mockReset();
  checkInMock.mockReset();
});

describe('RSVP par moment', () => {
  it('exige une réponse à chaque moment puis envoie momentAnswers + statut global', async () => {
    submitRsvpMock.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    render(
      <RsvpFormV4
        token="TK"
        plusOnesAllowed={0}
        moments={MOMENTS}
        timezone="Europe/Paris"
        initial={{ rsvpStatus: 'pending' }}
        mode="live"
      />,
    );
    await user.click(screen.getByTestId('submit-rsvp'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invitation.errors.pickEveryMoment');

    await user.click(screen.getByTestId('rsvp-moment-c-attending'));
    await user.click(screen.getByTestId('rsvp-moment-d-declined'));
    await user.click(screen.getByTestId('rsvp-moment-b-declined'));
    await user.click(screen.getByTestId('submit-rsvp'));

    await waitFor(() => expect(submitRsvpMock).toHaveBeenCalled());
    const fd = submitRsvpMock.mock.calls[0]![1] as FormData;
    expect(fd.get('rsvpStatus')).toBe('attending');
    expect(JSON.parse(fd.get('momentAnswers') as string)).toEqual([
      { momentId: 'c', status: 'attending' },
      { momentId: 'd', status: 'declined' },
      { momentId: 'b', status: 'declined' },
    ]);
  });

  it('« Je serai là à tout » répond présent partout', async () => {
    submitRsvpMock.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    render(
      <RsvpFormV4
        token="TK"
        plusOnesAllowed={0}
        moments={MOMENTS}
        initial={{ rsvpStatus: 'pending' }}
        mode="live"
      />,
    );
    await user.click(screen.getByTestId('rsvp-moments-all'));
    await user.click(screen.getByTestId('submit-rsvp'));
    await waitFor(() => expect(submitRsvpMock).toHaveBeenCalled());
    const fd = submitRsvpMock.mock.calls[0]![1] as FormData;
    expect(
      (JSON.parse(fd.get('momentAnswers') as string) as Array<{ status: string }>).every(
        (a) => a.status === 'attending',
      ),
    ).toBe(true);
  });

  it('sans moments : le formulaire historique reste identique', () => {
    render(<RsvpFormV4 token="TK" plusOnesAllowed={0} initial={{ rsvpStatus: 'pending' }} />);
    expect(screen.getByTestId('rsvp-option-attending')).toBeInTheDocument();
    expect(screen.queryByTestId('rsvp-moments')).not.toBeInTheDocument();
  });
});

const guest = (o: Partial<GuestItem>): GuestItem => ({
  _id: 'g',
  fullName: 'Aminata',
  plusOnesAllowed: 0,
  rsvpStatus: 'attending',
  qrCodeToken: 'QR1',
  createdAt: 0,
  updatedAt: 0,
  ...o,
});

describe('liste d’invités par moment', () => {
  it('affiche les réponses par moment et les compteurs', () => {
    render(
      <GuestsManager
        eventId="e"
        maxGuests={100}
        moments={MOMENTS}
        initialGuests={[
          guest({
            _id: 'g1',
            fullName: 'Awa',
            momentRsvps: [
              { momentId: 'c', status: 'attending' },
              { momentId: 'd', status: 'declined' },
              { momentId: 'b', status: 'declined' },
            ],
          }),
          guest({
            _id: 'g2',
            fullName: 'Paul',
            rsvpStatus: 'pending',
            momentIds: ['c'],
          }),
        ]}
      />,
    );
    const summary = screen.getByTestId('moments-summary');
    expect(within(summary).getByText('Dîner')).toBeInTheDocument();
    const rows = screen.getAllByTestId('guest-row');
    // Paul n'est convié qu'à la cérémonie : une seule pastille
    expect(within(rows[1]!).getAllByRole('listitem')).toHaveLength(1);
    expect(within(rows[0]!).getAllByRole('listitem')).toHaveLength(3);
  });

  it('sans moments : aucune pastille ni compteur', () => {
    render(<GuestsManager eventId="e" maxGuests={100} initialGuests={[guest({})]} />);
    expect(screen.queryByTestId('moments-summary')).not.toBeInTheDocument();
    expect(screen.queryByTestId('guest-moment-chips')).not.toBeInTheDocument();
  });
});

describe('pointage par moment', () => {
  it('pointe le moment choisi', async () => {
    checkInMock.mockResolvedValue({
      ok: true,
      alreadyCheckedIn: false,
      checkedInAt: 1,
      guest: { _id: 'g1', fullName: 'Awa', plusOnesAllowed: 0, rsvpStatus: 'attending' },
    });
    const user = userEvent.setup();
    render(
      <CheckInManager
        eventId="e"
        moments={MOMENTS}
        initialGuests={[
          {
            _id: 'g1',
            fullName: 'Awa Diop',
            plusOnesAllowed: 0,
            rsvpStatus: 'attending',
            qrCodeToken: 'TOKAWA',
          },
        ]}
      />,
    );
    await user.click(screen.getByTestId('checkin-moment-d'));
    await user.type(screen.getByTestId('manual-token'), 'TOKAWA');
    await user.click(screen.getByTestId('manual-submit'));
    await waitFor(() => expect(checkInMock).toHaveBeenCalledWith('e', 'TOKAWA', 'd'));
  });
});
