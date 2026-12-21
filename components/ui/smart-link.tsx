'use client';

import type { ComponentProps } from 'react';
import { Link } from '@/i18n/navigation';
import { DemoBookingLink } from '@/components/marketing/demo-booking-link';
import { demoEmbedSrc, isExternalHref } from '@/lib/marketing/demo-booking';

type Props = Omit<ComponentProps<'a'>, 'href'> & { href: string };

/**
 * Lien interne localisé (`Link` next-intl) ou lien externe ouvert dans un
 * nouvel onglet, selon l'adresse. Sert aux boutons dont la cible dépend de la
 * configuration, comme la réservation de démo. Une page de réservation qui
 * accepte l'intégration (Bookself) s'ouvre dans une fenêtre du site.
 */
export function SmartLink({ href, children, ...rest }: Props) {
  const embedSrc = demoEmbedSrc(href);
  if (embedSrc) {
    return (
      <DemoBookingLink href={href} embedSrc={embedSrc} {...rest}>
        {children}
      </DemoBookingLink>
    );
  }
  if (isExternalHref(href)) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" {...rest}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href as never} {...rest}>
      {children}
    </Link>
  );
}
