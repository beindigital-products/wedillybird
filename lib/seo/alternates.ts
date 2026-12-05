import type { Metadata } from 'next';
import { routing } from '@/i18n/routing';
import { toOgLocale } from '@/lib/i18n/locale-tags';
import { OG_DEFAULT_IMAGES, TWITTER_DEFAULT_IMAGES } from '@/lib/seo/og';

/**
 * Helpers SEO partagés par toutes les pages traduites (SEO-001, SEO-002,
 * SEO-005).
 *
 * Règle : chaque page déclare SA canonical (URL de la langue courante) et la
 * liste complète des hreflang (7 langues + `x-default` vers le français).
 * Le layout ne pose plus aucun `alternates` : une page qui oublie ce helper
 * n'a ni canonical ni hreflang, plutôt qu'un hreflang faux pointant vers
 * l'accueil.
 *
 * Les chemins sont relatifs : `metadataBase` (posé dans le layout de locale)
 * les résout en URL absolues.
 */

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://wedillybird.com';

/** `/pros` → `/pros` (fr) ou `/en/pros`. L'accueil donne `/` ou `/en`. */
export function localizedPath(locale: string, path: string): string {
  const normalized = path === '/' ? '' : path;
  if (locale === routing.defaultLocale) return normalized || '/';
  return `/${locale}${normalized}`;
}

export function pageAlternates(
  locale: string,
  path: string,
): { canonical: string; languages: Record<string, string> } {
  const languages: Record<string, string> = Object.fromEntries(
    routing.locales.map((l) => [l, localizedPath(l, path)]),
  );
  languages['x-default'] = localizedPath(routing.defaultLocale, path);
  return { canonical: localizedPath(locale, path), languages };
}

/**
 * Le layout applique `%s · Wedillybird`. Les titres i18n historiques portent
 * déjà « — Wedillybird » : on le retire pour ne pas afficher la marque deux
 * fois (SEO-005).
 */
export function stripBrandSuffix(title: string): string {
  return title.replace(/\s*[—–\-·|]\s*Wedillybird\s*$/u, '').trim();
}

type PageMetadataInput = {
  locale: string;
  path: string;
  title: string;
  description: string;
  noindex?: boolean;
};

export function pageMetadata({
  locale,
  path,
  title,
  description,
  noindex,
}: PageMetadataInput): Metadata {
  const cleanTitle = stripBrandSuffix(title);
  const url = `${BASE_URL}${localizedPath(locale, path)}`;
  return {
    title: cleanTitle,
    description,
    alternates: pageAlternates(locale, path),
    ...(noindex ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      type: 'website',
      url,
      siteName: 'Wedillybird',
      title: cleanTitle,
      description,
      locale: toOgLocale(locale),
      images: [...OG_DEFAULT_IMAGES],
    },
    twitter: {
      card: 'summary_large_image',
      title: cleanTitle,
      description,
      images: [...TWITTER_DEFAULT_IMAGES],
    },
  };
}

/** Métadonnées d'une page technique : jamais indexée, sans hreflang. */
export function noindexMetadata(title: string, description?: string): Metadata {
  return {
    title: stripBrandSuffix(title),
    ...(description ? { description } : {}),
    robots: { index: false, follow: false },
  };
}

/**
 * Aperçu de lien (WhatsApp, iMessage) d'une invitation : titre avec les
 * prénoms du couple, image Open Graph, et toujours `noindex` (l'URL est un
 * jeton personnel). Le titre et la description arrivent déjà traduits depuis
 * la page `/i/[token]`.
 */
export function invitationPreviewMetadata({
  locale,
  title,
  description,
}: {
  locale: string;
  partnerA: string;
  partnerB: string;
  title: string;
  description: string;
}): Metadata {
  return {
    title,
    description,
    robots: { index: false, follow: false, nocache: true },
    openGraph: {
      type: 'website',
      siteName: 'Wedillybird',
      title,
      description,
      locale: toOgLocale(locale),
      images: [...OG_DEFAULT_IMAGES],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [...TWITTER_DEFAULT_IMAGES],
    },
  };
}
