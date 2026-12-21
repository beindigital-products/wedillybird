import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { DEMO_HREF, demoFrameOrigin } from './lib/marketing/demo-booking';

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

/**
 * Headers HTTP de sécurité (fix F-03 — audit avril 2026).
 *
 * - **HSTS** : 2 ans avec subdomains et preload (compatible avec le
 *   wildcard `*.wedillybird.com`).
 * - **X-Frame-Options: DENY** : bloque le clickjacking. On ne s'iframe
 *   nulle part — le checkout Stripe vit dans `frame-src` côté CSP, pas
 *   l'inverse.
 * - **X-Content-Type-Options: nosniff** : désactive le MIME sniffing.
 * - **Referrer-Policy** : `strict-origin-when-cross-origin` pour éviter
 *   de leak les chemins privés (`/events/{id}/...`) vers des domaines
 *   externes.
 * - **Permissions-Policy** : caméra autorisée pour la PWA mariée
 *   (capture photo galerie), micro et geolocation refusés.
 * - **CSP** : démarre en mode permissif pour ne rien casser, à
 *   resserrer une fois la base stabilisée. Sources autorisées :
 *     - `self` partout
 *     - Stripe (`js.stripe.com` + `api.stripe.com` + iframe checkout)
 *     - Convex (`*.convex.cloud` + `*.convex.site` pour le websocket), plus
 *       l'origine réellement configurée (cf. `convexConnectSources`)
 *     - CloudFront (`*.cloudfront.net`) + domaine media custom
 *     - Unsplash pour le hero landing
 *     - `data:` et `blob:` pour les previews photo (img-src)
 *     - S3 `*.s3.eu-west-3.amazonaws.com` dans `connect-src` pour les PUT
 *       presignés de la galerie (compress côté browser puis PUT direct)
 *     - `worker-src 'self' blob:` pour le Web Worker de
 *       `browser-image-compression` (créé en `blob:`)
 */
// Turbopack/React dev mode reconstruit les callstacks via une primitive JS
// que la CSP doit autoriser. En prod, React n'utilise jamais cette primitive,
// donc on ne l'ajoute qu'en dev. Sources :
// https://nextjs.org/docs/app/building-your-application/configuring/content-security-policy
const isDev = process.env.NODE_ENV !== 'production';
const devScriptDirectives = isDev ? " 'unsafe-eval'" : '';

/**
 * Origine Convex réellement configurée, ajoutée à `connect-src` (HTTP **et**
 * WebSocket).
 *
 * Les jokers `*.convex.cloud` ne couvrent que le cloud Convex. La pile E2E, qui
 * sert les vraies fonctions depuis `http://127.0.0.1:3210`, tombait donc hors
 * CSP : le `new WebSocket(...)` du client Convex y était refusé, et WebKit — où
 * ce refus lève une exception au lieu d'un simple avertissement — perdait le
 * process de rendu en pleine hydratation. Écran « This page couldn't load », sur
 * un HTML serveur pourtant complet et correct.
 *
 * Autoriser le backend que l'application interroge de toute façon n'élargit
 * rien : en prod la variable vaut le déploiement `*.convex.cloud`, déjà couvert.
 * Lue à la compilation, comme le reste des headers.
 */
function convexConnectSources(): string[] {
  const configured = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!configured) return [];
  try {
    const { origin, protocol, host } = new URL(configured);
    return [origin, `${protocol === 'https:' ? 'wss' : 'ws'}://${host}`];
  } catch {
    // URL invalide (sentinelle des tests, variable mal renseignée) : on
    // n'ajoute rien plutôt que d'émettre une directive cassée.
    return [];
  }
}

/**
 * Pages qui ne doivent jamais être indexées. L'en-tête `X-Robots-Tag` remplace
 * le blocage par robots.txt : un robot interdit ne lit pas `noindex` et peut
 * indexer l'URL « sans contenu » (SEO-008 / SEO-009). Couvre aussi la version
 * préfixée par la langue (`/en/sign-in`).
 */
const LOCALE_PREFIX = '/:locale(fr|en|es|it|pt|de|ar)?';
const noindexSources = [
  `${LOCALE_PREFIX}/:page(sign-in|sign-up|verify|capture-mm)`,
  `${LOCALE_PREFIX}/pay/:path*`,
  `${LOCALE_PREFIX}/i/:path*`,
];

const securityHeaders = [
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(self), microphone=(), geolocation=()',
  },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "img-src 'self' https://*.cloudfront.net https://media.wedillybird.com https://images.unsplash.com https://plus.unsplash.com https://www.facebook.com data: blob:",
      `script-src 'self' 'unsafe-inline'${devScriptDirectives} https://js.stripe.com https://connect.facebook.net`,
      "worker-src 'self' blob:",
      // Durcissement (SEC-014) : pas de <base> détourné, pas de plugins, pas de
      // formulaire vers un tiers (sauf les pages hébergées Stripe, atteintes par
      // redirection après un envoi de formulaire), pas d'iframe de notre site.
      "base-uri 'self'",
      "object-src 'none'",
      "form-action 'self' https://checkout.stripe.com https://billing.stripe.com",
      "frame-ancestors 'none'",
      [
        "connect-src 'self' https://*.convex.cloud https://*.convex.site wss://*.convex.cloud https://api.stripe.com https://*.s3.eu-west-3.amazonaws.com https://www.facebook.com",
        ...convexConnectSources(),
      ].join(' '),
      // La réservation de démo (Bookself) s'ouvre dans une fenêtre du site.
      ['frame-src https://js.stripe.com https://checkout.stripe.com', demoFrameOrigin(DEMO_HREF)]
        .filter(Boolean)
        .join(' '),
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data:",
    ].join('; '),
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  typedRoutes: true,
  // Plusieurs `pnpm-workspace.yaml` (worktrees, dépôt parent) rendaient la
  // racine Turbopack ambiguë (PERF-009) : on la fixe au dossier du projet.
  turbopack: { root: process.cwd() },
  // Page 404 globale (URL qui ne correspond à aucune route) : le layout racine
  // est dynamique (`[locale]`), `app/global-not-found.tsx` est donc requis.
  experimental: { globalNotFound: true },
  // Reverse proxy PostHog : l'ingestion analytics passe par `/ingest` (même
  // origine) plutôt que par `*.posthog.com`, pour déjouer les bloqueurs de
  // pub/tracking. Reste compatible avec la CSP (`connect-src 'self'`) puisque
  // le navigateur ne contacte que notre domaine. Le SDK serveur (posthog-node),
  // lui, tape directement `eu.i.posthog.com` (pas de proxy nécessaire).
  // Ordre important : `static`/`array` (assets) AVANT le catch-all `:path*`.
  skipTrailingSlashRedirect: true,
  // Langues retirées (décembre 2026 : l'app ne sert plus que fr et en). Les
  // anciens liens partagés ou indexés `/es/...`, `/it/...` etc. tombent sur la
  // version française au lieu d'un 404.
  async redirects() {
    return [
      { source: '/:locale(es|it|pt|de|ar)', destination: '/', permanent: true },
      { source: '/:locale(es|it|pt|de|ar)/:path*', destination: '/:path*', permanent: true },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/ingest/static/:path*',
        destination: 'https://eu-assets.i.posthog.com/static/:path*',
      },
      {
        source: '/ingest/array/:path*',
        destination: 'https://eu-assets.i.posthog.com/array/:path*',
      },
      {
        source: '/ingest/:path*',
        destination: 'https://eu.i.posthog.com/:path*',
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
      ...noindexSources.map((source) => ({
        source,
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      })),
    ];
  },
  images: {
    // Next 16 : les valeurs de `quality` doivent être whitelistées (défaut [75]).
    // 55 pour le hero — fortement voilé par l'overlay ivoire, donc invisible.
    qualities: [55, 75],
    remotePatterns: [
      // Unsplash — visuels mariage curatés (libre de droit, license CC0).
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'plus.unsplash.com' },
    ],
  },
};

export default withNextIntl(nextConfig);
