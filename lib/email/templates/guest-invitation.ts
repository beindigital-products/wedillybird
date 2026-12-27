import type { Locale } from '../../../i18n/routing';
import { getServerTranslator } from '../../i18n/server-translator';
import type { EmailRendered } from '../types';
import { button, htmlLayout, paragraph } from './_layout';

type GuestInvitationInput = {
  guestName: string;
  coupleNames: string;
  eventDate: string;
  personalMessage?: string;
  invitationUrl: string;
  locale?: Locale | string;
};

/** Invitation envoyée par email aux invités sans numéro de téléphone (ou si WhatsApp échoue). */
export function renderGuestInvitation(input: GuestInvitationInput): EmailRendered {
  const { guestName, coupleNames, eventDate, personalMessage, invitationUrl, locale } = input;
  const t = getServerTranslator(locale);

  const subject = t('Emails.guestInvitation.subject', { coupleNames });
  const bodyLine = t('Emails.guestInvitation.body', { coupleNames, eventDate });

  const html = htmlLayout({
    preheader: t('Emails.guestInvitation.preheader', { coupleNames }),
    body:
      paragraph(t('Emails.common.greeting', { name: guestName })) +
      paragraph(bodyLine) +
      (personalMessage ? paragraph(personalMessage) : '') +
      paragraph(t('Emails.guestInvitation.callToAction')) +
      button(t('Emails.guestInvitation.ctaLabel'), invitationUrl),
    footer: t('Emails.guestInvitation.footer'),
    locale,
  });

  const text = [
    t('Emails.common.greeting', { name: guestName }),
    '',
    bodyLine,
    ...(personalMessage ? ['', personalMessage] : []),
    '',
    t('Emails.guestInvitation.textOpenHere'),
    invitationUrl,
    '',
    t('Emails.common.signature'),
  ].join('\n');

  return { subject, html, text };
}
