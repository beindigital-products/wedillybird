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
 *
 * Robots des moteurs de réponse IA : nommés un par un, et autorisés, pour que
 * ChatGPT, Claude, Perplexity, Gemini ou Copilot puissent lire et citer les
 * pages publiques. Un robot qui trouve un groupe à son nom ignore le groupe
 * `*` : chaque groupe reprend donc la même liste d'interdictions.
 */
export const DISALLOWED_PATHS = [
  '/dashboard',
  '/pro/',
  '/onboarding',
  '/orgs/',
  '/api/',
  '/dev-login',
] as const;

export const AI_CRAWLERS = [
  // OpenAI : recherche ChatGPT, navigation à la demande, entraînement.
  'OAI-SearchBot',
  'ChatGPT-User',
  'GPTBot',
  // Anthropic.
  'Claude-SearchBot',
  'Claude-User',
  'ClaudeBot',
  // Perplexity.
  'PerplexityBot',
  'Perplexity-User',
  // Google Gemini / AI Overviews (jeton de contrôle, pas un robot distinct).
  'Google-Extended',
  // Apple Intelligence.
  'Applebot-Extended',
  // Microsoft Copilot passe par Bingbot (groupe `*`). Autres assistants.
  'Meta-ExternalAgent',
  'MistralAI-User',
  'DuckAssistBot',
] as const;

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://wedillybird.com';
  const disallow = [...DISALLOWED_PATHS];

  return {
    rules: [
      { userAgent: '*', allow: '/', disallow },
      { userAgent: [...AI_CRAWLERS], allow: '/', disallow },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
