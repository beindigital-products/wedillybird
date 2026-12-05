/**
 * Chemin interne servi pour une requête arrivée sur le sous-domaine d'une
 * agence (ou `?orgPreview=<slug>` en local).
 *
 * Le rewrite du proxy contourne le middleware next-intl : le segment
 * `[locale]` de `app/[locale]/(public-org)/orgs/[slug]/...` doit donc être
 * explicite dans l'URL réécrite.
 *  - locale explicite dans le chemin (`/en/event/x`) : conservée ;
 *  - sinon (cas général, `fr` est servi sans préfixe) : langue par défaut.
 * Sans cela `/orgs/<slug>/...` ne correspond à aucune route : 404 (FON-007).
 */
export function orgRewritePathname(
  pathname: string,
  slug: string,
  locales: readonly string[],
  defaultLocale: string,
): string {
  const match = pathname.match(/^\/([a-z]{2})(\/|$)/);
  const candidate = match?.[1];
  const explicit = candidate !== undefined && locales.includes(candidate);
  const locale = explicit ? candidate : defaultLocale;
  const rest = explicit ? pathname.slice(`/${locale}`.length) || '/' : pathname;
  return `/${locale}/orgs/${slug}${rest === '/' ? '' : rest}`;
}
