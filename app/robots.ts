import type { MetadataRoute } from 'next';

/**
 * robots.txt — Next.js 16 file-based.
 *
 * Ne bloque QUE ce qui n'a aucun contenu public (API, back-office, jetons
 * d'organisation). Les pages qui portent `noindex` (invitation `/i/<jeton>`,
 * connexion, inscription, vérification, retours de paiement) ne sont PAS
 * interdites ici : un robot interdit ne lit jamais la balise `noindex`, et
 * l'URL pouvait alors être indexée « sans contenu » (SEO-009). Leur
 * désindexation passe par l'en-tête `X-Robots-Tag` posé dans `next.config.ts`.
 * Le sitemap canonique est `https://wedillybird.com/sitemap.xml`.
 */
export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://wedillybird.com';

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/dashboard', '/pro/', '/onboarding', '/orgs/', '/api/', '/dev-login'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
