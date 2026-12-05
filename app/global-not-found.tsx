import './globals.css';
import { Bodoni_Moda, Geist } from 'next/font/google';
import type { Metadata } from 'next';

/**
 * 404 globale : URL qui ne correspond à aucune route (le layout racine étant
 * `app/[locale]/layout.tsx`, aucun layout ne peut l'encadrer). Français par
 * défaut, thème clair de la marque, avec un chemin de retour (VIS-007).
 * Les 404 internes à une langue passent par `app/[locale]/not-found.tsx`.
 */
const geist = Geist({ variable: '--font-sans', subsets: ['latin'], display: 'swap' });
const bodoni = Bodoni_Moda({
  variable: '--font-display',
  weight: ['400', '500', '600'],
  style: ['italic'],
  subsets: ['latin'],
  display: 'swap',
});

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://wedillybird.com';

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: 'Page introuvable · Wedillybird',
  robots: { index: false, follow: false },
};

export default function GlobalNotFound() {
  return (
    <html lang="fr" className={`${geist.variable} ${bodoni.variable} h-full antialiased`}>
      <body className="bg-background text-foreground flex min-h-full flex-col font-sans">
        <main
          id="main-content"
          className="container-page flex flex-1 flex-col items-center justify-center gap-6 py-24 text-center"
        >
          <span className="font-mono text-[11px] tracking-[0.32em] text-[color:var(--color-gold-700)] uppercase">
            Erreur 404
          </span>
          <h1
            className="font-display max-w-xl text-balance italic"
            style={{
              fontSize: 'clamp(2.25rem, 6vw, 4rem)',
              lineHeight: 1,
              letterSpacing: '-0.025em',
              color: 'var(--color-ink-900)',
            }}
          >
            Cette page s&apos;est envolée
          </h1>
          <p className="max-w-md text-base leading-relaxed text-[color:var(--color-ink-700)]">
            Cette adresse n&apos;existe pas ou a été déplacée. Revenez à l&apos;accueil, ou
            découvrez une invitation en démo.
          </p>
          <div className="mt-2 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
            {/* Liens natifs : pas de contexte next-intl ici, langue par défaut `fr`. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              className="focus-ring inline-flex h-12 items-center justify-center rounded-full bg-[color:var(--color-primary)] px-8 text-sm font-semibold text-[color:var(--color-primary-foreground)]"
            >
              Retour à l&apos;accueil
            </a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/demo"
              className="focus-ring inline-flex h-12 items-center justify-center rounded-full border border-[color:var(--color-border-strong)] px-8 text-sm font-semibold text-[color:var(--color-ink-900)]"
            >
              Voir la démo
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
