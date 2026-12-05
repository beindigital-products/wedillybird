import { getTranslations } from 'next-intl/server';
import { LOCALE_FLAGS, routing, type Locale } from '@/i18n/routing';
import {
  LocaleSuggestionBannerClient,
  type SuggestionLabels,
} from './locale-suggestion-banner-client';

/** Cookie défini quand l'utilisateur ferme la bannière ou accepte la suggestion. */
export const LOCALE_SUGGESTION_DISMISS_COOKIE = 'wbb_locale_suggestion_dismissed';

/**
 * Bannière soft de suggestion de langue, montrée au premier visit si la
 * locale courante diffère de la locale préférée par l'utilisateur
 * (`navigator.languages`). Pas de redirection forcée — l'utilisateur choisit.
 *
 * Ce composant ne lit NI `cookies()` NI `headers()` : le faire dans le layout
 * de locale rendait TOUTES les pages dynamiques (`Cache-Control: no-store`,
 * aucun cache CDN, PERF-005). La langue préférée et le cookie de refus sont
 * donc lus côté client, après l'hydratation. Le serveur ne fait que préparer
 * les textes dans les 7 langues (quelques lignes) : le texte est affiché dans
 * la locale **suggérée**, pas dans la locale courante.
 *
 * Cachée si :
 *   - l'utilisateur a déjà fermé la bannière (cookie `wbb_locale_suggestion_dismissed`)
 *   - la locale courante = locale préférée
 *   - aucun match supporté dans `navigator.languages`
 */
export async function LocaleSuggestionBanner({ currentLocale }: { currentLocale: Locale }) {
  const entries = await Promise.all(
    routing.locales
      .filter((locale) => locale !== currentLocale)
      .map(async (locale) => {
        const t = await getTranslations({ locale, namespace: 'LocaleBanner' });
        const labels: SuggestionLabels = {
          suggestion: t('suggestion'),
          accept: t('accept'),
          dismiss: t('dismiss'),
          flag: LOCALE_FLAGS[locale],
        };
        return [locale, labels] as const;
      }),
  );

  return (
    <LocaleSuggestionBannerClient
      currentLocale={currentLocale}
      dismissCookieName={LOCALE_SUGGESTION_DISMISS_COOKIE}
      labels={Object.fromEntries(entries)}
    />
  );
}
