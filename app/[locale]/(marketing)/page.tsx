import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { pageMetadata } from '@/lib/seo/alternates';
import { Link } from '@/i18n/navigation';
import { LenisProvider } from '@/components/landing/lenis-provider';
import { HeaderCta } from '@/components/landing/header-cta';
import { LandingHero } from '@/components/landing/hero';
import { LandingPricingPros } from '@/components/landing/pricing-pros';
import { ProsWhiteLabel } from '@/components/pros/pros-whitelabel';
import { LandingRibbon } from '@/components/landing/ribbon';
import { LandingGuestJourney } from '@/components/landing/guest-journey';
import { LandingCoupleSide } from '@/components/landing/couple-side';
import { LandingUniversesShowcase } from '@/components/landing/universes-showcase';
import { LandingProsBand } from '@/components/landing/pros-band';
import { LandingPricingCards } from '@/components/landing/pricing-cards';
import { MobileMenu } from '@/components/landing/mobile-menu';
import { LandingFaqAccordion } from '@/components/landing/faq-accordion';
import { LandingCtaFinal } from '@/components/landing/cta-final';
import { LandingFooterRich } from '@/components/landing/footer-rich';
import { SectionNav } from '@/components/landing/section-nav';
import { WedillybirdLogo } from '@/components/brand/wedillybird-logo';
import { LocaleSwitcher } from '@/components/layout/locale-switcher';
import type { Currency } from '@/lib/payments/plans';

// Mêmes clés que l'accordion client (faq-accordion.tsx). `africa3g` retiré du
// parcours couple US (hors-sujet marché de lancement) — clé i18n conservée pour
// la parité, non rendue.
const FAQ_KEYS = [
  'whyWhatsapp',
  'olderGuests',
  'guestLimit',
  'cancellation',
  'afterEvent',
  'branding',
  'data',
] as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Metadata.landing' });
  const base = pageMetadata({
    locale,
    path: '/',
    title: t('title'),
    description: t('description'),
  });
  // L'accueil porte déjà la marque dans son titre : pas de gabarit « · Wedillybird ».
  return { ...base, title: { absolute: t('title') } };
}

/**
 * Landing page V7 — refonte complète (déc. 2026).
 *
 * Direction « mise en scène de papeterie » : fond ivoire et grain papier,
 * Bodoni italique monumentale, folios « N° 0x » en or, et partout les vraies
 * plaques filmées des univers (PR #125) au lieu d'illustrations.
 *
 * La page porte la stratégie de lancement
 * (`.context/strategie-marketing-2026-12.md`, §4) : une catégorie — les invités
 * du mariage, de l'invitation à l'entrée de la salle — et deux portes, le
 * couple et le wedding planner indépendant payé au mariage.
 *
 * Structure narrative :
 * Cible première : les wedding planners (décision du 2026-12-10). Trame du
 * doc « Script marketing et tarification 2027 », §4.6 :
 *  01. Hero, onglet « J'organise des mariages » par défaut
 *  —   Ruban défilant (univers + ce que comprend le produit)
 *  02. Le problème : le tableur ligne à ligne, prix au mariage, packs
 *  03. Du message à l'entrée (téléphone collé, 4 écrans au fil du scroll)
 *  04. Les univers (5 tirages qui s'ouvrent → /demo)
 *  05. Votre marque (marque blanche en 3 niveaux)
 *  06. Tarifs pros (1 mariage, packs 5 et 12, Studio, HT)
 *  07. Côté couple (tableau de bord du couple)
 *  08. Tarifs couples (Essentiel, Signature, Prestige)
 *  09. FAQ (deux colonnes)
 *  Épilogue. CTA final + footer
 *
 * Smooth scroll Lenis sur toute la landing.
 *
 * SEO : JSON-LD FAQPage côté server (mêmes clés que l'accordion client).
 */
export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  // Rendu serveur neutre (EUR) pour que la page reste statique : la devise du
  // pays (cookie `wbb_ccy`) est lue côté client par `useEffectiveCurrency`.
  // Jamais dérivée de la langue (règle devise v2.4).
  const defaultCurrency: Currency = 'EUR';

  const tFaq = await getTranslations({ locale, namespace: 'Landing.faq.items' });
  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_KEYS.map((key) => ({
      '@type': 'Question',
      name: tFaq(`${key}.q`),
      acceptedAnswer: {
        '@type': 'Answer',
        text: tFaq(`${key}.a`),
      },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <LandingShell defaultCurrency={defaultCurrency} />
    </>
  );
}

function LandingShell({ defaultCurrency }: { defaultCurrency: Currency }) {
  const tCommon = useTranslations('Common');
  const tm = useTranslations('Marketing.landing');

  return (
    <LenisProvider>
      {/* Top nav — sticky, layout 3 colonnes : logo gauche, nav centrée,
          CTA droite. Grid 3-cols pour que la nav soit vraiment centrée
          dans le viewport indépendamment de la largeur du logo et du CTA
          (un flex justify-between recentre faussement, biaisé par les
          tailles asymétriques des blocs latéraux). */}
      <header className="sticky top-0 z-30 border-b border-[color:var(--color-border)] bg-[color:var(--color-ivory-50)]/85 backdrop-blur supports-[backdrop-filter]:bg-[color:var(--color-ivory-50)]/65">
        <div className="container-page flex items-center justify-between gap-4 py-4 md:grid md:grid-cols-[1fr_auto_1fr] md:gap-6">
          {/* Colonne gauche : logo */}
          <div className="flex items-center">
            <Link
              href="/"
              className="focus-ring inline-flex items-center"
              aria-label={tCommon('appName')}
            >
              <WedillybirdLogo priority />
            </Link>
          </div>

          {/* Colonne centrale : navigation éditoriale */}
          <nav
            aria-label={tm('navAriaLabel')}
            className="hidden items-center justify-center gap-7 md:flex"
          >
            <SectionNav />
          </nav>

          {/* Colonne droite — sélecteur de langue, « Se connecter » (ghost) puis
              CTA primary.

              Le flow OTP unifie techniquement sign-in et sign-up, d'où l'unique
              bouton d'origine. Mais un compte existant ne le lit pas comme ça :
              ne voyant que « Créer un compte », il ne trouve pas par où revenir,
              clique quand même, et se retrouve connecté sans comprendre comment.
              D'où un lien de connexion explicite, en poids visuel secondaire
              pour ne pas concurrencer l'acquisition.

              Sous 640px, la barre est pleine (logo + CTA + hamburger tiennent
              au pixel près) : le lien y vit dans le bottom-sheet, en tête de
              menu. */}
          <div className="flex items-center justify-end gap-2 md:gap-3">
            <LocaleSwitcher className="hidden md:inline-flex" />
            <span aria-hidden className="hidden h-5 w-px bg-[color:var(--color-border)] md:block" />
            <HeaderCta
              href="/sign-in"
              hideWhenSignedIn
              label={tCommon('signIn')}
              source="header"
              destination="/sign-in"
              variant="ghost"
              className="hidden sm:inline-flex"
            />
            <HeaderCta href="/sign-up" label={tCommon('signUp')} source="header" />
            <div className="md:hidden">
              <MobileMenu />
            </div>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1" tabIndex={-1}>
        <LandingHero />
        <LandingRibbon />
        <LandingProsBand defaultCurrency={defaultCurrency} />
        <LandingGuestJourney />
        <LandingUniversesShowcase />
        <ProsWhiteLabel folio="05" id="brand" />
        <LandingPricingPros defaultCurrency={defaultCurrency} folio="06" />
        <LandingCoupleSide />
        <LandingPricingCards defaultCurrency={defaultCurrency} />
        <LandingFaqAccordion />
        <LandingCtaFinal />
      </main>

      <LandingFooterRich />
    </LenisProvider>
  );
}
