'use client';

import type { ReactNode } from 'react';
import { usePathname } from '@/i18n/navigation';
import { isInvitationPath } from '@/lib/layout/invitation-path';

/**
 * Choisit entre le pied de page marketing complet et la version minimale selon
 * la route. Les deux sont rendus côté serveur par l'appelant : seul ce petit
 * composant client lit le chemin.
 */
export function FooterSwitch({ rich, minimal }: { rich: ReactNode; minimal: ReactNode }) {
  const pathname = usePathname();
  return <>{isInvitationPath(pathname) ? minimal : rich}</>;
}
