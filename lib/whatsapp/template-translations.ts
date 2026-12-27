/**
 * Traductions des templates WhatsApp Cloud API pour soumission Meta multi-langue.
 *
 * Cette table contient les bodies + CTA labels des 10 templates Meta dans la
 * langue non-FR (en). Le FR reste défini ailleurs :
 *   - Invitations (5 styles) → `INVITATION_STYLES` dans `lib/whatsapp/templates.ts`
 *   - Templates utility (5) → fonctions `build*()` dans
 *     `scripts/submit-whatsapp-templates.ts`
 *
 * Le script de soumission lit ces traductions et soumet à Meta une version
 * par langue (même `name`, `language` différent — c'est le pattern canonique
 * Meta : un template logique, plusieurs traductions).
 *
 * Toute modification ici nécessite une re-soumission Meta + nouvelle
 * validation 24-48h. Les bodies doivent matcher EXACTEMENT le texte soumis.
 *
 * Placeholders Meta `{{1}}`, `{{2}}`, etc. à préserver tels quels — Meta
 * valide leur cohérence lors de la soumission (sample vars passés en regard).
 *
 * Codes langue Meta : ISO 639-1 simples (fr, en).
 */

import type { Locale } from '@/i18n/routing';
import type { InvitationStyleId } from './templates';

/**
 * Mapping locale app → code langue Meta WhatsApp.
 */
export const META_LANG_CODE: Record<Locale, string> = {
  fr: 'fr',
  en: 'en',
};

export type NonFrLocale = Exclude<Locale, 'fr'>;

interface TemplateTranslation {
  body: string;
  /** CTA label du bouton URL (max 25 chars Meta). Optionnel pour templates sans bouton. */
  cta?: string;
}

/* -------------------------------------------------------------------------- */
/*  INVITATIONS — 5 styles × 6 langues                                         */
/*  Variables : {{1}}=prénom invité, {{2}}=couple, {{3}}=date, {{4}}=mot perso */
/* -------------------------------------------------------------------------- */

export const INVITATION_TRANSLATIONS: Record<
  InvitationStyleId,
  Record<NonFrLocale, TemplateTranslation>
> = {
  classic: {
    en: {
      body: 'Hello {{1}},\n\n{{2}} are honoured to invite you to their wedding on {{3}}.\n\n{{4}}\n\nKindly confirm your attendance by tapping the button below.',
      cta: 'Confirm attendance',
    },
  },

  warm: {
    en: {
      body: "Hey {{1}}!\n\n{{2}} are getting married on {{3}} and we'd love to have you there.\n\n{{4}}\n\nReply to the invitation below — can't wait to celebrate with you.",
      cta: 'Reply',
    },
  },

  african: {
    en: {
      body: 'Dear {{1}},\n\nWith joy and blessings, {{2}} celebrate their union on {{3}}. Your presence will be our greatest blessing.\n\n{{4}}\n\nKindly confirm your attendance below.',
      cta: 'Confirm attendance',
    },
  },

  minimal: {
    en: {
      body: 'Save the date, {{1}}.\n\n{{2}}\non {{3}}\n\n{{4}}\n\nPlease reply to this invitation.',
      cta: 'View invitation',
    },
  },

  festive: {
    en: {
      body: "🎉 {{1}}, big news!\n\n{{2}} are saying YES on {{3}} and we absolutely want to celebrate this day with you.\n\n{{4}}\n\nHead to the invitation to confirm you'll be there.",
      cta: "I'm celebrating!",
    },
  },
};

/* -------------------------------------------------------------------------- */
/*  TEMPLATES UTILITY — 5 templates × 6 langues                                */
/* -------------------------------------------------------------------------- */

/**
 * `template_status_update` — notif au couple sur validation/refus de leur
 * template custom. Variables :
 *   {{1}} = prénom destinataire, {{2}} = nom du template,
 *   {{3}} = verbe de status, {{4}} = call-to-action ou raison
 */
export const TEMPLATE_STATUS_UPDATE_TRANSLATIONS: Record<NonFrLocale, TemplateTranslation> = {
  en: {
    body: 'Hello {{1}},\n\nYour WhatsApp template "{{2}}" has been {{3}} by WhatsApp.\n\n{{4}}\n\nThe Wedillybird team.',
  },
};

/**
 * `team_invitation` — pro invite collaborateur. Variables :
 *   {{1}} = prénom invité, {{2}} = nom inviteur, {{3}} = nom organisation
 */
export const TEAM_INVITATION_TRANSLATIONS: Record<NonFrLocale, TemplateTranslation> = {
  en: {
    body: 'Hello {{1}},\n\n{{2}} invites you to join the "{{3}}" team on Wedillybird.\n\nTap the button below to accept the invitation.',
    cta: 'Join the team',
  },
};

/**
 * `rsvp_reminder_d7` — rappel J-7 invité. Variables :
 *   {{1}} = prénom invité, {{2}} = couple, {{3}} = date formatée
 */
export const RSVP_REMINDER_D7_TRANSLATIONS: Record<NonFrLocale, TemplateTranslation> = {
  en: {
    body: "Hello {{1}},\n\n{{2}}'s wedding is coming up: it's in 7 days, on {{3}}.\n\nPlease confirm your attendance now to help the couple finalise the seating plan.",
    cta: 'Confirm attendance',
  },
};

/**
 * `rsvp_reminder_d1` — rappel J-1. Variables :
 *   {{1}} = prénom invité, {{2}} = couple, {{3}} = lieu
 */
export const RSVP_REMINDER_D1_TRANSLATIONS: Record<NonFrLocale, TemplateTranslation> = {
  en: {
    body: "Hello {{1}},\n\n{{2}}'s big day is tomorrow! See you at {{3}}.\n\nFind all the details and timings on your personalised invitation.",
    cta: 'View invitation',
  },
};

/**
 * `rsvp_confirmation` — accusé réception RSVP. Variables :
 *   {{1}} = prénom invité, {{2}} = statut RSVP, {{3}} = couple
 */
export const RSVP_CONFIRMATION_TRANSLATIONS: Record<NonFrLocale, TemplateTranslation> = {
  en: {
    body: 'Hello {{1}},\n\nWe have recorded your reply: {{2}}. {{3}} have been notified.\n\nThank you for your response — see you soon!',
  },
};

/**
 * `seating_published` — plan de table publié (alerte aux invités). Variables :
 *   {{1}} = prénom invité, {{2}} = couple
 */
export const SEATING_PUBLISHED_TRANSLATIONS: Record<NonFrLocale, TemplateTranslation> = {
  en: {
    body: "Hello {{1}},\n\nThe seating plan for {{2}}'s wedding is now available. Find your table on your invitation.",
    cta: 'See my table',
  },
};

/**
 * `wedding_announcement` — nouvelle annonce des mariés (alerte aux invités).
 * Le texte de l'annonce n'est pas dans le message : l'invité l'ouvre sur sa page.
 *   {{1}} = prénom invité, {{2}} = couple
 */
export const WEDDING_ANNOUNCEMENT_TRANSLATIONS: Record<NonFrLocale, TemplateTranslation> = {
  en: {
    body: 'Hello {{1}},\n\n{{2}} have an update for you about the wedding. See it on your invitation.',
    cta: 'See the update',
  },
};
