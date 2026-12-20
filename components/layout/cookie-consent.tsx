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
 * Forme : carte flottante « papeterie » (ivoire, filet champagne, titre
 * Fraunces) centrée en bas, largeur max 72 rem. Sur mobile : résumé court +
 * deux boutons (VIS-004). Le texte complet reste affiché dès `sm`, et la
 * politique de cookies reste à un clic.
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
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[45] px-3 pb-3 sm:px-6 sm:pb-4">
      <div
        role="region"
        aria-label={t('title')}
        data-theme={isBackOfficePath(pathname) ? 'dark' : undefined}
        className="pointer-events-auto relative mx-auto flex max-w-6xl flex-col gap-3 overflow-hidden rounded-2xl border border-[color:var(--color-champagne-300)] bg-[color:var(--color-ivory-50)] px-4 py-3.5 shadow-[0_18px_50px_-18px_rgba(60,30,30,0.35)] sm:flex-row sm:items-center sm:gap-6 sm:rounded-3xl sm:px-6 sm:py-3.5"
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[color:var(--color-champagne-500)] to-transparent"
        />
        <div className="min-w-0 flex-1">
          <p className="font-display text-[15px] leading-tight font-medium text-[color:var(--color-ink-900)] sm:text-base">
            <span
              aria-hidden
              className="mr-2 inline-block size-1.5 -translate-y-0.5 rounded-full bg-[color:var(--color-champagne-500)]"
            />
            {t('title')}
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-[color:var(--color-ink-500)] sm:hidden">
            {t('short')}{' '}
            <Link
              href="/legal/cookies"
              className="font-medium text-[color:var(--color-blush-700)] underline underline-offset-2"
            >
              {t('policyLink')}
            </Link>
          </p>
          <p className="mt-1 hidden text-[12.5px] leading-snug text-[color:var(--color-ink-500)] sm:block">
            {t('bodyBefore')}
            <Link
              href="/legal/cookies"
              className="font-medium text-[color:var(--color-blush-700)] underline underline-offset-2 transition-colors hover:text-[color:var(--color-blush-800)]"
            >
              {t('policyLink')}
            </Link>
            {t('bodyAfter')}
          </p>
        </div>
        <div className="flex shrink-0 flex-row items-center gap-2 sm:items-center">
          <Button
            onClick={handleAccept}
            variant="primary"
            size="sm"
            className="h-10 flex-1 rounded-full px-5 text-[13px] sm:flex-none sm:text-sm sm:whitespace-nowrap"
          >
            {t('accept')}
          </Button>
          <Button
            onClick={handleDecline}
            variant="outline"
            size="sm"
            className="h-10 flex-1 rounded-full px-5 text-[13px] sm:flex-none sm:text-sm sm:whitespace-nowrap"
          >
            {t('decline')}
          </Button>
        </div>
      </div>
    </div>
  );
}
