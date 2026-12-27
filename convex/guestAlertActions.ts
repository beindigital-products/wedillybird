import { v } from 'convex/values';
import { requireUserId } from './lib/identity';
import { action } from './_generated/server';
import { internal } from './_generated/api';
import { getAlertTemplateName } from '../lib/whatsapp/templates';
import { sendWhatsAppCloudTemplate } from './lib/whatsappCloud';
import { resolveChannel } from './lib/channelRouting';
import { isTwilioConfigured, sendTwilioSms } from './lib/twilioSms';

interface AlertResult {
  whatsapp: number;
  sms: number;
  email: number;
  skipped: number;
  failed: number;
  /** true = a utilisé le quota d'alertes WhatsApp/SMS de la formule. */
  paid: boolean;
}

/**
 * Alerte les invités présents (plan de table publié ou annonce) sur le canal de
 * leur invitation. Déclenchée à la main par le couple ou le planner. Règles,
 * quota et intervalle de 24 h : `convex/lib/guestAlertPolicy.ts`. Sans quota
 * (Essentiel, ou quota épuisé), l'alerte part par email seulement.
 */
export const send = action({
  args: { eventId: v.id('events'), kind: v.union(v.literal('seating'), v.literal('announcement')) },
  handler: async (ctx, { eventId, kind }): Promise<AlertResult> => {
    const requesterId = await requireUserId(ctx);
    const prep = await ctx.runQuery(internal.guestAlerts._prepare, { eventId, requesterId, kind });

    const lang = prep.ownerLocale === 'en' ? 'en' : 'fr';
    const appBaseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://wedillybird.com';
    const templateName = getAlertTemplateName(kind);
    const counts = { whatsapp: 0, sms: 0, email: 0, skipped: 0, failed: 0 };

    const sendEmail = async (g: (typeof prep.guests)[number]): Promise<boolean> => {
      if (!g.email) return false;
      const res = await ctx.runAction(internal.emailActions.sendGuestAlert, {
        to: g.email,
        kind,
        guestName: g.fullName,
        coupleNames: prep.coupleNames,
        announcementText: prep.announcementText,
        invitationUrl: `${appBaseUrl}/${lang}/i/${g.qrCodeToken}`,
        locale: lang,
      });
      return res.ok;
    };

    for (const guest of prep.guests) {
      const first = guest.fullName.split(' ')[0] ?? guest.fullName;
      const usePhone = prep.paid && guest.phone && guest.invitationChannel !== 'email';

      if (usePhone && guest.phone) {
        if (resolveChannel(guest.phone) === 'sms' && isTwilioConfigured()) {
          const sms = await sendTwilioSms({
            to: guest.phone,
            body:
              kind === 'seating'
                ? `${first}, the seating plan for ${prep.coupleNames}'s wedding is available: ${appBaseUrl}/en/i/${guest.qrCodeToken} Reply STOP to opt out.`
                : `${first}, ${prep.coupleNames} have an update about the wedding: ${appBaseUrl}/en/i/${guest.qrCodeToken} Reply STOP to opt out.`,
            statusCallback: `${appBaseUrl}/api/webhooks/twilio`,
          });
          if (sms.ok) {
            counts.sms++;
            continue;
          }
        } else {
          const wa = await sendWhatsAppCloudTemplate({
            to: guest.phone,
            templateName,
            languageCode: lang,
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: first },
                  { type: 'text', text: prep.coupleNames },
                ],
              },
              {
                type: 'button',
                sub_type: 'url',
                index: '0',
                parameters: [{ type: 'text', text: guest.qrCodeToken }],
              },
            ],
          });
          if (wa.ok) {
            counts.whatsapp++;
            continue;
          }
        }
        // Échec WhatsApp/SMS : repli sur l'email s'il existe.
      }

      if (await sendEmail(guest)) counts.email++;
      else if (!guest.email && !usePhone) counts.skipped++;
      else counts.failed++;
    }

    const delivered = counts.whatsapp + counts.sms + counts.email;
    // Rien n'est parti : on ne consomme ni le quota ni l'intervalle, le couple peut réessayer.
    if (delivered > 0) {
      await ctx.runMutation(internal.guestAlerts._record, {
        eventId,
        kind,
        sentBy: requesterId,
        // Le quota n'est consommé que si au moins un message payant est parti.
        paid: prep.paid && counts.whatsapp + counts.sms > 0,
        counts,
      });
    }
    return { ...counts, paid: prep.paid && counts.whatsapp + counts.sms > 0 };
  },
});
