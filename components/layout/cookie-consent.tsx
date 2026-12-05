'use client';

import { useTranslations } from 'next-intl';
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Link, usePathname } from '@/i18n/navigation';
import { isBackOfficePath } from '@/lib/layout/invitation-path';
import { CONSENT_STORAGE_KEY, setAnalyticsConsent } from '@/lib/analytics/posthog-client';

/**
 * CookieConsent — bandeau de consentement RGPD.
 *
 * Conforme aux lignes directrices CNIL :
 * - les finalités sont nommées (mesure d'audience PostHog, pixel publicitaire
 *   Meta) — pas de « aucun traceur » alors que l'acceptation en charge deux ;
 * - « Continuer sans accepter » est au même niveau visuel qu'« Accepter » ;
 * - lien vers la politique de cookies ; le choix est réversible.
 *
 * Forme : une barre compacte collée en bas de l'écran, sur toute la largeur.
 * Sur mobile : un résumé d'une ligne + deux boutons (≈ 110 px au lieu de
 * 380 px, VIS-004). Le texte complet reste affiché dès `sm`, et la politique de
 * cookies reste à un clic.
 *
 * Elle passe SOUS la cinématique de l'invitation (z-45 < z-50) : l'enveloppe
 * n'est plus masquée à l'ouverture, la barre apparaît dès que la cinématique
 * est terminée ou passée. Couleurs en tokens sémantiques : elle suit le thème
 * sombre du back-office pro.
 * L'ancienne carte flottante (420 px, bas-gauche) recouvrait le sous-titre du
 * hero et, sur mobile, la moitié de l'écran (audit sept. 2026). La barre reste
 * sous le contenu utile : le CTA du hero est visible au-dessus.
 *
 * Pilote PostHog + pixel Meta : tant que l'utilisateur n'a pas accepté, rien
 * n'est capturé ni déposé. Le choix est propagé immédiatement via
 * `setAnalyticsConsent` — pas de reload.
 */
export function CookieConsent() {
  const t = useTranslations('CookieConsent');
  const [show, setShow] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    // Pas de délai artificiel : un `setTimeout` de 1,5 s faisait apparaître la
    // barre APRÈS le premier rendu, et Chrome la retenait alors comme nouvel
    // élément LCP (+3 s sur mobile, PERF-002). La barre est compacte et
    // s'affiche dès l'hydratation, plus petite que le contenu principal.
    let consent: string | null = null;
    try {
      consent = localStorage.getItem(CONSENT_STORAGE_KEY);
    } catch {
      /* stockage indisponible (navigation privée stricte) : on affiche */
    }
    // Lecture du stockage navigateur : possible seulement après l'hydratation.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!consent) setShow(true);
  }, []);

  const persist = (value: 'accepted' | 'declined') => {
    try {
      localStorage.setItem(CONSENT_STORAGE_KEY, value);
    } catch {
      /* no-op : le choix vaut pour la session courante */
    }
  };

  const handleAccept = () => {
    persist('accepted');
    setAnalyticsConsent(true);
    setShow(false);
  };

  const handleDecline = () => {
    persist('declined');
    setAnalyticsConsent(false);
    setShow(false);
  };

  if (!show) return null;

  return (
    <div
      role="region"
      aria-label={t('title')}
      data-theme={isBackOfficePath(pathname) ? 'dark' : undefined}
      className="fixed inset-x-0 bottom-0 z-[45] border-t border-[color:var(--color-border)] bg-[color:var(--color-surface)] shadow-[0_-8px_30px_-12px_rgba(0,0,0,0.18)]"
    >
      <div className="container-page flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:gap-6 sm:py-3.5">
        <p className="text-[12px] leading-snug text-[color:var(--color-ink-700)] sm:hidden">
          <span className="font-semibold text-[color:var(--color-ink-900)]">{t('title')}</span>
          <span aria-hidden> — </span>
          {t('short')}{' '}
          <Link
            href="/legal/cookies"
            className="font-medium text-[color:var(--color-ink-900)] underline underline-offset-2"
          >
            {t('policyLink')}
          </Link>
        </p>
        <p className="hidden flex-1 text-[13px] leading-snug text-[color:var(--color-ink-700)] sm:block">
          <span className="font-semibold text-[color:var(--color-ink-900)]">{t('title')}</span>
          <span aria-hidden> — </span>
          {t('bodyBefore')}
          <Link
            href="/legal/cookies"
            className="font-medium text-[color:var(--color-ink-900)] underline underline-offset-2 transition-colors hover:text-[color:var(--color-blush-700)]"
          >
            {t('policyLink')}
          </Link>
          {t('bodyAfter')}
        </p>
        <div className="flex shrink-0 flex-row items-center gap-2">
          <Button
            onClick={handleDecline}
            variant="outline"
            size="sm"
            className="h-9 flex-1 px-3 text-[12px] sm:h-auto sm:flex-none sm:px-4 sm:text-sm"
          >
            {t('decline')}
          </Button>
          <Button
            onClick={handleAccept}
            variant="primary"
            size="sm"
            className="h-9 flex-1 px-3 text-[12px] sm:h-auto sm:flex-none sm:px-4 sm:text-sm"
          >
            {t('accept')}
          </Button>
        </div>
      </div>
    </div>
  );
}
