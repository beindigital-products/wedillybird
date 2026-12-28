import type { Locale } from '../../../i18n/routing';
import { getServerTranslator } from '../../i18n/server-translator';
import type { EmailRendered } from '../types';
import { button, htmlLayout, paragraph } from './_layout';

type GuestAlertInput = {
  kind: 'seating' | 'announcement';
  guestName: string;
  coupleNames: string;
  /** Texte de l'annonce (affiché dans l'email, jamais dans WhatsApp). */
  announcementText?: string;
  invitationUrl: string;
  locale?: Locale | string;
};

/** Alerte aux invités par email : plan de table publié ou annonce mise à jour. */
export function renderGuestAlert(input: GuestAlertInput): EmailRendered {
  const { kind, guestName, coupleNames, announcementText, invitationUrl, locale } = input;
  const t = getServerTranslator(locale);
  const k = kind === 'seating' ? 'seating' : 'announcement';

  const subject = t(`Emails.guestAlert.${k}.subject`, { coupleNames });
  const bodyLine = t(`Emails.guestAlert.${k}.body`, { coupleNames });
  const cta = t(`Emails.guestAlert.${k}.cta`);

  const html = htmlLayout({
    preheader: t(`Emails.guestAlert.${k}.preheader`, { coupleNames }),
    body:
      paragraph(t('Emails.common.greeting', { name: guestName })) +
      paragraph(bodyLine) +
      (kind === 'announcement' && announcementText ? paragraph(announcementText) : '') +
      button(cta, invitationUrl),
    footer: t('Emails.guestAlert.footer'),
    locale,
  });

  const text = [
    t('Emails.common.greeting', { name: guestName }),
    '',
    bodyLine,
    ...(kind === 'announcement' && announcementText ? ['', announcementText] : []),
    '',
    t('Emails.guestAlert.textOpenHere'),
    invitationUrl,
    '',
    t('Emails.common.signature'),
  ].join('\n');

  return { subject, html, text };
}
