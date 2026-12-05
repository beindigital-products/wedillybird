'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { usePathname } from '@/i18n/navigation';

const TARGET_ID = 'main-content';

/**
 * Lien d'évitement. Il pointe vers `#main-content`, que chaque page doit porter
 * sur son `<main>`. Une trentaine de routes (invitation, démo, connexion,
 * paiement…) n'avaient pas cette cible : le premier Tab menait nulle part
 * (INT-019 / A11Y-010).
 *
 * Filet de sécurité central : après chaque navigation, si aucun élément
 * `#main-content` n'existe, le premier `<main>` (ou `[role="main"]`) le reçoit,
 * avec `tabindex="-1"` pour pouvoir prendre le focus.
 */
export function SkipLink() {
  const t = useTranslations('Common');
  const pathname = usePathname();

  useEffect(() => {
    if (document.getElementById(TARGET_ID)) return;
    const main = document.querySelector<HTMLElement>('main, [role="main"]');
    if (!main) return;
    main.id = TARGET_ID;
    if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
  }, [pathname]);

  return (
    <a
      href={`#${TARGET_ID}`}
      className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[200] focus:rounded-md focus:bg-[color:var(--color-accent)] focus:px-4 focus:py-2 focus:text-white"
    >
      {t('skipToContent')}
    </a>
  );
}
