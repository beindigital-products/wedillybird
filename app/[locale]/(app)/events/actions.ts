'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from '@/i18n/navigation';
import { getLocale } from 'next-intl/server';
import {
  createEventSchema,
  normalizeCreateEvent,
  updateEventSchema,
} from '@/lib/validators/events';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import { getSession } from '@/lib/auth/session';
import { captureServer, EVENTS } from '@/lib/analytics/posthog-server';
import { publishBlockReason } from '@/lib/analytics/publish-block-reason';
import { isCinematicId } from '@/components/invitation/cinematics/registry';
import { isMusicTrackId } from '@/lib/invitation/music';
import { zonedLocalToUtcMs } from '@/lib/events/zoned-time';
import { sanitizeRsvpConfig, type RsvpConfig } from '@/lib/rsvp/questions';
import type { InvitationSections } from '@/convex/lib/invitationSections';

type CreateEventResult =
  | { ok: true; slug: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

type EventStatusToggleResult =
  | { ok: true; status: 'draft' | 'active' | 'archived' | 'cancelled' }
  | {
      ok: false;
      /**
       * Codes connus :
       *  - `UNAUTHENTICATED` : pas de session
       *  - `INVALID_INPUT` : eventId/action manquant
       *  - `PLAN_REQUIRED` : event particulier sans plan payé
       *  - `PAYG_CREDIT_REQUIRED` : event pro sans subscription active ni crédit
       *  - `STUDIO_FAIR_USE_REACHED` : Studio à 30 mariages sur l'année, sans crédit
       *  - `INVITATION_LIMIT_EXCEEDED` : plus d'invités que le plafond payé
       *  - `FORBIDDEN` : pas owner de l'event
       *  - `EVENT_NOT_FOUND` : event introuvable
       *  - `UNKNOWN` : autre erreur réseau / Convex
       */
      error: string;
    };

type UpdateEventResult =
  | { ok: true }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

type UpdateMessagingConfigResult = { ok: true } | { ok: false; error: string };

type BroadcastInvitationsResult =
  | { ok: true; sent: number; failed: number; total: number; mock: boolean }
  | { ok: false; error: string };

export async function createEventAction(formData: FormData): Promise<CreateEventResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };

  const parsed = createEventSchema.safeParse({
    title: formData.get('title') ?? undefined,
    partnerA: formData.get('partnerA') ?? undefined,
    partnerB: formData.get('partnerB') ?? undefined,
    eventDate: formData.get('eventDate') ?? undefined,
    timezone: formData.get('timezone') ?? undefined,
    venueName: formData.get('venueName') ?? undefined,
    venueAddress: formData.get('venueAddress') ?? undefined,
    themePrimary: formData.get('themePrimary') ?? undefined,
    themeAccent: formData.get('themeAccent') ?? undefined,
    themeFont: formData.get('themeFont') ?? undefined,
    pendingPlanTier: formData.get('pendingPlanTier') ?? undefined,
    weddingState: formData.get('weddingState') ?? undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: 'INVALID_INPUT',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const normalized = normalizeCreateEvent(parsed.data);
  const convex = getAuthedConvexClient();

  const org = await convex.query(convexApi.myOrganization, {});

  let slug: string;
  try {
    const result = await convex.mutation(convexApi.createEvent, {
      ...normalized,
      ...(org ? { organizationId: org._id } : {}),
    });
    slug = result.slug;
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'UNKNOWN' };
  }

  await captureServer({
    distinctId: session.userId,
    event: EVENTS.eventCreated,
    properties: { audience: org ? 'pro' : 'consumer', source: 'event_form' },
  });

  const locale = await getLocale();
  const dashboardHref = org ? `/pro/dashboard?created=${slug}` : `/dashboard?created=${slug}`;
  redirect({ href: dashboardHref as never, locale });
  return { ok: true, slug };
}

/**
 * Toggle Publier/Dépublier — passe l'événement de `draft` à `active` ou
 * inversement. Appelle la mutation Convex correspondante en fonction de
 * l'action demandée. Le revalidatePath force le rerender de la page event.
 *
 * Retour `void` pour pouvoir être utilisée directement comme `<form action={…}>`
 * dans un Server Component (HTML form attend `void | Promise<void>`). En cas
 * d'erreur, log côté serveur — l'utilisateur verra simplement que le statut
 * n'a pas changé. Pour un retour structuré côté client, voir le wrapper
 * `togglePublishActionWithResult` ci-dessous.
 */
export async function togglePublishAction(formData: FormData): Promise<void> {
  await togglePublishActionWithResult(formData);
}

/**
 * Lance le broadcast des invitations WhatsApp à tous les guests qui n'ont
 * pas encore reçu leur invitation. Owner-only (validé côté Convex).
 * L'event doit être `status: 'active'` (publié) — sinon la mutation throw
 * EVENT_NOT_PUBLISHED.
 */
export async function broadcastInvitationsAction(
  eventId: string,
): Promise<BroadcastInvitationsResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };

  const convex = getAuthedConvexClient();
  try {
    const result = await convex.action(convexApi.broadcastInvitations, {
      eventId,
    });
    revalidatePath(`/fr/events/${eventId}`);
    if (!result.mock && result.sent > 0) {
      await captureServer({
        distinctId: session.userId,
        event: EVENTS.invitationsSent,
        properties: {
          event_id: eventId,
          sent: result.sent,
          failed: result.failed,
          total: result.total,
        },
      });
    }
    return {
      ok: true,
      sent: result.sent,
      failed: result.failed,
      total: result.total,
      mock: result.mock,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (message.includes('EVENT_NOT_PUBLISHED')) {
      return { ok: false, error: 'EVENT_NOT_PUBLISHED' };
    }
    if (message.includes('FORBIDDEN')) {
      return { ok: false, error: 'FORBIDDEN' };
    }
    return { ok: false, error: 'UNKNOWN' };
  }
}

/**
 * Met à jour la config messaging d'un événement (style template, mot perso,
 * canal préféré). Validation : style ∈ 4 valeurs autorisées, mot perso
 * <= 60 chars, canal ∈ {whatsapp, email, both}.
 */
export async function updateMessagingConfigAction(
  formData: FormData,
): Promise<UpdateMessagingConfigResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };

  const eventId = String(formData.get('eventId') ?? '');
  const templateStyle = String(formData.get('templateStyle') ?? '');
  const personalMessage = String(formData.get('personalMessage') ?? '').trim();
  const preferredChannel = String(formData.get('preferredChannel') ?? '');
  const clearCustomTemplate = formData.get('clearCustomTemplate') === '1';

  if (!eventId) return { ok: false, error: 'INVALID_INPUT' };
  if (!['classic', 'warm', 'african', 'minimal', 'festive'].includes(templateStyle)) {
    return { ok: false, error: 'INVALID_STYLE' };
  }
  if (!['whatsapp', 'email', 'both'].includes(preferredChannel)) {
    return { ok: false, error: 'INVALID_CHANNEL' };
  }
  if (personalMessage.length > 60) {
    return { ok: false, error: 'PERSONAL_MESSAGE_TOO_LONG' };
  }

  const convex = getAuthedConvexClient();
  try {
    await convex.mutation(convexApi.updateEventMessagingConfig, {
      eventId,
      templateStyle: templateStyle as 'classic' | 'warm' | 'african' | 'minimal' | 'festive',
      ...(personalMessage ? { personalMessage } : {}),
      preferredChannel: preferredChannel as 'whatsapp' | 'email' | 'both',
      ...(clearCustomTemplate ? { clearCustomTemplate: true } : {}),
    });
    revalidatePath(`/fr/events/${eventId}`);
    revalidatePath(`/fr/events/${eventId}/messaging`);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'UNKNOWN' };
  }
}

/**
 * Met à jour les détails d'un événement existant. Champs optionnels —
 * on n'envoie à Convex que ce qui change. Le particulier peut accéder
 * via /events/[id]/edit, le pro peut aussi (collab non implémenté ici).
 */
export async function updateEventAction(
  eventId: string,
  formData: FormData,
): Promise<UpdateEventResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };

  const rawTitle = formData.get('title');
  const rawPartnerA = formData.get('partnerA');
  const rawPartnerB = formData.get('partnerB');
  const rawDate = formData.get('eventDate');
  const rawTimezone = formData.get('timezone');
  const rawVenueName = formData.get('venueName');
  const rawVenueAddress = formData.get('venueAddress');
  const rawClearVenue = formData.get('clearVenue') === '1';
  const rawThemePrimary = formData.get('themePrimary');
  const rawThemeAccent = formData.get('themeAccent');
  const rawThemeFont = formData.get('themeFont');

  // L'heure saisie est une heure murale : sans fuseau dans le formulaire, on lit
  // celui de l'événement (jamais celui du serveur).
  let timezoneForDate = rawTimezone ? String(rawTimezone) : undefined;
  if (rawDate && !timezoneForDate) {
    try {
      const current = await getAuthedConvexClient().query(convexApi.getEventById, {
        eventId,
      });
      timezoneForDate = current?.timezone;
    } catch {
      // Event introuvable : le validateur refusera la date sans fuseau.
    }
  }

  const parsed = updateEventSchema.safeParse({
    title: rawTitle ? String(rawTitle) : undefined,
    partnerA: rawPartnerA ? String(rawPartnerA) : undefined,
    partnerB: rawPartnerB ? String(rawPartnerB) : undefined,
    eventDate: rawDate ? String(rawDate) : undefined,
    timezone: timezoneForDate,
    venueName: rawVenueName ? String(rawVenueName) : undefined,
    venueAddress: rawVenueAddress ? String(rawVenueAddress) : undefined,
    clearVenue: rawClearVenue || undefined,
    themePrimary: rawThemePrimary ? String(rawThemePrimary) : undefined,
    themeAccent: rawThemeAccent ? String(rawThemeAccent) : undefined,
    themeFont: rawThemeFont ? String(rawThemeFont) : undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: 'INVALID_INPUT',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const data = parsed.data;
  const venue =
    data.venueName && data.venueAddress
      ? { name: data.venueName, address: data.venueAddress }
      : undefined;
  const theme =
    data.themePrimary && data.themeAccent && data.themeFont
      ? {
          primaryColor: data.themePrimary,
          accentColor: data.themeAccent,
          fontFamily: data.themeFont,
        }
      : undefined;

  // Personnalisation invitation (hors zod : ids validés ici + gating Convex).
  const rawCinematic = formData.get('invitationCinematic');
  const invitationCinematic =
    rawCinematic && isCinematicId(String(rawCinematic)) ? String(rawCinematic) : undefined;
  const rawTrack = formData.get('invitationMusicTrack');
  const rawKey = formData.get('invitationMusicKey');
  const rawMusicTitle = formData.get('invitationMusicTitle');
  const clearInvitationMusic = formData.get('clearInvitationMusic') === '1';
  let invitationMusic:
    | { source: 'library' | 'custom'; trackId?: string; s3Key?: string; title?: string }
    | undefined;
  if (rawTrack && isMusicTrackId(String(rawTrack))) {
    invitationMusic = { source: 'library', trackId: String(rawTrack) };
  } else if (rawKey) {
    invitationMusic = {
      source: 'custom',
      s3Key: String(rawKey),
      title: rawMusicTitle ? String(rawMusicTitle) : undefined,
    };
  }

  // Photo du couple : la clé S3 (prefix `invitation/{eventId}/`) est validée
  // côté Convex ; on ne transmet que la clé + dimensions post-compression.
  const rawPhotoKey = formData.get('invitationPhotoKey');
  const rawPhotoW = formData.get('invitationPhotoWidth');
  const rawPhotoH = formData.get('invitationPhotoHeight');
  const clearInvitationPhoto = formData.get('clearInvitationPhoto') === '1';
  const invitationPhoto = rawPhotoKey
    ? {
        s3Key: String(rawPhotoKey),
        width: rawPhotoW ? Number(rawPhotoW) : undefined,
        height: rawPhotoH ? Number(rawPhotoH) : undefined,
      }
    : undefined;

  // Déroulé de la journée : sérialisé en JSON par le form (array vide = efface).
  // Champ absent → on n'y touche pas ; présent (même vide) → on remplace.
  const rawSchedule = formData.get('ceremonySchedule');
  let ceremonySchedule: Array<{ time: string; title: string; note?: string }> | undefined;
  if (typeof rawSchedule === 'string') {
    try {
      const parsed = JSON.parse(rawSchedule) as unknown;
      if (Array.isArray(parsed)) {
        ceremonySchedule = parsed
          .filter((s): s is Record<string, unknown> => !!s && typeof s === 'object')
          .map((s) => ({
            time: String(s.time ?? '').slice(0, 40),
            title: String(s.title ?? '').slice(0, 120),
            note: s.note ? String(s.note).slice(0, 200) : undefined,
          }))
          .filter((s) => s.title.length > 0 || s.time.length > 0)
          .slice(0, 20);
      }
    } catch {
      // JSON malformé → on ignore ce champ.
    }
  }

  // Date limite de réponse : « YYYY-MM-DD » (fin de journée, fuseau de l'événement).
  // Champ présent mais vide = efface ; absent = inchangé.
  const rawDeadline = formData.get('rsvpDeadline');
  let rsvpDeadline: number | undefined;
  let clearRsvpDeadline = false;
  if (typeof rawDeadline === 'string') {
    if (rawDeadline === '') {
      clearRsvpDeadline = true;
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(rawDeadline)) {
      let tz = timezoneForDate;
      if (!tz) {
        try {
          const current = await getAuthedConvexClient().query(convexApi.getEventById, { eventId });
          tz = current?.timezone;
        } catch {
          tz = undefined;
        }
      }
      if (tz) rsvpDeadline = zonedLocalToUtcMs(`${rawDeadline}T23:59`, tz) ?? undefined;
    }
  }

  const convex = getAuthedConvexClient();
  try {
    await convex.mutation(convexApi.updateEvent, {
      eventId,
      ...(rsvpDeadline !== undefined ? { rsvpDeadline } : {}),
      ...(clearRsvpDeadline ? { clearRsvpDeadline: true } : {}),
      ...(ceremonySchedule !== undefined ? { ceremonySchedule } : {}),
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.partnerA !== undefined ? { partnerA: data.partnerA } : {}),
      ...(data.partnerB !== undefined ? { partnerB: data.partnerB } : {}),
      ...(data.eventDate !== undefined ? { eventDate: data.eventDate } : {}),
      ...(data.timezone !== undefined ? { timezone: data.timezone } : {}),
      ...(venue ? { venue } : {}),
      ...(data.clearVenue ? { clearVenue: true } : {}),
      ...(theme ? { theme } : {}),
      ...(invitationCinematic ? { invitationCinematic } : {}),
      ...(invitationMusic ? { invitationMusic } : {}),
      ...(clearInvitationMusic ? { clearInvitationMusic: true } : {}),
      ...(invitationPhoto ? { invitationPhoto } : {}),
      ...(clearInvitationPhoto ? { clearInvitationPhoto: true } : {}),
    });
    revalidatePath(`/fr/events/${eventId}`);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'UNKNOWN' };
  }
}

/**
 * Presigned PUT S3 pour la musique personnalisée de l'invitation (édition
 * event côté owner/agence). Mêmes gardes que côté couple : owner + feature
 * `cinematicInvitation`, préfixe `audio/{eventId}/`, ≤ 10 Mo côté client.
 */
export async function createEventMusicUploadUrlAction(
  eventId: string,
  contentType: string,
): Promise<{ ok: true; uploadUrl: string; s3Key: string } | { ok: false; error: string }> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };
  try {
    const convex = getAuthedConvexClient();
    const res = await convex.action(convexApi.createInvitationMusicUploadUrl, {
      eventId,
      contentType,
    });
    return { ok: true, ...res };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'UNKNOWN' };
  }
}

/**
 * Presigned PUT S3 pour la photo du couple (édition event côté owner/agence).
 * Mêmes gardes que la musique : owner + feature `cinematicInvitation`, préfixe
 * `invitation/{eventId}/`. Fichier compressé côté client avant l'envoi.
 */
export async function createEventInvitationPhotoUploadUrlAction(
  eventId: string,
  contentType: string,
): Promise<{ ok: true; uploadUrl: string; s3Key: string } | { ok: false; error: string }> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };
  try {
    const convex = getAuthedConvexClient();
    const res = await convex.action(convexApi.createInvitationPhotoUploadUrl, {
      eventId,
      contentType,
    });
    return { ok: true, ...res };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'UNKNOWN' };
  }
}

/** Presigned PUT S3 pour une photo de la galerie du couple (page d'invitation). */
export async function createEventGalleryUploadUrlAction(
  eventId: string,
  contentType: string,
): Promise<{ ok: true; uploadUrl: string; s3Key: string } | { ok: false; error: string }> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };
  try {
    const convex = getAuthedConvexClient();
    const res = await convex.action(convexApi.createInvitationGalleryUploadUrl, {
      eventId,
      contentType,
    });
    return { ok: true, ...res };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'UNKNOWN' };
  }
}

type WeddingPageResult = { ok: true } | { ok: false; error: string };

/** Enregistre la galerie photos du couple (liste complète, ordonnée). */
export async function setInvitationGalleryAction(
  eventId: string,
  photos: Array<{ s3Key: string; width?: number; height?: number }>,
): Promise<WeddingPageResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };
  try {
    const convex = getAuthedConvexClient();
    await convex.mutation(convexApi.setInvitationGallery, { eventId, photos });
    revalidatePath(`/fr/events/${eventId}/edit`);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'UNKNOWN' };
  }
}

/** Enregistre les rubriques de la page d'invitation (histoire, tenue, cadeaux, FAQ…). */
export async function setInvitationSectionsAction(
  eventId: string,
  sections: InvitationSections,
): Promise<WeddingPageResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };
  try {
    const convex = getAuthedConvexClient();
    await convex.mutation(convexApi.setInvitationSections, { eventId, sections });
    revalidatePath(`/fr/events/${eventId}/edit`);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'UNKNOWN' };
  }
}

export type GuestAlertStatus = {
  quota: number;
  used: number;
  remaining: number;
  seatingNextAllowedAt: number | null;
  announcementNextAllowedAt: number | null;
};

export async function guestAlertStatusAction(
  eventId: string,
): Promise<{ ok: true; status: GuestAlertStatus } | { ok: false; error: string }> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };
  try {
    const status = await getAuthedConvexClient().query(convexApi.guestAlertStatus, { eventId });
    return { ok: true, status };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'UNKNOWN' };
  }
}

const GUEST_ALERT_ERRORS = ['TOO_SOON', 'NOTHING_TO_ALERT', 'EVENT_NOT_PUBLISHED', 'FORBIDDEN'];

/** Prévient les invités présents (plan de table publié ou annonce), à la demande. */
export async function sendGuestAlertAction(
  eventId: string,
  kind: 'seating' | 'announcement',
): Promise<
  | { ok: true; whatsapp: number; sms: number; email: number; skipped: number; failed: number }
  | { ok: false; error: string }
> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };
  try {
    const res = await getAuthedConvexClient().action(convexApi.sendGuestAlert, { eventId, kind });
    return {
      ok: true,
      whatsapp: res.whatsapp,
      sms: res.sms,
      email: res.email,
      skipped: res.skipped,
      failed: res.failed,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    return { ok: false, error: GUEST_ALERT_ERRORS.find((c) => message.includes(c)) ?? 'UNKNOWN' };
  }
}

/** Valide ou supprime un message du livre d'or. */
export async function moderateGuestbookAction(
  eventId: string,
  messageId: string,
  action: 'approve' | 'delete',
): Promise<WeddingPageResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };
  try {
    const convex = getAuthedConvexClient();
    await convex.mutation(convexApi.moderateGuestbook, { eventId, messageId, action });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'UNKNOWN' };
  }
}

async function togglePublishActionWithResult(formData: FormData): Promise<EventStatusToggleResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };

  const eventId = String(formData.get('eventId') ?? '');
  const action = String(formData.get('action') ?? '');
  if (!eventId) return { ok: false, error: 'INVALID_INPUT' };
  if (action !== 'publish' && action !== 'unpublish') {
    return { ok: false, error: 'INVALID_INPUT' };
  }

  const convex = getAuthedConvexClient();
  try {
    const result =
      action === 'publish'
        ? await convex.mutation(convexApi.publishEvent, {
            eventId,
          })
        : await convex.mutation(convexApi.unpublishEvent, {
            eventId,
          });
    revalidatePath(`/fr/events/${eventId}`);
    if (action === 'publish') {
      await captureServer({
        distinctId: session.userId,
        event: EVENTS.eventPublished,
        properties: { event_id: eventId, surface: 'couple' },
      });
    }
    return { ok: true, status: result.status };
  } catch (err) {
    console.error('[togglePublish] failed', err);
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (action === 'publish') {
      await captureServer({
        distinctId: session.userId,
        event: EVENTS.eventPublishBlocked,
        properties: { event_id: eventId, surface: 'couple', reason: publishBlockReason(message) },
      });
    }
    if (message.includes('PAYG_CREDIT_REQUIRED')) {
      return { ok: false, error: 'PAYG_CREDIT_REQUIRED' };
    }
    if (message.includes('PLAN_REQUIRED')) {
      return { ok: false, error: 'PLAN_REQUIRED' };
    }
    if (message.includes('EVENT_QUOTA_EXCEEDED')) {
      return { ok: false, error: 'EVENT_QUOTA_EXCEEDED' };
    }
    if (message.includes('STUDIO_FAIR_USE_REACHED')) {
      return { ok: false, error: 'STUDIO_FAIR_USE_REACHED' };
    }
    if (message.includes('INVITATION_LIMIT_EXCEEDED')) {
      return { ok: false, error: 'INVITATION_LIMIT_EXCEEDED' };
    }
    if (message.includes('FORBIDDEN')) {
      return { ok: false, error: 'FORBIDDEN' };
    }
    if (message.includes('EVENT_NOT_FOUND')) {
      return { ok: false, error: 'EVENT_NOT_FOUND' };
    }
    return { ok: false, error: 'UNKNOWN' };
  }
}

type SubmitCustomTemplateResult =
  | { ok: true; templateId: string; metaTemplateId?: string; mock: boolean }
  | { ok: false; error: string };

/**
 * Création + soumission Meta d'un template custom WhatsApp + activation
 * sur l'événement courant + persistance du canal de notification souhaité.
 *
 * Atomique côté UX (un seul submit) mais 3 appels Convex en série :
 *  1. `whatsappTemplates:create` (validation + insert draft)
 *  2. `whatsappTemplates:submitToMeta` (HTTP Meta + transition pending)
 *  3. `events:updateMessagingConfig` (active le custom + sauve le channel)
 */
export async function submitCustomTemplateAction(
  formData: FormData,
): Promise<SubmitCustomTemplateResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };

  const eventId = String(formData.get('eventId') ?? '');
  const bodyText = String(formData.get('bodyText') ?? '');
  const ctaLabel = String(formData.get('ctaLabel') ?? '');
  const templateNotifyChannel = String(formData.get('templateNotifyChannel') ?? 'email');

  if (!eventId) return { ok: false, error: 'INVALID_INPUT' };
  if (bodyText.trim().length < 20) return { ok: false, error: 'BODY_TOO_SHORT' };
  if (bodyText.trim().length > 1024) return { ok: false, error: 'BODY_TOO_LONG' };
  if (!/\{\{1\}\}/.test(bodyText)) return { ok: false, error: 'BODY_MISSING_GUEST_PLACEHOLDER' };
  if (ctaLabel.trim().length === 0) return { ok: false, error: 'CTA_LABEL_REQUIRED' };
  if (ctaLabel.trim().length > 25) return { ok: false, error: 'CTA_LABEL_TOO_LONG' };
  if (!['whatsapp', 'email', 'both'].includes(templateNotifyChannel)) {
    return { ok: false, error: 'INVALID_CHANNEL' };
  }

  const convex = getAuthedConvexClient();

  let templateId: string;
  try {
    const created = await convex.mutation(convexApi.createWhatsappTemplate, {
      eventId,
      bodyText,
      ctaLabel,
    });
    templateId = created.id;
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'CREATE_FAILED' };
  }

  let mock = false;
  let metaTemplateId: string | undefined;
  try {
    const submitted = await convex.action(convexApi.submitWhatsappTemplateToMeta, {
      templateId,
    });
    if (!submitted.ok) {
      return { ok: false, error: submitted.error ?? 'SUBMIT_FAILED' };
    }
    mock = submitted.mock ?? false;
    // `metaTemplateId` n'existe que sur la branche `mock: false` du type RÉEL
    // (l'ancien client tapé main le déclarait toujours présent — bug latent de
    // typage révélé par la migration vers l'API générée).
    metaTemplateId = submitted.mock === false ? submitted.metaTemplateId : undefined;
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'SUBMIT_FAILED' };
  }

  try {
    await convex.mutation(convexApi.updateEventMessagingConfig, {
      eventId,
      customTemplateId: templateId,
      templateNotifyChannel: templateNotifyChannel as 'whatsapp' | 'email' | 'both',
    });
  } catch (err) {
    console.error('[submitCustomTemplate] updateMessagingConfig failed', err);
    // Ne casse pas le retour ok : le template est créé + soumis, juste pas
    // activé sur l'event. L'UI peut retry.
  }

  revalidatePath(`/fr/events/${eventId}/messaging`);
  return { ok: true, templateId, metaTemplateId, mock };
}

type UpdateRsvpConfigResult =
  | { ok: true }
  | { ok: false; error: 'UNAUTHENTICATED' | 'FEATURE_LOCKED' | 'FORBIDDEN' | 'UNKNOWN' };

/**
 * Met à jour la config du formulaire RSVP d'un event (`events.rsvpConfig`).
 * Reçoit un objet sérialisable (pas de FormData) car la config est imbriquée.
 * Sanitisée app-side (miroir de la mutation Convex qui fait autorité). Réservé
 * Premium/Pro côté Convex (`FEATURE_LOCKED` sinon).
 */
export async function updateRsvpConfigAction(
  eventId: string,
  config: RsvpConfig,
): Promise<UpdateRsvpConfigResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };

  const clean = sanitizeRsvpConfig(config);
  const convex = getAuthedConvexClient();
  try {
    await convex.mutation(convexApi.updateRsvpConfig, {
      eventId,
      config: clean,
    });
    revalidatePath(`/fr/events/${eventId}/edit`);
    revalidatePath(`/fr/events/${eventId}`);
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (message.includes('FEATURE_LOCKED')) return { ok: false, error: 'FEATURE_LOCKED' };
    if (message.includes('FORBIDDEN')) return { ok: false, error: 'FORBIDDEN' };
    return { ok: false, error: 'UNKNOWN' };
  }
}

type SetFaceSearchEnabledResult =
  | { ok: true; enabled: boolean; weddingState?: string }
  | {
      ok: false;
      error:
        | 'UNAUTHENTICATED'
        | 'FACE_SEARCH_STATE_REQUIRED'
        | 'FACE_SEARCH_STATE_BANNED'
        | 'FEATURE_NOT_IN_PLAN'
        | 'FORBIDDEN'
        | 'EVENT_NOT_FOUND'
        | 'UNKNOWN';
    };

/**
 * Active/désactive la reco-faciale d'un event (Lane T3, F7) et, dans le même
 * appel, persiste l'État/province déclaré — évite toute race entre « je
 * choisis mon État » et « j'active la feature » (cf. commentaire de la
 * mutation Convex `events.setFaceSearchEnabled`). `weddingState` vide
 * (chaîne vide) efface le champ ; `undefined` le laisse inchangé.
 */
export async function setFaceSearchEnabledAction(
  eventId: string,
  enabled: boolean,
  weddingState?: string,
): Promise<SetFaceSearchEnabledResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };

  const convex = getAuthedConvexClient();
  try {
    const result = await convex.mutation(convexApi.setFaceSearchEnabled, {
      eventId,
      enabled,
      ...(weddingState !== undefined ? { weddingState } : {}),
    });
    revalidatePath(`/fr/events/${eventId}/edit`);
    revalidatePath(`/fr/events/${eventId}/gallery`);
    return { ok: true, enabled: result.enabled, weddingState: result.weddingState };
  } catch (err) {
    console.error('[setFaceSearchEnabledAction] failed', err);
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (message.includes('FACE_SEARCH_STATE_REQUIRED')) {
      return { ok: false, error: 'FACE_SEARCH_STATE_REQUIRED' };
    }
    if (message.includes('FACE_SEARCH_STATE_BANNED')) {
      return { ok: false, error: 'FACE_SEARCH_STATE_BANNED' };
    }
    if (message.includes('FEATURE_NOT_IN_PLAN')) return { ok: false, error: 'FEATURE_NOT_IN_PLAN' };
    if (message.includes('FORBIDDEN')) return { ok: false, error: 'FORBIDDEN' };
    if (message.includes('EVENT_NOT_FOUND')) return { ok: false, error: 'EVENT_NOT_FOUND' };
    return { ok: false, error: 'UNKNOWN' };
  }
}
