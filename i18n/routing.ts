import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['fr', 'en'],
  defaultLocale: 'fr',
  localePrefix: 'as-needed',
  // Langue auto : le proxy next-intl lit d'abord le cookie `NEXT_LOCALE` (choix
  // manuel via le sélecteur, prioritaire à vie), sinon `Accept-Language` du
  // navigateur (en → /en, fr ou langue non gérée → français, défaut).
  // Une URL déjà préfixée (`/en/...`) n'est jamais redirigée.
  localeDetection: true,
});

export type Locale = (typeof routing.locales)[number];

export const LOCALE_NATIVE_NAMES: Record<Locale, string> = {
  fr: 'Français',
  en: 'English',
};

/**
 * Drapeaux du sélecteur de langue — source unique (sélecteur desktop, menu
 * mobile, bannière de suggestion). L'anglais porte le drapeau **américain** :
 * le lancement EN cible US/Canada et la locale `en` affiche les prix en USD
 * (cf. `LOCALE_DEFAULT_CURRENCY` dans `lib/payments/currency.ts`) — décision
 * 2026-07-06.
 */
export const LOCALE_FLAGS: Record<Locale, string> = {
  fr: '🇫🇷',
  en: '🇺🇸',
};
