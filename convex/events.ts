import { v } from 'convex/values';
import { optionalUserId, requireUserId } from './lib/identity';
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
} from './_generated/server';
import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { assertWithinPaidGuestCap, countEventGuests, guestCapForEvent } from './lib/guestCap';
import { galleryExpiresAtFor } from './lib/eventPlan';
import { pickUniqueSlug } from './lib/uniqueSlug';
import { eventQuotaForTier, eventHasFeature, orgHasActiveAccess } from './lib/entitlements';
import { consumeOrgCredit } from './lib/creditLots';
import {
  nextCreditAccessUntil,
  STUDIO_FAIR_USE_PER_YEAR,
  studioActive,
  studioYearStart,
  subscribedTier,
} from './lib/proOffer';
import { isCompActive } from './lib/partnerInvite';
import { assertInvitationDesignAllowed } from './lib/invitationDesign';
import {
  invitationGalleryValidator,
  invitationSectionsValidator,
  sanitizeGallery,
  sanitizeSections,
} from './lib/invitationSections';
import { maxGalleryPhotos } from './lib/invitationPlan';
import { assertEventAccess } from './lib/eventAuth';
import { assertOrgWrite } from './lib/orgAuth';
import { BUDGET_CURRENCY } from './lib/currency';
import { normalizePhone, isValidE164 } from './lib/phone';
import { summarizeGuestRsvp } from './lib/guestStats';
import { sanitizeRsvpConfig } from '../lib/rsvp/questions';
import {
  deriveOverallStatus,
  hasMultipleMoments,
  pruneRemovedMoments,
  sanitizeGuestMomentIds,
  sanitizeMoments,
} from '../lib/rsvp/moments';
import { notifyEventParties } from './lib/notify';
import { decideRsvpConfigWrite } from './lib/rsvpAuth';
import { decideFaceSearchOptIn, FACE_SEARCH_NOTICE_VERSION } from './lib/biometricConsent';
import { identityLocked } from './lib/publishLock';

function toSlugBase(partnerA: string, partnerB: string): string {
  const raw = `${partnerA}-${partnerB}`
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return raw || 'event';
}

export const reconcileMaxGuests = mutation({
  args: { eventId: v.id('events') },
  handler: async (ctx, { eventId }) => {
    const requesterId = await requireUserId(ctx);
    const ev = await ctx.db.get(eventId);
    if (!ev) throw new Error('EVENT_NOT_FOUND');
    if (ev.ownerId !== requesterId) throw new Error('FORBIDDEN');
    // `maxGuests` stocké n'est plus qu'un miroir : le plafond appliqué est dérivé
    // du forfait (`guestCapForEvent`). On le réaligne pour les lecteurs directs.
    const cap = guestCapForEvent(ev);
    if (ev.maxGuests === cap) return { ok: true as const, changed: false };
    await ctx.db.patch(eventId, { maxGuests: cap, updatedAt: Date.now() });
    return {
      ok: true as const,
      changed: true,
      planTier: ev.planTier,
      maxGuests: cap,
    };
  },
});

export const update = mutation({
  args: {
    eventId: v.id('events'),
    title: v.optional(v.string()),
    partnerA: v.optional(v.string()),
    partnerB: v.optional(v.string()),
    eventDate: v.optional(v.number()),
    timezone: v.optional(v.string()),
    venue: v.optional(
      v.object({
        name: v.string(),
        address: v.string(),
      }),
    ),
    clearVenue: v.optional(v.boolean()),
    theme: v.optional(
      v.object({
        primaryColor: v.string(),
        accentColor: v.string(),
        fontFamily: v.string(),
      }),
    ),
    /** Cinématique d'ouverture (id du registre front). Gaté Premium/Pro hors sceau. */
    invitationCinematic: v.optional(v.string()),
    /** Musique de l'invitation. Gaté Premium/Pro. */
    invitationMusic: v.optional(
      v.object({
        source: v.union(v.literal('library'), v.literal('custom')),
        trackId: v.optional(v.string()),
        s3Key: v.optional(v.string()),
        title: v.optional(v.string()),
      }),
    ),
    clearInvitationMusic: v.optional(v.boolean()),
    /** Photo du couple (portrait de tête). Gaté Premium/Pro. */
    invitationPhoto: v.optional(
      v.object({
        s3Key: v.string(),
        width: v.optional(v.number()),
        height: v.optional(v.number()),
      }),
    ),
    clearInvitationPhoto: v.optional(v.boolean()),
    /** Date limite de réponse (ms UTC). */
    rsvpDeadline: v.optional(v.number()),
    clearRsvpDeadline: v.optional(v.boolean()),
    /** Déroulé de la journée — array vide = efface le programme. */
    ceremonySchedule: v.optional(
      v.array(v.object({ time: v.string(), title: v.string(), note: v.optional(v.string()) })),
    ),
  },
  handler: async (ctx, args) => {
    const requesterId = await requireUserId(ctx);
    const ev = await ctx.db.get(args.eventId);
    if (!ev) throw new Error('EVENT_NOT_FOUND');
    if (ev.ownerId !== requesterId) throw new Error('FORBIDDEN');
    assertInvitationDesignAllowed(ev, {
      cinematic: args.invitationCinematic,
      music: args.invitationMusic,
      photo: args.invitationPhoto,
    });

    const patch: Partial<Doc<'events'>> = {};

    // Délai de correction : passé 3 jours après la première publication, le
    // couple, la date et le fuseau sont figés. Renvoyer la même valeur reste
    // permis (le formulaire peut renvoyer tous ses champs).
    if (identityLocked(ev, Date.now())) {
      const sameText = (next: string | undefined, current: string) =>
        next === undefined || next.trim() === current;
      const sameDate =
        args.eventDate === undefined || Math.abs(args.eventDate - ev.eventDate) < 60_000;
      if (
        !sameText(args.partnerA, ev.coupleNames.partnerA) ||
        !sameText(args.partnerB, ev.coupleNames.partnerB) ||
        !sameDate ||
        !sameText(args.timezone, ev.timezone)
      ) {
        throw new Error('IDENTITY_LOCKED');
      }
    }

    if (args.title !== undefined) {
      const title = args.title.trim();
      if (title.length < 2 || title.length > 120) throw new Error('INVALID_TITLE');
      patch.title = title;
    }

    if (args.partnerA !== undefined || args.partnerB !== undefined) {
      const partnerA = (args.partnerA ?? ev.coupleNames.partnerA).trim();
      const partnerB = (args.partnerB ?? ev.coupleNames.partnerB).trim();
      if (partnerA.length < 1 || partnerB.length < 1) throw new Error('INVALID_COUPLE_NAMES');
      patch.coupleNames = { partnerA, partnerB };
    }

    if (args.eventDate !== undefined) {
      if (!Number.isFinite(args.eventDate) || args.eventDate <= Date.now()) {
        throw new Error('INVALID_DATE');
      }
      patch.eventDate = args.eventDate;
    }

    if (args.timezone !== undefined) {
      if (args.timezone.length === 0) throw new Error('INVALID_TIMEZONE');
      patch.timezone = args.timezone;
    }

    if (args.clearVenue) {
      patch.venue = undefined;
    } else if (args.venue) {
      patch.venue = {
        name: args.venue.name.trim(),
        address: args.venue.address.trim(),
      };
    }

    if (args.theme) {
      patch.theme = args.theme;
    }

    if (args.invitationCinematic !== undefined) {
      // Le sceau est le défaut : on ne stocke rien (champ retiré au patch).
      patch.invitationCinematic =
        args.invitationCinematic === 'seal' ? undefined : args.invitationCinematic;
    }
    if (args.clearInvitationMusic) {
      patch.invitationMusic = undefined;
    } else if (args.invitationMusic) {
      patch.invitationMusic =
        args.invitationMusic.source === 'library'
          ? { source: 'library', trackId: args.invitationMusic.trackId }
          : {
              source: 'custom',
              s3Key: args.invitationMusic.s3Key,
              title: args.invitationMusic.title?.slice(0, 120),
            };
    }
    if (args.clearInvitationPhoto) {
      patch.invitationPhoto = undefined;
    } else if (args.invitationPhoto) {
      patch.invitationPhoto = {
        s3Key: args.invitationPhoto.s3Key,
        width: args.invitationPhoto.width,
        height: args.invitationPhoto.height,
      };
    }
    if (args.ceremonySchedule !== undefined) {
      const cleaned = args.ceremonySchedule
        .map((s) => ({
          time: s.time.trim().slice(0, 40),
          title: s.title.trim().slice(0, 120),
          note: s.note?.trim().slice(0, 200) || undefined,
        }))
        .filter((s) => s.title.length > 0 || s.time.length > 0)
        .slice(0, 20);
      patch.ceremonySchedule = cleaned.length > 0 ? cleaned : undefined;
    }

    if (args.clearRsvpDeadline) {
      patch.rsvpDeadline = undefined;
    } else if (args.rsvpDeadline !== undefined) {
      if (!Number.isFinite(args.rsvpDeadline) || args.rsvpDeadline <= Date.now()) {
        throw new Error('INVALID_RSVP_DEADLINE');
      }
      patch.rsvpDeadline = args.rsvpDeadline;
    }

    patch.updatedAt = Date.now();
    await ctx.db.patch(args.eventId, patch);
    return { ok: true as const };
  },
});

/**
 * Met à jour la config messaging d'un événement (style template, mot perso,
 * canal préféré). Owner-only. Permet au couple de personnaliser comment
 * l'invitation arrive aux guests.
 */
export const updateMessagingConfig = mutation({
  args: {
    eventId: v.id('events'),
    templateStyle: v.optional(
      v.union(
        v.literal('classic'),
        v.literal('warm'),
        v.literal('african'),
        v.literal('minimal'),
        v.literal('festive'),
      ),
    ),
    personalMessage: v.optional(v.string()),
    preferredChannel: v.optional(
      v.union(v.literal('whatsapp'), v.literal('email'), v.literal('both')),
    ),
    customTemplateId: v.optional(v.id('whatsappTemplates')),
    clearCustomTemplate: v.optional(v.boolean()),
    templateNotifyChannel: v.optional(
      v.union(v.literal('whatsapp'), v.literal('email'), v.literal('both')),
    ),
  },
  handler: async (ctx, args) => {
    const requesterId = await requireUserId(ctx);
    const ev = await ctx.db.get(args.eventId);
    if (!ev) throw new Error('EVENT_NOT_FOUND');
    if (ev.ownerId !== requesterId) throw new Error('FORBIDDEN');

    const personalMessage = args.personalMessage?.trim() ?? undefined;
    if (personalMessage !== undefined && personalMessage.length > 60) {
      throw new Error('PERSONAL_MESSAGE_TOO_LONG');
    }

    const previous = ev.messagingConfig;
    const next = {
      templateStyle: args.templateStyle ?? previous?.templateStyle ?? ('warm' as const),
      preferredChannel:
        args.preferredChannel ?? previous?.preferredChannel ?? ('whatsapp' as const),
      ...(personalMessage
        ? { personalMessage }
        : args.personalMessage === undefined && previous?.personalMessage
          ? { personalMessage: previous.personalMessage }
          : {}),
      ...(args.clearCustomTemplate
        ? {}
        : args.customTemplateId !== undefined
          ? { customTemplateId: args.customTemplateId }
          : previous?.customTemplateId
            ? { customTemplateId: previous.customTemplateId }
            : {}),
      ...(args.templateNotifyChannel !== undefined
        ? { templateNotifyChannel: args.templateNotifyChannel }
        : previous?.templateNotifyChannel
          ? { templateNotifyChannel: previous.templateNotifyChannel }
          : {}),
    };

    await ctx.db.patch(args.eventId, {
      messagingConfig: next,
      updatedAt: Date.now(),
    });

    return { ok: true as const };
  },
});

/**
 * Met à jour la configuration du formulaire RSVP (`events.rsvpConfig`) :
 * (dé)activation + renommage des champs built-in et questions custom typées.
 *
 * Accès : propriétaire OU collaborateur gestionnaire (couple rattaché / planner
 * d'agence). Feature **gated Premium/Pro** (`customRsvpQuestions`) — un event
 * Essentiel ou non payé est refusé (`FEATURE_LOCKED`). Les entrées sont
 * nettoyées via `sanitizeRsvpConfig` (labels clampés, options dédoublonnées,
 * questions plafonnées, ids jamais fabriqués).
 */
export const updateRsvpConfig = mutation({
  args: {
    eventId: v.id('events'),
    config: v.object({
      askDietary: v.optional(v.boolean()),
      dietaryLabel: v.optional(v.string()),
      askNotes: v.optional(v.boolean()),
      notesLabel: v.optional(v.string()),
      askPlusOnes: v.optional(v.boolean()),
      coupleCanEdit: v.optional(v.boolean()),
      customQuestions: v.optional(
        v.array(
          v.object({
            id: v.string(),
            type: v.union(
              v.literal('short_text'),
              v.literal('long_text'),
              v.literal('single_choice'),
              v.literal('multi_choice'),
              v.literal('boolean'),
            ),
            label: v.string(),
            options: v.optional(v.array(v.string())),
            required: v.optional(v.boolean()),
            onlyIfAttending: v.optional(v.boolean()),
          }),
        ),
      ),
    }),
  },
  handler: async (ctx, args) => {
    const requesterId = await requireUserId(ctx);
    const event = await assertEventAccess(ctx, args.eventId, requesterId, { write: true });
    if (!eventHasFeature(event, 'customRsvpQuestions')) throw new Error('FEATURE_LOCKED');

    const isOwner = event.ownerId === requesterId;

    // Le couple rattaché (collaborateur rôle `couple`) ne peut modifier le
    // questionnaire que si l'agence l'y a autorisé. Le personnel d'agence
    // (co_owner / planner) et le propriétaire ne sont pas concernés par ce gate.
    let isDelegateCouple = false;
    if (!isOwner) {
      const collab = await ctx.db
        .query('eventCollaborators')
        .withIndex('by_event_user', (q) => q.eq('eventId', args.eventId).eq('userId', requesterId))
        .first();
      isDelegateCouple = collab?.role === 'couple';
    }

    // Décision d'autorité pure (testée) : refus si couple non autorisé ; seul le
    // propriétaire pilote le flag de délégation.
    const decision = decideRsvpConfigWrite({
      isOwner,
      isDelegateCouple,
      previousCoupleCanEdit: event.rsvpConfig?.coupleCanEdit,
      incomingCoupleCanEdit: args.config.coupleCanEdit,
    });
    if (!decision.allowed) throw new Error('FORBIDDEN');
    const coupleCanEdit = decision.coupleCanEdit;

    const clean = sanitizeRsvpConfig(args.config);
    await ctx.db.patch(args.eventId, {
      rsvpConfig: {
        askDietary: clean.askDietary ?? true,
        askNotes: clean.askNotes ?? true,
        askPlusOnes: clean.askPlusOnes ?? true,
        coupleCanEdit,
        customQuestions: clean.customQuestions ?? [],
        ...(clean.dietaryLabel ? { dietaryLabel: clean.dietaryLabel } : {}),
        ...(clean.notesLabel ? { notesLabel: clean.notesLabel } : {}),
      },
      updatedAt: Date.now(),
    });

    // Le couple a modifié le questionnaire d'un event d'agence → prévenir l'agence.
    if (isDelegateCouple && event.organizationId) {
      const actor = await ctx.db.get(requesterId);
      await notifyEventParties(ctx, {
        eventId: args.eventId,
        type: 'rsvp_config_changed',
        data: actor?.fullName ? { actorName: actor.fullName } : undefined,
        excludeUserId: requesterId,
        includeCouple: false,
      });
    }

    return { ok: true as const };
  },
});

/**
 * Définit les moments du mariage (cérémonie, dîner, brunch…) auxquels les
 * invités répondent séparément. Moins de 2 moments = retour à une seule réponse.
 *
 * Les réponses déjà données sont conservées : à la création des moments, la
 * réponse unique d'un invité devient sa réponse à chacun ; à la suppression
 * d'un moment, ses réponses et pointages sont retirés et le statut global est
 * recalculé. Réservé aux formules Signature et plus (`FEATURE_LOCKED`).
 */
export const updateMoments = mutation({
  args: {
    eventId: v.id('events'),
    moments: v.array(
      v.object({
        id: v.string(),
        label: v.string(),
        startsAt: v.optional(v.number()),
        place: v.optional(v.string()),
        seated: v.optional(v.boolean()),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const requesterId = await requireUserId(ctx);
    const event = await assertEventAccess(ctx, args.eventId, requesterId, { write: true });
    // Même délégation que le questionnaire RSVP : le couple rattaché à une agence
    // ne touche aux moments que si l'agence l'y autorise.
    if (event.ownerId !== requesterId) {
      const collab = await ctx.db
        .query('eventCollaborators')
        .withIndex('by_event_user', (q) => q.eq('eventId', args.eventId).eq('userId', requesterId))
        .first();
      if (collab?.role === 'couple' && !event.rsvpConfig?.coupleCanEdit) {
        throw new Error('FORBIDDEN');
      }
    }
    const next = sanitizeMoments(args.moments);
    if (next.length > 0 && !eventHasFeature(event, 'multiMoments')) {
      throw new Error('FEATURE_LOCKED');
    }
    const multi = hasMultipleMoments(next);
    const wasMulti = hasMultipleMoments(event.moments);
    const now = Date.now();

    const guests = await ctx.db
      .query('guests')
      .withIndex('by_event', (q) => q.eq('eventId', args.eventId))
      .collect();
    for (const g of guests) {
      if (!multi) {
        // Retour au mode « une seule réponse » : le statut global reste tel quel.
        if (g.momentIds || g.momentRsvps || g.momentCheckIns) {
          await ctx.db.patch(g._id, {
            momentIds: undefined,
            momentRsvps: undefined,
            momentCheckIns: undefined,
            updatedAt: now,
          });
        }
        continue;
      }
      const momentIds = sanitizeGuestMomentIds(next, g.momentIds);
      let momentRsvps = pruneRemovedMoments(g.momentRsvps, next);
      // Première activation : la réponse unique devient la réponse à chaque moment.
      if (!wasMulti && !g.momentRsvps && g.rsvpStatus !== 'pending') {
        const status = g.rsvpStatus;
        momentRsvps = next
          .filter((m) => !momentIds || momentIds.includes(m.id))
          .map((m) => ({ momentId: m.id, status, respondedAt: g.rsvpRespondedAt ?? now }));
      }
      const momentCheckIns = pruneRemovedMoments(g.momentCheckIns, next);
      const changedRemoval =
        (g.momentRsvps?.length ?? 0) !== (momentRsvps?.length ?? 0) &&
        (g.momentRsvps?.length ?? 0) > 0;
      await ctx.db.patch(g._id, {
        momentIds,
        momentRsvps,
        momentCheckIns,
        ...(changedRemoval
          ? { rsvpStatus: momentRsvps ? deriveOverallStatus(momentRsvps) : ('pending' as const) }
          : {}),
        updatedAt: now,
      });
    }

    await ctx.db.patch(args.eventId, {
      moments: next.length > 0 ? next : undefined,
      updatedAt: now,
    });
    return { ok: true as const, moments: next };
  },
});

/**
 * Active/désactive la recherche de photos par visage (reco-faciale) sur un
 * event — opt-in explicite (Lane T3, F7), pas un simple champ parmi d'autres.
 *
 * Peut mettre à jour `weddingState` dans le même appel (pour que le geofence
 * évalue la valeur qu'on est en train de choisir, pas une valeur persistée
 * potentiellement obsolète — évite toute race entre « je choisis mon État »
 * et « j'active la feature » côté UI). `weddingState: ''` efface le champ ;
 * `undefined` laisse la valeur existante inchangée.
 *
 * Activation :
 *  - Refusée (`FEATURE_NOT_IN_PLAN`) si l'event n'a pas la feature `faceSearch`
 *    dans son forfait (Essentiel n'y a jamais accès) — défense en profondeur,
 *    l'UI masque déjà le toggle dans ce cas.
 *  - Refusée (`FACE_SEARCH_STATE_BANNED`) si le `weddingState` effectif est
 *    dans `BIOMETRIC_BANNED_STATES` (IL/TX/WA — `lib/biometricConsent.ts`).
 *  - Sinon, persiste `faceSearchConsent` (horodatage + version de notice +
 *    user qui a cliqué) — SEULE preuve de consentement en base ; avant ce
 *    Lane, l'écran de consentement (`face-search-modal.tsx`) demandait bien un
 *    accord mais ne le sauvegardait JAMAIS.
 *
 * Désactivation : toujours autorisée, ne touche pas l'historique de
 * consentement (preuve qu'il a existé) — seul `faceSearchEnabled` repasse à
 * `false`. Une ré-activation ultérieure réécrit un nouveau consentement.
 *
 * Accès : owner OU collaborateur habilité en écriture (couple rattaché agence
 * inclus, cf. `assertEventAccess`) — c'est le couple, propriétaire direct ou
 * rattaché à une agence, qui porte la garantie d'avoir informé ses invités
 * (cf. `Legal.terms` clause biométrie).
 */
export const setFaceSearchEnabled = mutation({
  args: {
    eventId: v.id('events'),
    enabled: v.boolean(),
    weddingState: v.optional(v.string()),
  },
  handler: async (ctx, { eventId, enabled, weddingState }) => {
    const requesterId = await requireUserId(ctx);
    const event = await assertEventAccess(ctx, eventId, requesterId, { write: true });

    const nextWeddingState =
      weddingState !== undefined
        ? weddingState.trim().length > 0
          ? weddingState.trim().toUpperCase()
          : undefined
        : event.weddingState;

    if (!enabled) {
      await ctx.db.patch(eventId, {
        faceSearchEnabled: false,
        weddingState: nextWeddingState,
        updatedAt: Date.now(),
      });
      return { ok: true as const, enabled: false as const, weddingState: nextWeddingState };
    }

    if (!eventHasFeature(event, 'faceSearch')) {
      throw new Error('FEATURE_NOT_IN_PLAN');
    }

    const decision = decideFaceSearchOptIn(nextWeddingState);
    if (!decision.ok) {
      // STATE_REQUIRED : opt-in tenté sans juridiction déclarée (fail-closed) ;
      // STATE_BANNED : IL/TX/WA. Deux erreurs distinctes pour un message UI clair.
      throw new Error(
        decision.error === 'STATE_REQUIRED'
          ? 'FACE_SEARCH_STATE_REQUIRED'
          : 'FACE_SEARCH_STATE_BANNED',
      );
    }

    const now = Date.now();
    await ctx.db.patch(eventId, {
      faceSearchEnabled: true,
      weddingState: nextWeddingState,
      faceSearchConsent: {
        enabledAt: now,
        noticeVersion: FACE_SEARCH_NOTICE_VERSION,
        byUserId: requesterId,
      },
      updatedAt: now,
    });
    return { ok: true as const, enabled: true as const, weddingState: nextWeddingState };
  },
});

export const create = mutation({
  args: {
    title: v.string(),
    partnerA: v.string(),
    partnerB: v.string(),
    eventDate: v.number(),
    timezone: v.string(),
    venue: v.optional(
      v.object({
        name: v.string(),
        address: v.string(),
      }),
    ),
    theme: v.optional(
      v.object({
        primaryColor: v.string(),
        accentColor: v.string(),
        fontFamily: v.string(),
      }),
    ),
    /**
     * Plan envisagé par le couple lors de la création (étape "Choisir votre
     * forfait" du wizard). Devient le `planTier` officiel après paiement
     * réussi via Stripe Checkout.
     */
    pendingPlanTier: v.optional(
      v.union(v.literal('essential'), v.literal('signature'), v.literal('premium')),
    ),
    organizationId: v.optional(v.id('organizations')),
    currency: v.optional(BUDGET_CURRENCY),
    /** État/province déclaré à la création (cf. `events.weddingState`). Optionnel. */
    weddingState: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const ownerId = await requireUserId(ctx);
    const owner = await ctx.db.get(ownerId);
    if (!owner) throw new Error('OWNER_NOT_FOUND');

    // Devise du budget : explicite > devise de l'org > préférence du couple.
    const orgForCurrency = args.organizationId ? await ctx.db.get(args.organizationId) : null;

    // Garde-fou agence : un mariage rattaché à une organisation exige que (a) le
    // demandeur soit un membre habilité de l'orga et (b) l'orga ait **choisi un
    // forfait** (abonnement actif/essai ou crédit Pay-as-you-go). Sans forfait,
    // la création est refusée — une agence fraîchement onboardée doit d'abord
    // s'abonner. Miroir du publish gate ; le parcours couple (sans orga) n'est
    // pas concerné.
    if (args.organizationId) {
      await assertOrgWrite(ctx, args.organizationId, ownerId);
      if (!orgHasActiveAccess(orgForCurrency)) throw new Error('SUBSCRIPTION_REQUIRED');
    }

    const currency = args.currency ?? orgForCurrency?.currency ?? owner.preferredCurrency;

    const title = args.title.trim();
    const partnerA = args.partnerA.trim();
    const partnerB = args.partnerB.trim();
    if (title.length < 2 || title.length > 120) throw new Error('INVALID_TITLE');
    if (partnerA.length < 1 || partnerB.length < 1) throw new Error('INVALID_COUPLE_NAMES');
    if (args.timezone.length === 0) throw new Error('INVALID_TIMEZONE');
    if (!Number.isFinite(args.eventDate) || args.eventDate <= Date.now()) {
      throw new Error('INVALID_DATE');
    }

    const base = toSlugBase(partnerA, partnerB);
    const slug = await pickUniqueSlug(ctx, 'events', 'by_slug', 'slug', base);

    const now = Date.now();

    // Forfait particulier offert (lien partenaire « compte personnel ») : c'est
    // ici qu'il se consomme, au premier mariage créé — avant, il n'y avait pas
    // d'événement à créditer.
    //
    // Jamais sur un mariage d'agence : celui-là est déjà couvert par
    // l'organisation, et brûler la créance dessus la ferait disparaître sans
    // rien donner. Elle reste alors en attente du mariage personnel.
    const comped = !args.organizationId ? owner.compedEventPlan : undefined;
    const compedFields = comped
      ? {
          planTier: comped.tier,
          paidAt: now,
          // Même calcul que le chemin payant : un forfait offert ouvre
          // exactement les mêmes droits, à la même échéance.
          galleryExpiresAt: galleryExpiresAtFor(comped.tier, args.eventDate),
          compedPlan: {
            grantedBy: comped.grantedBy,
            grantedAt: now,
            reason: comped.reason ?? 'partner_invite',
          },
        }
      : {};

    const id = await ctx.db.insert('events', {
      ownerId,
      slug,
      title,
      coupleNames: { partnerA, partnerB },
      eventDate: args.eventDate,
      timezone: args.timezone,
      ...(args.venue
        ? { venue: { name: args.venue.name.trim(), address: args.venue.address.trim() } }
        : {}),
      ...(args.theme ? { theme: args.theme } : {}),
      status: 'draft' as const,
      // planTier left undefined until the owner pays (Essentiel or Premium) —
      // sauf forfait offert, appliqué juste au-dessus.
      ...compedFields,
      ...(args.pendingPlanTier && !comped ? { pendingPlanTier: args.pendingPlanTier } : {}),
      ...(args.organizationId ? { organizationId: args.organizationId } : {}),
      ...(currency ? { currency } : {}),
      ...(args.weddingState?.trim()
        ? { weddingState: args.weddingState.trim().toUpperCase() }
        : {}),
      maxGuests: guestCapForEvent({
        planTier: comped?.tier,
        pendingPlanTier: args.pendingPlanTier,
        organizationId: args.organizationId,
      }),
      createdAt: now,
      updatedAt: now,
    });

    // La créance est à usage unique : on l'efface une fois posée sur l'event.
    if (comped) {
      await ctx.db.patch(ownerId, { compedEventPlan: undefined });
    }

    return { id, slug };
  },
});

export const listByOwner = query({
  args: {},
  handler: async (ctx) => {
    const ownerId = await requireUserId(ctx);
    const rows = await ctx.db
      .query('events')
      .withIndex('by_owner', (q) => q.eq('ownerId', ownerId))
      .order('desc')
      .collect();
    return rows.map((e) => ({
      _id: e._id,
      slug: e.slug,
      title: e.title,
      coupleNames: e.coupleNames,
      eventDate: e.eventDate,
      timezone: e.timezone,
      status: e.status,
      planTier: e.planTier,
      pendingPlanTier: e.pendingPlanTier,
      maxGuests: guestCapForEvent(e),
      venue: e.venue,
      updatedAt: e.updatedAt,
    }));
  },
});

export const getById = query({
  args: { eventId: v.id('events') },
  handler: async (ctx, { eventId }) => {
    const requesterId = await requireUserId(ctx);
    const ev = await ctx.db.get(eventId);
    if (!ev) return null;
    if (ev.ownerId !== requesterId) {
      const collab = await ctx.db
        .query('eventCollaborators')
        .withIndex('by_event_user', (q) => q.eq('eventId', eventId).eq('userId', requesterId))
        .first();
      // Ni propriétaire ni collaborateur → renvoyer `null` (et non un throw
      // FORBIDDEN) : les pages font `if (!event) notFound()` → 404 propre au
      // lieu d'un 500 non géré. Bonus sécurité : ne révèle pas à un tiers
      // l'existence de l'event (pas de distinction not-found / forbidden).
      if (!collab) return null;
    }
    // Plafond réel de la grille (pas le `maxGuests` historique de 5000).
    return {
      ...ev,
      maxGuests: guestCapForEvent(ev),
      guestCount: await countEventGuests(ctx, eventId),
    };
  },
});

/**
 * Décide si un event peut être publié et, le cas échéant, ce qui le paie.
 * Fonction pure extraite pour être testable sans environnement Convex.
 *
 * Cas valides :
 *  1. Particulier payé (`planTier !== undefined`) → publish OK, rien à faire.
 *  2. Mariage d'agence déjà couvert (`alreadyCovered`) → republication
 *     gratuite : un mariage dépublié puis republié ne se paie pas deux fois.
 *  3. Pro avec abonnement `active`/`trialing` ou compte offert → publish OK,
 *     couvert par l'abonnement. Le Studio a un usage raisonnable de 30
 *     mariages par année d'abonnement : au-delà, un crédit est consommé s'il
 *     en reste, sinon `STUDIO_FAIR_USE_REACHED`.
 *  4. Pro sans abonnement mais `paygCredits > 0` → publish OK, consomme 1
 *     crédit (le lot qui expire le plus tôt).
 *
 * Cas refusés :
 *  - Particulier sans plan ET sans orga → PLAN_REQUIRED.
 *  - Pro sans abonnement ET sans crédit → PAYG_CREDIT_REQUIRED.
 */
export type PaygPublishGateInput = {
  event: {
    planTier?: 'essential' | 'signature' | 'premium';
    organizationId?: Id<'organizations'>;
    /** Déjà payé lors d'une publication précédente. */
    alreadyCovered?: boolean;
  };
  organization: {
    subscriptionStatus?: 'trialing' | 'active' | 'past_due' | 'canceled' | 'unpaid';
    paygCredits?: number;
    /** Compte offert (lien partenaire) — vaut abonnement tant qu'il court. */
    compedSubscription?: { expiresAt: number } | null;
  } | null;
  /** Instant de référence, injectable pour les tests. */
  now?: number;
  /**
   * Quota d'events actifs simultanés du tier Pro (5/20/50 ; `null`/absent =
   * aucun quota appliqué). Optionnel pour rétro-compat : un appelant qui ne le
   * passe pas ne déclenche aucun check de quota.
   */
  activeEventsQuota?: number | null;
  /** Nb d'events déjà `active` pour l'orga, hors celui en cours de publication. */
  activeEventCount?: number;
  /**
   * Usage raisonnable du Studio : mariages déjà couverts par l'abonnement sur
   * l'année en cours, et plafond. Absent = pas de plafond (anciens tiers).
   */
  studioFairUse?: { used: number; limit: number } | null;
};

export type PaygPublishGateDecision =
  | { ok: true; consumeCredit: false; coverage: 'consumer' | 'existing' | 'subscription' }
  | { ok: true; consumeCredit: true; nextCredits: number; coverage: 'credit' }
  | {
      ok: false;
      error:
        | 'PLAN_REQUIRED'
        | 'PAYG_CREDIT_REQUIRED'
        | 'EVENT_QUOTA_EXCEEDED'
        | 'STUDIO_FAIR_USE_REACHED';
    };

export function decidePublishGate(input: PaygPublishGateInput): PaygPublishGateDecision {
  const { event, organization } = input;
  // Particulier déjà payé : pas besoin de toucher l'orga.
  if (event.planTier !== undefined) {
    return { ok: true as const, consumeCredit: false as const, coverage: 'consumer' as const };
  }
  // Particulier sans plan ET sans organisation → bloqué.
  if (!event.organizationId) {
    return { ok: false as const, error: 'PLAN_REQUIRED' as const };
  }
  const credits = organization?.paygCredits ?? 0;
  const creditDecision = () =>
    credits > 0
      ? {
          ok: true as const,
          consumeCredit: true as const,
          nextCredits: credits - 1,
          coverage: 'credit' as const,
        }
      : null;

  // Pro : abonnement actif, compte OFFERT en cours, ou crédit PAYG.
  //
  // Sans la branche « offert », une agence à qui l'on a ouvert un compte
  // pourrait CRÉER un mariage (`orgHasActiveAccess` la laisse passer) mais pas
  // le PUBLIER — elle construirait tout son événement pour se heurter au mur
  // à la dernière étape. Un cadeau à moitié ouvert est pire qu'un refus franc.
  const status = organization?.subscriptionStatus;
  const hasActiveSub =
    status === 'active' ||
    status === 'trialing' ||
    isCompActive(organization?.compedSubscription, input.now ?? Date.now());
  if (hasActiveSub) {
    // Quota d'events actifs simultanés : si l'orga est déjà à son quota de
    // tier, on bloque (l'event simultané supplémentaire est un upsell payant,
    // pas inclus). Skip si quota/compte non fournis (rétro-compat).
    if (
      input.activeEventsQuota != null &&
      input.activeEventCount != null &&
      input.activeEventCount >= input.activeEventsQuota
    ) {
      return { ok: false as const, error: 'EVENT_QUOTA_EXCEEDED' as const };
    }
  }
  // Déjà payé : la republication ne coûte rien (après le quota simultané, qui
  // compte les mariages en ligne quelle que soit leur couverture).
  if (event.alreadyCovered) {
    return { ok: true as const, consumeCredit: false as const, coverage: 'existing' as const };
  }
  if (hasActiveSub) {
    const fair = input.studioFairUse;
    if (fair && fair.used >= fair.limit) {
      return creditDecision() ?? { ok: false as const, error: 'STUDIO_FAIR_USE_REACHED' as const };
    }
    return { ok: true as const, consumeCredit: false as const, coverage: 'subscription' as const };
  }
  return creditDecision() ?? { ok: false as const, error: 'PAYG_CREDIT_REQUIRED' as const };
}

/**
 * Bascule un event en `active` (publié). Owner-only. Le payment-gating
 * (= refus de publier si pas de plan particulier ET orga sans sub ni crédit
 * PAYG) est appliqué ici car c'est le seul point d'entrée serveur. L'UI le
 * double côté client en désactivant le bouton, mais la mutation DOIT le
 * rejeter aussi pour sécuriser le funnel.
 *
 * Cas pro PAYG : consomme atomiquement 1 crédit (lot le plus proche de son
 * échéance) et ouvre 12 mois d'accès après la date du mariage. La couverture
 * est notée sur l'event : une republication ne consomme rien.
 */
export const publish = mutation({
  args: { eventId: v.id('events') },
  handler: async (ctx, { eventId }) => {
    const requesterId = await requireUserId(ctx);
    const ev = await ctx.db.get(eventId);
    if (!ev) throw new Error('EVENT_NOT_FOUND');
    if (ev.ownerId !== requesterId) throw new Error('FORBIDDEN');

    const orgId = ev.organizationId;
    const org = orgId ? await ctx.db.get(orgId) : null;
    const now = Date.now();

    // Quota d'events actifs simultanés (Pro avec sub active) et usage
    // raisonnable du Studio : on lit les events de l'orga une seule fois.
    let activeEventsQuota: number | null | undefined;
    let activeEventCount: number | undefined;
    let studioFairUse: { used: number; limit: number } | null = null;
    if (orgId && org) {
      activeEventsQuota = eventQuotaForTier(subscribedTier(org, now) ?? undefined);
      const isStudio = studioActive(org, now);
      if (activeEventsQuota != null || isStudio) {
        const orgEvents = await ctx.db
          .query('events')
          .withIndex('by_organization', (q) => q.eq('organizationId', orgId))
          .collect();
        activeEventCount = orgEvents.filter(
          (e) => e.status === 'active' && e._id !== eventId,
        ).length;
        if (isStudio) {
          const since = studioYearStart(org, now);
          studioFairUse = {
            used: orgEvents.filter(
              (e) => e.proCoverage?.kind === 'subscription' && e.proCoverage.at >= since,
            ).length,
            limit: STUDIO_FAIR_USE_PER_YEAR,
          };
        }
      }
    }

    const decision = decidePublishGate({
      event: {
        planTier: ev.planTier,
        organizationId: ev.organizationId,
        alreadyCovered: ev.proCoverage !== undefined,
      },
      organization: org
        ? {
            subscriptionStatus: org.subscriptionStatus,
            paygCredits: org.paygCredits,
            compedSubscription: org.compedSubscription,
          }
        : null,
      now,
      activeEventsQuota,
      activeEventCount,
      studioFairUse,
    });
    if (!decision.ok) {
      throw new Error(decision.error);
    }

    // FON2-001 : le nombre d'invités doit tenir dans le plafond du forfait payé.
    await assertWithinPaidGuestCap(ctx, ev);

    const patch: Partial<Doc<'events'>> = { status: 'active' as const, updatedAt: now };
    if (ev.firstPublishedAt === undefined) patch.firstPublishedAt = now;
    if (decision.consumeCredit && ev.organizationId && org) {
      // Lot le plus proche de son échéance ; throw si tous ont expiré entre-temps.
      await consumeOrgCredit(ctx, ev.organizationId, now);
      await ctx.db.patch(ev.organizationId, {
        creditAccessUntil: nextCreditAccessUntil(org.creditAccessUntil, ev.eventDate, now),
        updatedAt: now,
      });
      patch.proCoverage = { kind: 'credit', at: now };
    } else if (decision.coverage === 'subscription') {
      patch.proCoverage = { kind: 'subscription', at: now };
    }
    await ctx.db.patch(eventId, patch);
    return { ok: true as const, status: 'active' as const };
  },
});

/**
 * Renseigne l'UI sur l'état du quota d'events actifs simultanés d'une orga Pro,
 * pour pré-désactiver le bouton « Publier » et afficher un hint clair plutôt
 * que de laisser la mutation `publishEvent` throw EVENT_QUOTA_EXCEEDED en
 * silence (le form action ne remonte pas l'erreur).
 *
 * `applicable: false` quand le quota ne s'applique pas (event non-pro, orga
 * sans sub active — le PAYG paie à l'event, pas de quota — ou tier sans cap).
 * Le compte exclut l'event courant (celui qu'on s'apprête à publier).
 */
export const orgPublishQuotaStatus = query({
  args: { eventId: v.id('events') },
  handler: async (ctx, { eventId }) => {
    const requesterId = await requireUserId(ctx);
    const event = await ctx.db.get(eventId);
    if (!event || !event.organizationId) return { applicable: false as const };
    const orgId = event.organizationId;

    const membership = await ctx.db
      .query('organizationMemberships')
      .withIndex('by_org_user', (q) => q.eq('organizationId', orgId).eq('userId', requesterId))
      .first();
    if (!membership || membership.status !== 'active') return { applicable: false as const };

    const org = await ctx.db.get(orgId);
    if (!org) return { applicable: false as const };
    // Mêmes couvertures que `decidePublishGate`, compte offert compris : la
    // mutation `publish` applique le quota du tier à un compte offert aussi, or
    // un `applicable: false` ici laissait le bouton actif jusqu'au throw
    // EVENT_QUOTA_EXCEEDED, que le form action ne remonte pas.
    const hasActiveSub =
      org.subscriptionStatus === 'active' ||
      org.subscriptionStatus === 'trialing' ||
      isCompActive(org.compedSubscription);
    if (!hasActiveSub) return { applicable: false as const };

    const quota = eventQuotaForTier(subscribedTier(org, Date.now()) ?? undefined);
    if (quota == null) return { applicable: false as const };

    const orgEvents = await ctx.db
      .query('events')
      .withIndex('by_organization', (q) => q.eq('organizationId', orgId))
      .collect();
    const activeEventCount = orgEvents.filter(
      (e) => e.status === 'active' && e._id !== eventId,
    ).length;

    return {
      applicable: true as const,
      quota,
      activeEventCount,
      atQuota: activeEventCount >= quota,
    };
  },
});

/**
 * Cleanup biométrique partagé : supprime les rows `photoFaces` d'un event et
 * schedule (best-effort) la suppression de sa Face Collection Rekognition.
 * N'écrit PAS `events.faceCollectionId` / `faceSearchEnabled` — à la charge du
 * caller (qui fait déjà son propre `ctx.db.patch` pour ses autres champs).
 *
 * Réutilisé par `archive()` (archivage manuel owner) ET
 * `purgeExpiredBiometricData` (cron quotidien Lane T3, F7) — même logique,
 * deux déclencheurs.
 */
async function cleanupEventFaceCollection(
  ctx: MutationCtx,
  eventId: Id<'events'>,
  faceCollectionId: string | undefined,
): Promise<void> {
  const photoFaceRows = await ctx.db
    .query('photoFaces')
    .withIndex('by_event', (q) => q.eq('eventId', eventId))
    .collect();
  for (const row of photoFaceRows) {
    await ctx.db.delete(row._id);
  }
  if (faceCollectionId) {
    await ctx.scheduler.runAfter(0, internal.photosFaceSearch.deleteFaceCollection, {
      collectionId: faceCollectionId,
    });
  }
}

/**
 * Archive un event (soft delete). Owner-only. Bascule le status à `archived`
 * et déclenche le cleanup AWS associé (Face Collection Rekognition + rows
 * `photoFaces` côté DB). Pas de hard-delete des `events` ni des `photos` :
 * la rétention métier (factures, RGPD) doit pouvoir s'appuyer dessus.
 *
 * Idempotent : si l'event est déjà `archived`, retourne `{ alreadyArchived:
 * true }` sans rien faire.
 */
export const archive = mutation({
  args: { eventId: v.id('events') },
  handler: async (ctx, { eventId }) => {
    const requesterId = await requireUserId(ctx);
    const ev = await ctx.db.get(eventId);
    if (!ev) throw new Error('EVENT_NOT_FOUND');
    if (ev.ownerId !== requesterId) throw new Error('FORBIDDEN');
    if (ev.status === 'archived') {
      return { ok: true as const, alreadyArchived: true as const };
    }

    const now = Date.now();
    await cleanupEventFaceCollection(ctx, eventId, ev.faceCollectionId);

    await ctx.db.patch(eventId, {
      status: 'archived' as const,
      faceCollectionId: undefined,
      faceSearchEnabled: false,
      updatedAt: now,
    });
    return { ok: true as const, alreadyArchived: false as const };
  },
});

/**
 * Purge biométrique automatique (Lane T3, F7) : pour tout event dont
 * `galleryExpiresAt` est dépassé et qui porte encore une Face Collection
 * (`faceCollectionId` set), supprime les visages indexés — même cleanup que
 * `archive()`, déclenché par expiration plutôt que par un archivage manuel
 * (un event qui expire sans jamais être archivé ne doit PAS garder ses
 * visages indexés indéfiniment). Repasse aussi `faceSearchEnabled` à `false`
 * (plus de collection à interroger).
 *
 * Idempotent : un event déjà purgé (`faceCollectionId` undefined) est ignoré
 * dès le filtre — un re-run (retry cron, double invocation) ne fait rien de
 * plus. Scan complet de `events` : cron quotidien à faible fréquence sur une
 * table encore modeste (pas d'index dédié pour l'instant) — à indexer sur
 * `galleryExpiresAt` si ça devient un point chaud, même logique que
 * `by_eventDate` pour les reminders (cf. schema.ts).
 */
export const purgeExpiredBiometricData = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const events = await ctx.db.query('events').collect();
    let purged = 0;
    for (const event of events) {
      if (!event.faceCollectionId) continue;
      if (event.galleryExpiresAt === undefined || event.galleryExpiresAt > now) continue;

      await cleanupEventFaceCollection(ctx, event._id, event.faceCollectionId);
      await ctx.db.patch(event._id, {
        faceCollectionId: undefined,
        faceSearchEnabled: false,
        updatedAt: now,
      });
      purged += 1;
    }
    return { ok: true as const, purged };
  },
});

export const unpublish = mutation({
  args: { eventId: v.id('events') },
  handler: async (ctx, { eventId }) => {
    const requesterId = await requireUserId(ctx);
    const ev = await ctx.db.get(eventId);
    if (!ev) throw new Error('EVENT_NOT_FOUND');
    if (ev.ownerId !== requesterId) throw new Error('FORBIDDEN');
    await ctx.db.patch(eventId, { status: 'draft' as const, updatedAt: Date.now() });
    return { ok: true as const, status: 'draft' as const };
  },
});

export const getBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const ev = await ctx.db
      .query('events')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .first();
    if (!ev) return null;
    // SEC-016 : un brouillon n'est visible que de ses organisateurs (le slug,
    // dérivé des prénoms, est devinable). Anonyme ou tiers → comme inexistant.
    if (ev.status === 'draft') {
      const viewerId = await optionalUserId(ctx);
      if (!viewerId) return null;
      if (ev.ownerId !== viewerId) {
        const collab = await ctx.db
          .query('eventCollaborators')
          .withIndex('by_event_user', (q) => q.eq('eventId', ev._id).eq('userId', viewerId))
          .first();
        if (!collab) return null;
      }
    }
    return {
      _id: ev._id,
      slug: ev.slug,
      title: ev.title,
      coupleNames: ev.coupleNames,
      eventDate: ev.eventDate,
      timezone: ev.timezone,
      venue: ev.venue,
      theme: ev.theme,
      status: ev.status,
      maxGuests: guestCapForEvent(ev),
    };
  },
});

/**
 * Lookup public d'un event qui appartient à une organisation donnée et qui
 * est `status: 'active'`. Sert la page d'événement publique sous le
 * sous-domaine `<slug>.wedillybird.com/event/<eventSlug>`.
 *
 * Le slug d'event est globalement unique (index `by_slug`) mais on filtre
 * en plus sur l'organizationId pour empêcher qu'un sous-domaine d'orga A
 * affiche un event de l'orga B (même si l'attaquant connaît le slug).
 *
 * On retourne uniquement le shape "public" (pas d'ownerId, pas de
 * planTier, pas de messagingConfig) — la page publique n'a pas à les
 * exposer.
 */
export const findPublicEventBySlug = query({
  args: {
    orgSlug: v.string(),
    eventSlug: v.string(),
  },
  handler: async (ctx, { orgSlug, eventSlug }) => {
    const slug = eventSlug.trim();
    const orgSlugTrim = orgSlug.trim().toLowerCase();
    if (!slug || !orgSlugTrim) return null;

    const org = await ctx.db
      .query('organizations')
      .withIndex('by_slug', (q) => q.eq('slug', orgSlugTrim))
      .first();
    if (!org) return null;

    const ev = await ctx.db
      .query('events')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .first();
    if (!ev) return null;
    if (ev.organizationId !== org._id) return null;
    if (ev.status !== 'active') return null;

    return {
      _id: ev._id,
      slug: ev.slug,
      title: ev.title,
      coupleNames: ev.coupleNames,
      eventDate: ev.eventDate,
      timezone: ev.timezone,
      venue: ev.venue,
      theme: ev.theme,
    };
  },
});

/**
 * Récupère un event vérifié pour ownership + sa messagingConfig — utilisé
 * par les actions Convex (broadcast invitations, rappels) qui doivent
 * accéder à la DB depuis un contexte sans mutation. Owner-only.
 */
export const _getForBroadcast = internalQuery({
  args: { eventId: v.id('events'), requesterId: v.id('users') },
  handler: async (ctx, { eventId, requesterId }) => {
    const ev = await ctx.db.get(eventId);
    if (!ev) return null;
    if (ev.ownerId !== requesterId) return null;
    const owner = await ctx.db.get(ev.ownerId);
    return {
      _id: ev._id,
      title: ev.title,
      coupleNames: ev.coupleNames,
      eventDate: ev.eventDate,
      timezone: ev.timezone,
      status: ev.status,
      ownerLocale: owner?.locale,
      messagingConfig: ev.messagingConfig,
      guestCap: guestCapForEvent(ev),
      guestCount: await countEventGuests(ctx, ev._id),
    };
  },
});

export type EventListItem = {
  _id: Id<'events'>;
  slug: string;
  title: string;
  coupleNames: { partnerA: string; partnerB: string };
  eventDate: number;
  timezone: string;
  status: 'draft' | 'active' | 'archived' | 'cancelled';
  planTier?: 'essential' | 'signature' | 'premium';
  pendingPlanTier?: 'essential' | 'signature' | 'premium';
  paidAt?: number;
  galleryExpiresAt?: number;
  maxGuests: number;
  venue?: { name: string; address: string; lat?: number; lng?: number };
  updatedAt: number;
};

/* ============================ ESPACE COUPLE (mariages d'agence) ============================ */

/**
 * Rattache un couple à un mariage créé par l'agence : retrouve (ou crée) l'user par
 * téléphone et l'ajoute en collaborateur rôle `couple`. Le couple accède ensuite à
 * son espace en se connectant avec ce numéro (OTP réutilise l'user par téléphone,
 * cf. auth.verifyOtp). Réservé à l'agence propriétaire du mariage (org-write).
 */
export const linkCouple = mutation({
  args: { eventId: v.id('events'), phone: v.string() },
  handler: async (ctx, args) => {
    const requesterId = await requireUserId(ctx);
    const event = await ctx.db.get(args.eventId);
    if (!event) throw new Error('EVENT_NOT_FOUND');
    if (!event.organizationId) throw new Error('NOT_AN_ORG_EVENT');
    await assertOrgWrite(ctx, event.organizationId, requesterId);

    const normalized = normalizePhone(args.phone);
    if (!normalized || !isValidE164(normalized)) throw new Error('INVALID_PHONE');

    const now = Date.now();
    let user = await ctx.db
      .query('users')
      .withIndex('by_phone', (q) => q.eq('phone', normalized))
      .first();
    if (!user) {
      const userId = await ctx.db.insert('users', {
        phone: normalized,
        locale: 'fr',
        role: 'couple',
        createdAt: now,
        lastSeenAt: now,
      });
      user = await ctx.db.get(userId);
    }
    if (!user) throw new Error('USER_CREATE_FAILED');

    const existing = await ctx.db
      .query('eventCollaborators')
      .withIndex('by_event_user', (q) => q.eq('eventId', args.eventId).eq('userId', user!._id))
      .first();
    if (existing) {
      if (existing.role !== 'couple') await ctx.db.patch(existing._id, { role: 'couple' });
      return { ok: true as const, userId: user._id, alreadyLinked: true };
    }
    await ctx.db.insert('eventCollaborators', {
      eventId: args.eventId,
      userId: user._id,
      role: 'couple',
      invitedBy: requesterId,
      invitedAt: now,
      acceptedAt: now,
    });
    return { ok: true as const, userId: user._id, alreadyLinked: false };
  },
});

/** Détache le couple d'un mariage (retire les collaborateurs rôle `couple`). Org-write. */
export const unlinkCouple = mutation({
  args: { eventId: v.id('events') },
  handler: async (ctx, { eventId }) => {
    const requesterId = await requireUserId(ctx);
    const event = await ctx.db.get(eventId);
    if (!event) throw new Error('EVENT_NOT_FOUND');
    if (!event.organizationId) throw new Error('NOT_AN_ORG_EVENT');
    await assertOrgWrite(ctx, event.organizationId, requesterId);
    const collabs = await ctx.db
      .query('eventCollaborators')
      .withIndex('by_event', (q) => q.eq('eventId', eventId))
      .collect();
    for (const c of collabs.filter((c) => c.role === 'couple')) await ctx.db.delete(c._id);
    return { ok: true as const };
  },
});

/** Le ou les couples rattachés à un mariage (affichage agence). Org-read implicite via owner. */
export const coupleLinks = query({
  args: { eventId: v.id('events') },
  handler: async (ctx, { eventId }) => {
    const requesterId = await requireUserId(ctx);
    const event = await ctx.db.get(eventId);
    if (!event || !event.organizationId) return [];
    await assertOrgWrite(ctx, event.organizationId, requesterId);
    const collabs = await ctx.db
      .query('eventCollaborators')
      .withIndex('by_event', (q) => q.eq('eventId', eventId))
      .collect();
    const couples = collabs.filter((c) => c.role === 'couple');
    const rows = await Promise.all(
      couples.map(async (c) => {
        const u = await ctx.db.get(c.userId);
        return u ? { userId: u._id, phone: u.phone, invitedAt: c.invitedAt } : null;
      }),
    );
    return rows.filter((r): r is { userId: Id<'users'>; phone: string; invitedAt: number } => !!r);
  },
});

/**
 * Vue « espace couple » d'un mariage : infos couple-safe (date, lieu, statut) + stats
 * invités/RSVP. Propriétaire OU collaborateur (donc le couple rattaché). N'expose
 * PAS le budget ni les marges de l'agence.
 */
export const coupleOverview = query({
  args: { eventId: v.id('events') },
  handler: async (ctx, { eventId }) => {
    const requesterId = await requireUserId(ctx);
    const event = await assertEventAccess(ctx, eventId, requesterId);
    const guests = await ctx.db
      .query('guests')
      .withIndex('by_event', (q) => q.eq('eventId', eventId))
      .collect();
    return {
      _id: event._id,
      title: event.title,
      coupleNames: event.coupleNames,
      eventDate: event.eventDate,
      timezone: event.timezone,
      venue: event.venue ?? null,
      status: event.status,
      guestStats: summarizeGuestRsvp(guests),
    };
  },
});

/** Mariages où l'user est rattaché comme `couple` — entrée de l'espace couple. */
export const listMineAsCouple = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const collabs = await ctx.db
      .query('eventCollaborators')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .collect();
    const events = await Promise.all(
      collabs.filter((c) => c.role === 'couple').map((c) => ctx.db.get(c.eventId)),
    );
    return events
      .filter((e): e is Doc<'events'> => e !== null)
      .map((e) => ({
        _id: e._id,
        title: e.title,
        coupleNames: e.coupleNames,
        eventDate: e.eventDate,
        timezone: e.timezone,
        venue: e.venue ?? null,
        status: e.status,
      }));
  },
});

/**
 * Galerie photos du couple sur la page d'invitation. Écriture réservée au
 * propriétaire, au personnel d'agence et au couple rattaché (même garde que
 * l'édition de l'event). Remplace la liste entière (ordre = ordre d'affichage) ;
 * plafond selon la formule (`invitationPlan.ts`).
 */
export const setInvitationGallery = mutation({
  args: { eventId: v.id('events'), photos: invitationGalleryValidator },
  handler: async (ctx, args) => {
    const requesterId = await requireUserId(ctx);
    const event = await assertEventAccess(ctx, args.eventId, requesterId, { write: true });
    const cleaned = sanitizeGallery(String(args.eventId), args.photos, maxGalleryPhotos(event));
    await ctx.db.patch(args.eventId, {
      invitationGallery: cleaned.length > 0 ? cleaned : undefined,
      updatedAt: Date.now(),
    });
    return null;
  },
});

/**
 * Rubriques optionnelles de la page d'invitation (annonce, histoire, tenue,
 * hébergements, cadeaux, FAQ, contacts, plan de table partagé) + ordre /
 * masquage. Sanitize + bornes côté serveur. Un objet vide efface tout.
 */
export const setInvitationSections = mutation({
  args: { eventId: v.id('events'), sections: invitationSectionsValidator },
  handler: async (ctx, args) => {
    const requesterId = await requireUserId(ctx);
    await assertEventAccess(ctx, args.eventId, requesterId, { write: true });
    await ctx.db.patch(args.eventId, {
      invitationSections: sanitizeSections(args.sections),
      updatedAt: Date.now(),
    });
    return null;
  },
});

/** Garde d'accès (écriture sur l'event, sans gating de forfait) pour l'upload de la galerie. */
export const assertCanEditEvent = internalQuery({
  args: { eventId: v.id('events'), requesterId: v.id('users') },
  handler: async (ctx, { eventId, requesterId }) => {
    const event = await assertEventAccess(ctx, eventId, requesterId, { write: true });
    return { eventId: event._id };
  },
});
