import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { pageMetadata } from '@/lib/seo/alternates';
import { coupleSoftwareJsonLd, faqPageJsonLd, jsonLdString } from '@/lib/seo/structured-data';
import { Link } from '@/i18n/navigation';
import { LenisProvider } from '@/components/landing/lenis-provider';
import { HeaderCta } from '@/components/landing/header-cta';
import { LandingHero } from '@/components/landing/hero';
import { LandingManifesto } from '@/components/landing/manifesto';
import { LandingWeddingPage } from '@/components/landing/wedding-page';
import { LandingProductTour } from '@/components/landing/product-tour';
import { LandingPlannerBand } from '@/components/landing/planner-band';
import { LandingChannels } from '@/components/landing/channels';
import { CinemaRoom } from '@/components/marketing/cinema-room';
import { RepliesScene } from '@/components/marketing/replies-scene';
import { LandingPricingCards } from '@/components/landing/pricing-cards';
import { MobileMenu } from '@/components/landing/mobile-menu';
import { COUPLE_FAQ_KEYS as FAQ_KEYS } from '@/lib/seo/faq-keys';
import { fillValues, guidePriceValues } from '@/lib/guides/articles';
import { LandingFaqAccordion } from '@/components/landing/faq-accordion';
import { LandingCtaFinal } from '@/components/landing/cta-final';
import { LandingFooterRich } from '@/components/landing/footer-rich';
import { SectionNav } from '@/components/landing/section-nav';
import { WedillybirdLogo } from '@/components/brand/wedillybird-logo';
import { LocaleSwitcher } from '@/components/layout/locale-switcher';
import type { Currency } from '@/lib/payments/plans';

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
 * Structure narrative :
 *  01. Hero (promesse + carte d'invitation 3D + photo couple Provence)
 *  02. Manifesto (lede + diptyque + pull-quote)
 *  02b. La page de mariage (téléphone invité, 8 rubriques)
 *  03. Visite des outils (8 onglets, écrans de démonstration animés)
 *  03b. Canaux (SMS US/CA, WhatsApp ailleurs)
 *  04. Vidéo d'ouverture de l'invitation (une ligne + les 5 vidéos)
 *  06. Pricing (geoIP auto, sparkle gold Premium hover)
 *  06b. Encart « Vous avez un wedding planner ? » (porte vers /pros)
 *  07. FAQ (7 questions accordion)
 *  Épilogue. CTA final + Footer riche
 *
 * Note : la landing est mono-audience "couple". L'offre Pro (features +
 * pricing agence) vit sur /pros, retirée du scroll couple pour ne pas diluer
 * le message ni brouiller le signal d'audience côté acquisition. Trois portes
 * discrètes y mènent : l'en-tête, une ligne sous le hero et l'encart planner.
 *
 * Smooth scroll Lenis sur toute la landing.
 *
 * SEO : JSON-LD côté serveur — offre couples (formules et prix TTC tirés du
 * catalogue) et FAQPage (mêmes clés que l'accordion client).
 */
export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  // Rendu serveur neutre (EUR) pour que la page reste statique : la devise du
  // pays (cookie `wbb_ccy`) est lue côté client par `useEffectiveCurrency`.
  // Jamais dérivée de la langue (règle devise v2.4).
  const defaultCurrency: Currency = 'EUR';

  const tFaq = await getTranslations({ locale, namespace: 'Landing.faq.items' });
  const faqValues = guidePriceValues(locale);
  const tSeo = await getTranslations({ locale, namespace: 'Seo.couple' });
  const tPlans = await getTranslations({ locale, namespace: 'Plans.tiers' });
  const pageLd = [
    coupleSoftwareJsonLd(locale, {
      name: tSeo('name'),
      description: tSeo('description'),
      planName: (tier) => tPlans(tier),
      planDescription: (tier, guests) => tSeo('planDescription', { plan: tPlans(tier), guests }),
    }),
    faqPageJsonLd(
      FAQ_KEYS.map((key) => ({
        question: fillValues(tFaq.raw(`${key}.q`) as string, faqValues),
        answer: fillValues(tFaq.raw(`${key}.a`) as string, faqValues),
      })),
    ),
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(pageLd) }}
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
            {/* Lien vers l'offre pro, distinct des ancres de la page. */}
            <Link
              href="/pros"
              className="font-mono text-[10px] tracking-[0.24em] text-[color:var(--color-ink-500)] uppercase transition-colors hover:text-[color:var(--color-ink-900)]"
            >
              {tm('prosLink')}
            </Link>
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
        <RepliesScene />
        <LandingManifesto />
        <LandingWeddingPage />
        <LandingProductTour />
        <LandingChannels />
        <CinemaRoom audience="couples" />
        <LandingPricingCards defaultCurrency={defaultCurrency} />
        <LandingPlannerBand />
        <LandingFaqAccordion />
        <LandingCtaFinal />
      </main>

      <LandingFooterRich />
    </LenisProvider>
  );
}
