import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { pageMetadata } from '@/lib/seo/alternates';
import { Link } from '@/i18n/navigation';
import { LenisProvider } from '@/components/landing/lenis-provider';
import { HeaderCta } from '@/components/landing/header-cta';
import { LandingHero } from '@/components/landing/hero';
import { LandingManifesto } from '@/components/landing/manifesto';
import { LandingFeaturesGrid } from '@/components/landing/features-grid';
import { LandingChannels } from '@/components/landing/channels';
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
 * Landing page V5 — direction "mariage éditorial Awwwards-grade".
 *
 * V4 = refonte post-audit design (V3 jugée 64/100). V5 = audit trafic &
 * conversion de sept. 2026 (`docs/landing-audit-2026-09.md`) : promesse
 * concrète et CTA au-dessus du pli, démo publique `/demo`, et retrait de toute
 * preuve sociale non mesurée (stats du manifeste, section Témoignages avec
 * trois voix fictives, « 1 240 mariages » / « 4,9 / 5 »).
 *
 * Structure narrative (refonte déc. 2026 : les univers filmés de la PR #125
 * deviennent le point fort, la cible planners a sa porte d'entrée) :
 *  01. Hero (promesse + téléphone qui rejoue la plaque filmée du Sceau)
 *  02. Les univers (vitrine des 5 ouvertures filmées + suite papeterie)
 *  03. Manifesto (lede + diptyque + pull-quote)
 *  04. 4 piliers (asymétrie : Invitations large + 3 cards)
 *  05. Canaux (SMS US/CA, WhatsApp ailleurs)
 *  —   Bandeau wedding planners (79 € par mariage → /pros)
 *  06. Pricing (geoIP auto, sparkle gold Premium hover)
 *  07. FAQ (7 questions accordion)
 *  Épilogue. CTA final + Footer riche
 *
 * Note : la landing reste adressée aux couples. L'offre Pro complète (features
 * + pricing agence) vit sur /pros et /forfaits-pros ; la landing n'en garde
 * qu'un bandeau, pour qu'un planner trouve sa porte sans diluer le message
 * couple (`.context/strategie-marketing-2026-12.md`, §4.1).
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
        <LandingUniversesShowcase />
        <LandingManifesto />
        <LandingFeaturesGrid />
        <LandingChannels />
        <LandingProsBand defaultCurrency={defaultCurrency} />
        <LandingPricingCards defaultCurrency={defaultCurrency} />
        <LandingFaqAccordion />
        <LandingCtaFinal />
      </main>

      <LandingFooterRich />
    </LenisProvider>
  );
}
