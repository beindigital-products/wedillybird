'use node';

import { v } from 'convex/values';
import { internal } from './_generated/api';
import { internalAction } from './_generated/server';
import { sendWhatsAppCloudTemplate } from './lib/whatsappCloud';
import { resolveChannel } from './lib/channelRouting';
import { isTwilioConfigured, sendTwilioSms } from './lib/twilioSms';

/**
 * Action interne d'envoi d'un rappel WhatsApp J-7 / J-1 via Meta Cloud API.
 *
 * Mode mock auto si `WHATSAPP_ACCESS_TOKEN` ou `WHATSAPP_PHONE_NUMBER_ID`
 * absents (logs en console — utile en dev sans creds Meta).
 *
 * Le caller (`reminders.dispatchDailyGuestReminders`) a déjà résolu le nom
 * de template Meta + construit la liste des `bodyParams`. On marque le
 * guest avec `reminderD7SentAt` / `reminderD1SentAt` au succès, idempotent.
 */
export const sendGuestWhatsappReminder = internalAction({
  args: {
    guestId: v.id('guests'),
    to: v.string(),
    templateName: v.string(),
    bodyParams: v.array(v.string()),
    urlButtonParam: v.string(),
    tier: v.union(v.literal('d7'), v.literal('d1')),
    // Optionnel (back-compat scheduler) mais toujours passé par le dispatch :
    // permet de rattacher la ligne smsDeliveries à l'event pour summaryForEvent.
    eventId: v.optional(v.id('events')),
    // Langue du template Meta ('fr' par défaut, 'en' si le couple est en anglais).
    languageCode: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Routage canal : invités +1 (US/Canada) → SMS Twilio si configuré, sinon
    // WhatsApp (comportement historique). Gated sur isTwilioConfigured → inerte
    // tant que Twilio n'est pas live. bodyParams = [prénom, couple, date|lieu,
    // url] (cf. reminders.dispatchDailyGuestReminders). La copie SMS est en
    // anglais (cible +1).
    if (resolveChannel(args.to) === 'sms' && isTwilioConfigured()) {
      const first = args.bodyParams[0] ?? '';
      const couple = args.bodyParams[1] ?? '';
      const detail = args.bodyParams[2] ?? '';
      const appBaseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://wedillybird.com';
      const rsvpUrl = `${appBaseUrl}/en/i/${args.urlButtonParam}`;
      // StatusCallback : Twilio POST le statut de livraison réel à cette URL
      // (cf. smsDeliveries + /api/webhooks/twilio). Sans ça, un rappel filtré en
      // silence par un carrier A2P US resterait « envoyé » (mode d'échec F4).
      const smsStatusCallbackUrl = `${appBaseUrl}/api/webhooks/twilio`;
      const body =
        args.tier === 'd1'
          ? `${first}, ${couple}'s big day is tomorrow at ${detail}! Details & RSVP: ${rsvpUrl} Reply STOP to opt out.`
          : `${first}, a reminder that ${couple} are getting married on ${detail}. Please RSVP: ${rsvpUrl} Reply STOP to opt out.`;
      const smsResult = await sendTwilioSms({
        to: args.to,
        body,
        statusCallback: smsStatusCallbackUrl,
      });
      if (!smsResult.ok) {
        console.error(`[reminder:sms] failed for ${args.to} (${args.tier}): ${smsResult.error}`);
        return { ok: false as const, error: smsResult.error ?? 'UNKNOWN' };
      }
      if (smsResult.mock) {
        console.info(`[twilio:mock] REMINDER ${args.tier} -> ${args.to} | ${body}`);
      }
      await ctx.runMutation(internal.guests.markReminderSent, {
        guestId: args.guestId,
        tier: args.tier,
      });
      // Journalise l'envoi réel : le webhook StatusCallback fera passer la ligne
      // en delivered/undelivered/failed. Le HTTP 200 de Twilio ne prouve que la
      // mise en file (F4). Jamais en mode mock.
      if (smsResult.messageId && !smsResult.mock) {
        await ctx.runMutation(internal.smsDeliveries.record, {
          twilioSid: smsResult.messageId,
          kind: 'reminder' as const,
          guestId: args.guestId,
          eventId: args.eventId,
          to: args.to,
          status: 'sent' as const,
        });
      }
      return { ok: true as const, mock: smsResult.mock ?? false };
    }

    const result = await sendWhatsAppCloudTemplate({
      to: args.to,
      templateName: args.templateName,
      languageCode: args.languageCode,
      components: [
        {
          type: 'body',
          parameters: args.bodyParams.map((text) => ({ type: 'text' as const, text })),
        },
        {
          type: 'button',
          sub_type: 'url',
          index: '0',
          parameters: [{ type: 'text', text: args.urlButtonParam }],
        },
      ],
    });

    if (!result.ok) {
      console.error(`[reminder:whatsapp] failed for ${args.to} (${args.tier}): ${result.error}`);
      return { ok: false as const, error: result.error ?? 'UNKNOWN' };
    }

    if (result.mock) {
      console.info(
        `[whatsapp:mock] REMINDER ${args.tier} (${args.templateName}) -> ${args.to} | body=[${args.bodyParams.join(', ')}] urlBtn="${args.urlButtonParam}"`,
      );
    }
    await ctx.runMutation(internal.guests.markReminderSent, {
      guestId: args.guestId,
      tier: args.tier,
    });
    return { ok: true as const, mock: result.mock ?? false };
  },
});
