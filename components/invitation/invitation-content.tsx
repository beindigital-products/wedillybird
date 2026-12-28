import { nowMs } from '@/lib/pro/format';
import { getTranslations } from 'next-intl/server';
import { Calendar, MapPin, Camera, Megaphone } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import type { RsvpConfig } from '@/lib/rsvp/questions';
import { WeddingCountdown } from './wedding-countdown';
import { RsvpFormV4 } from './rsvp-form-v4';
import { Guestbook } from './guestbook';
import { WeddingPageNav } from './wedding-page-nav';
import { GuestQr } from './guest-qr';
import { InvitationPortrait } from './invitation-portrait';
import { Reveal } from './reveal';
import { AddToCalendar } from './add-to-calendar';
import { InvitationExtras } from './invitation-extras';
import { GuestSeatingCard } from './guest-seating';
import type { GuestGuestbook } from '@/convex/lib/guestbook';
import type { GuestSeating } from '@/convex/lib/guestSeating';
import type { InvitationSections } from '@/convex/lib/invitationSections';
import { LandingFooterRich } from '@/components/landing/footer-rich';
import {
  resolveStationery,
  sealInitials,
  type StoredStationery,
} from '@/lib/invitation/stationery';

interface InvitationContentProps {
  token: string;
  locale: string;
  accentColor: string;
  /** Afficher le footer marque Wedillybird (page publique) — masqué en marque blanche. */
  showFooter?: boolean;
  /**
   * Page `/demo` : RSVP simulé (aucune écriture) et pas de lien galerie —
   * il n'existe pas de galerie fictive et un lien mort casserait la démo.
   */
  demo?: boolean;
  /** Table de l'invité (null : plan de table non partagé ou invité non confirmé). */
  seating?: GuestSeating | null;
  guestbook?: GuestGuestbook | null;
  guest: {
    fullName: string;
    plusOnesAllowed: number;
    rsvpStatus: 'pending' | 'attending' | 'declined' | 'maybe';
    plusOnesNames?: string[];
    dietaryRestrictions?: string;
    notes?: string;
    customAnswers?: Array<{ questionId: string; values: string[] }>;
    momentRsvps?: Array<{ momentId: string; status: 'attending' | 'declined' | 'maybe' }>;
    /** Moments auxquels il est convié (vide = une seule réponse). */
    invitedMomentIds?: string[];
  };
  event: {
    coupleNames: { partnerA: string; partnerB: string };
    eventDate: number;
    timezone: string;
    venue?: { name: string; address: string; lat?: number; lng?: number };
    rsvpConfig?: RsvpConfig | null;
    /** Fin du jour limite de réponse (ms UTC, fuseau de l'événement). */
    rsvpDeadline?: number;
    /** Moments du mariage (2 ou plus) — l'invité répond pour chacun de ses moments. */
    moments?: ReadonlyArray<{ id: string; label: string; startsAt?: number; place?: string }>;
    /** Photo du couple (URL CDN déjà résolue par `photoForClient`) — `null`/absente : monogramme. */
    invitationPhoto?: { url: string; width?: number; height?: number } | null;
    /** `false` : forfait Essentiel, sans galerie partagée — pas de lien galerie. */
    sharedGallery?: boolean;
    /** Papeterie du couple — ici, les initiales du cachet de cire. */
    invitationStationery?: StoredStationery | null;
    /** Déroulé de la journée saisi par le couple. */
    ceremonySchedule?: ReadonlyArray<{ time: string; title: string; note?: string }>;
    /** Galerie photos du couple (URL CDN résolues). */
    invitationGallery?: ReadonlyArray<{ url: string; width?: number; height?: number }>;
    /** Rubriques optionnelles (histoire, tenue, cadeaux, FAQ…). */
    invitationSections?: InvitationSections | null;
  };
}

const EYEBROW =
  'font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase';

/**
 * Corps de la page d'invitation — partagé entre la page publique
 * (`/i/[token]`) et la version marque blanche (`/orgs/[slug]/i/[token]`).
 * Auparavant dupliqué (et non traduit côté orga) ; désormais une seule source,
 * entièrement localisée. Direction « mariage éditorial » (cf. DESIGN.md) :
 * monogramme gold, filets fleuron entre sections, RSVP en pièce maîtresse.
 */
export async function InvitationContent({
  token,
  locale,
  accentColor,
  showFooter = false,
  demo = false,
  guest,
  event,
  seating,
  guestbook,
}: InvitationContentProps) {
  const t = await getTranslations('Invitation');

  // Moments auxquels l'invité est convié : chacun a son heure et son entrée d'agenda.
  const myMoments = (event.moments ?? []).filter((m) =>
    (guest.invitedMomentIds ?? []).includes(m.id),
  );
  const momentFmt = new Intl.DateTimeFormat(locale, {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: event.timezone,
  });

  const eventDateFormatted = new Intl.DateTimeFormat(locale, {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: event.timezone,
  }).format(new Date(event.eventDate));

  // Initiales du monogramme / cachet : réglage du couple, sinon leurs prénoms.
  const initials = sealInitials(
    resolveStationery(event.invitationStationery),
    event.coupleNames.partnerA,
    event.coupleNames.partnerB,
  );

  return (
    <>
      {/* Classes `inv-suite-*` : ancres de la peau « suite papeterie » du sceau
          (invitation-themes.css) — sans effet sur les autres thèmes. */}
      <article className="inv-suite container-page mx-auto flex w-full max-w-2xl flex-col gap-14 py-16 sm:gap-16 sm:py-24">
        {/* Header couple */}
        <Reveal>
          <header className="inv-suite-card inv-suite-main flex flex-col items-center gap-5 text-center">
            {event.invitationPhoto ? (
              <div className="inv-suite-photo">
                <InvitationPortrait
                  photo={event.invitationPhoto}
                  alt={`${event.coupleNames.partnerA} & ${event.coupleNames.partnerB}`}
                />
                {/* Cachet scellé sur le tirage — visible dans la suite du sceau seulement. */}
                <span aria-hidden className="inv-monogram inv-monogram-onphoto font-display italic">
                  {initials}
                </span>
              </div>
            ) : (
              <span
                aria-hidden
                className="inv-monogram font-display flex h-14 w-14 items-center justify-center rounded-full border text-lg italic"
                style={{
                  borderColor: 'var(--invitation-accent)',
                  color: 'var(--invitation-accent)',
                  letterSpacing: '0.02em',
                }}
              >
                {initials}
              </span>
            )}
            <span className={EYEBROW}>{t('youreInvited')}</span>
            <h1
              className="font-display text-balance italic"
              style={{
                fontSize: 'clamp(2.75rem, 7vw, 4.5rem)',
                lineHeight: 1,
                letterSpacing: '-0.025em',
                color: 'var(--color-ink-900)',
              }}
            >
              {event.coupleNames.partnerA}
              <br />
              <span
                className="not-italic"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '0.4em',
                  fontWeight: 300,
                  letterSpacing: '0.4em',
                  color: 'var(--invitation-accent)',
                  display: 'inline-block',
                  margin: '0.25em 0',
                }}
              >
                &amp;
              </span>
              <br />
              {event.coupleNames.partnerB}
            </h1>
            <span
              aria-hidden
              className="my-1 inline-block h-px w-16"
              style={{ background: 'var(--invitation-accent)' }}
            />
            <p className="inv-suite-addr text-base leading-relaxed text-[color:var(--color-ink-700)] sm:text-lg">
              {t('addressing', { name: guest.fullName })}
            </p>
          </header>
        </Reveal>

        {event.invitationSections?.announcement?.text ? (
          <Reveal>
            <aside
              role="note"
              className="flex items-start gap-3 rounded-2xl border border-[color:var(--invitation-accent)] bg-white px-5 py-4 text-left"
            >
              <Megaphone
                className="mt-0.5 h-4 w-4 flex-shrink-0 text-[color:var(--invitation-accent)]"
                strokeWidth={1.75}
                aria-hidden
              />
              <p className="text-sm leading-relaxed whitespace-pre-line text-[color:var(--color-ink-900)]">
                {event.invitationSections.announcement.text}
              </p>
            </aside>
          </Reveal>
        ) : null}

        <Ornament />

        {/* Countdown live */}
        <Reveal>
          <section className="flex flex-col items-center gap-5">
            <span className={EYEBROW}>{t('countdownLabel')}</span>
            <WeddingCountdown eventDate={event.eventDate} accentColor={accentColor} />
          </section>
        </Reveal>

        {/* Détails — date + lieu */}
        <Reveal>
          <section className="inv-suite-card inv-suite-insert paper-grain flex flex-col gap-6 rounded-3xl border border-[color:var(--color-border)] bg-white p-8 shadow-[var(--shadow-soft)]">
            <div className="flex items-start gap-4">
              <IconChip>
                <Calendar className="h-4 w-4" strokeWidth={1.75} />
              </IconChip>
              <div className="flex flex-col gap-1">
                <span className={EYEBROW}>{t('dateAndTime')}</span>
                {myMoments.length > 0 ? (
                  <ul className="flex flex-col gap-2" data-testid="invitation-moments">
                    {myMoments.map((m) => (
                      <li
                        key={m.id}
                        className="text-base text-[color:var(--color-ink-900)] sm:text-lg"
                      >
                        <span className="font-medium">{m.label}</span>
                        {m.startsAt ? <> · {momentFmt.format(m.startsAt)}</> : null}
                        {m.place ? (
                          <span className="block text-sm text-[color:var(--color-ink-500)]">
                            {m.place}
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-base text-[color:var(--color-ink-900)] sm:text-lg">
                    {eventDateFormatted}
                  </p>
                )}
              </div>
            </div>

            {event.venue ? (
              <div className="flex items-start gap-4 border-t border-[color:var(--color-border)] pt-6">
                <IconChip>
                  <MapPin className="h-4 w-4" strokeWidth={1.75} />
                </IconChip>
                <div className="flex flex-col gap-1">
                  <span className={EYEBROW}>{t('venue')}</span>
                  <p className="text-base font-medium text-[color:var(--color-ink-900)] sm:text-lg">
                    {event.venue.name}
                  </p>
                  <p className="text-sm text-[color:var(--color-ink-500)]">{event.venue.address}</p>
                </div>
              </div>
            ) : null}
            {myMoments.length > 0 ? (
              <div className="flex flex-col gap-4" data-testid="moments-calendar">
                {myMoments
                  .filter((m) => m.startsAt)
                  .map((m, i) => (
                    <div key={m.id} className="flex flex-col items-center gap-2">
                      <span className={EYEBROW}>{m.label}</span>
                      <AddToCalendar
                        token={token}
                        uid={`${token}-${m.id}`}
                        filename={`mariage-${m.id}.ics`}
                        title={`${event.coupleNames.partnerA} & ${event.coupleNames.partnerB} — ${m.label}`}
                        startMs={m.startsAt as number}
                        location={
                          m.place ??
                          (event.venue ? `${event.venue.name}, ${event.venue.address}` : undefined)
                        }
                        mapsUrl={mapsUrl(event.venue)}
                        showDirections={i === 0}
                        labels={{
                          heading: `${t('calendarHeading')} — ${m.label}`,
                          google: t('calendarGoogle'),
                          ics: t('calendarIcs'),
                          directions: t('directions'),
                        }}
                      />
                    </div>
                  ))}
              </div>
            ) : (
              <AddToCalendar
                token={token}
                title={`${event.coupleNames.partnerA} & ${event.coupleNames.partnerB}`}
                startMs={event.eventDate}
                location={event.venue ? `${event.venue.name}, ${event.venue.address}` : undefined}
                mapsUrl={mapsUrl(event.venue)}
                labels={{
                  heading: t('calendarHeading'),
                  google: t('calendarGoogle'),
                  ics: t('calendarIcs'),
                  directions: t('directions'),
                }}
              />
            )}
          </section>
        </Reveal>

        <WeddingPageNav ariaLabel={t('navLabel')} />

        <Ornament />

        {/* Rubriques au choix du couple : programme, galerie, histoire, tenue,
            hébergements, cadeaux, FAQ, contacts. */}
        {await InvitationExtras({
          sections: event.invitationSections,
          schedule: event.ceremonySchedule,
          gallery: event.invitationGallery,
        })}

        {/* RSVP — pièce maîtresse */}
        <Reveal>
          <section
            id="rsvp"
            data-wp-nav={t('navRsvp')}
            className="inv-suite-rsvp flex scroll-mt-20 flex-col gap-6"
          >
            <header className="flex flex-col items-center gap-3 text-center">
              <span className={EYEBROW}>{t('yourReply')}</span>
              <p
                className="font-display text-balance italic"
                style={{
                  fontSize: 'clamp(1.5rem, 3vw, 2.25rem)',
                  lineHeight: 1.15,
                  letterSpacing: '-0.02em',
                  color: 'var(--color-ink-900)',
                }}
              >
                {t('rsvpPrompt')}
              </p>
              {event.rsvpDeadline ? (
                <p
                  data-testid="rsvp-deadline"
                  className="text-sm text-[color:var(--color-ink-500)]"
                >
                  {t(event.rsvpDeadline < nowMs() ? 'rsvpClosed' : 'rsvpBefore', {
                    date: new Intl.DateTimeFormat(locale, {
                      dateStyle: 'long',
                      timeZone: event.timezone,
                    }).format(event.rsvpDeadline),
                  })}
                </p>
              ) : null}
            </header>
            <RsvpFormV4
              token={token}
              plusOnesAllowed={guest.plusOnesAllowed}
              accentColor={accentColor}
              config={event.rsvpConfig}
              moments={(event.moments ?? []).filter((m) =>
                (guest.invitedMomentIds ?? []).includes(m.id),
              )}
              timezone={event.timezone}
              mode={demo ? 'demo' : 'live'}
              initial={{
                rsvpStatus: guest.rsvpStatus,
                plusOnesNames: guest.plusOnesNames,
                dietaryRestrictions: guest.dietaryRestrictions,
                notes: guest.notes,
                customAnswers: guest.customAnswers,
                momentRsvps: guest.momentRsvps,
              }}
            />
          </section>
        </Reveal>

        {/* Plan de table de l'invité — une fois la présence confirmée et le plan partagé. */}
        {!demo || seating ? await GuestSeatingCard({ seating }) : null}

        {/* Livre d'or — si le couple l'a activé. */}
        {guestbook ? (
          <Reveal>
            <Guestbook token={token} guestbook={guestbook} demo={demo} />
          </Reveal>
        ) : null}

        {/* QR d'entrée — une fois la présence confirmée. Encode le token de
            l'invité : c'est ce que lit le scanner de check-in. Absent en démo
            (token fictif). */}
        {!demo && guest.rsvpStatus === 'attending' ? (
          <Reveal>
            <section
              className="inv-suite-card inv-suite-insert alt paper-grain flex flex-col items-center gap-5 rounded-3xl border border-[color:var(--color-border)] bg-white p-8 text-center shadow-[var(--shadow-soft)]"
              data-testid="guest-qr-section"
            >
              <span className={EYEBROW}>{t('qrEyebrow')}</span>
              <p
                className="font-display text-balance italic"
                style={{
                  fontSize: 'clamp(1.35rem, 2.6vw, 1.85rem)',
                  lineHeight: 1.15,
                  letterSpacing: '-0.02em',
                  color: 'var(--color-ink-900)',
                }}
              >
                {t('qrTitle')}
              </p>
              <GuestQr
                value={token}
                label={t('qrAria', { name: guest.fullName })}
                className="h-auto w-full max-w-[240px] rounded-xl border border-[color:var(--color-border)]"
              />
              <p className="max-w-sm text-sm text-[color:var(--color-ink-500)]">{t('qrHint')}</p>
              <p className={EYEBROW}>{t('qrManual', { code: token })}</p>
            </section>
          </Reveal>
        ) : null}

        {/* Lien galerie — absent en démo (pas de galerie fictive) */}
        {demo || event.sharedGallery === false ? null : (
          <Reveal>
            <Link
              href={`/i/${token}/gallery`}
              className="inv-suite-card focus-ring group flex items-center justify-between gap-4 rounded-2xl border border-[color:var(--color-border)] bg-white px-6 py-5 transition-all hover:border-[color:var(--color-border-strong)] hover:shadow-[var(--shadow-soft)]"
            >
              <span className="flex items-center gap-3">
                <IconChip>
                  <Camera className="h-4 w-4" strokeWidth={1.75} />
                </IconChip>
                <span className="flex flex-col">
                  <span className="text-base font-medium text-[color:var(--color-ink-900)]">
                    {t('openGallery')}
                  </span>
                  <span className={EYEBROW}>{t('galleryHint')}</span>
                </span>
              </span>
              <span
                aria-hidden
                className="text-lg text-[color:var(--color-ink-500)] transition-transform group-hover:translate-x-1"
              >
                →
              </span>
            </Link>
          </Reveal>
        )}
      </article>
      {showFooter ? <LandingFooterRich /> : null}
    </>
  );
}

/** Lien d'itinéraire : coordonnées si connues, sinon nom + adresse. */
function mapsUrl(venue?: { name: string; address: string; lat?: number; lng?: number }) {
  if (!venue) return undefined;
  const query =
    venue.lat !== undefined && venue.lng !== undefined
      ? `${venue.lat},${venue.lng}`
      : `${venue.name} ${venue.address}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** Filet fleuron gold entre deux sections (cf. DESIGN.md §8). */
function Ornament() {
  return (
    <div className="ornament-divider" aria-hidden>
      <span style={{ fontSize: '0.85rem' }}>✦</span>
    </div>
  );
}

/** Pastille icône teintée à la couleur d'accent du couple. */
function IconChip({ children }: { children: React.ReactNode }) {
  return (
    <span
      aria-hidden
      className="mt-1 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-white"
      style={{ background: 'var(--invitation-accent)' }}
    >
      {children}
    </span>
  );
}
