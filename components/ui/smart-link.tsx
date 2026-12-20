'use client';

import type { ComponentProps } from 'react';
import { Link } from '@/i18n/navigation';
import { isExternalHref } from '@/lib/marketing/demo-booking';

type Props = Omit<ComponentProps<'a'>, 'href'> & { href: string };

/**
 * Lien interne localisé (`Link` next-intl) ou lien externe ouvert dans un
 * nouvel onglet, selon l'adresse. Sert aux boutons dont la cible dépend de la
 * configuration, comme la réservation de démo.
 */
export function SmartLink({ href, children, ...rest }: Props) {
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
