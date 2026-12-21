import type { Metadata } from 'next';
import { setRequestLocale, getTranslations } from 'next-intl/server';
import { pageMetadata } from '@/lib/seo/alternates';
import { faqPageJsonLd, jsonLdString, proSoftwareJsonLd } from '@/lib/seo/structured-data';
import { FAQ_KEYS as PROS_FAQ_KEYS } from '@/components/pros/content';
import { Link } from '@/i18n/navigation';
import { WedillybirdLogo } from '@/components/brand/wedillybird-logo';
import { LocaleSwitcher } from '@/components/layout/locale-switcher';
import { LandingFooterRich } from '@/components/landing/footer-rich';
import { MobileMenu } from '@/components/landing/mobile-menu';
import { HeaderCta } from '@/components/landing/header-cta';
import { ProsHero } from '@/components/pros/pros-hero';
import { ProsCoupleView } from '@/components/pros/pros-couple-view';
import { CinemaRoom } from '@/components/marketing/cinema-room';
import { RepliesScene } from '@/components/marketing/replies-scene';
import { ProsJourney } from '@/components/pros/pros-journey';
import { ProsTour } from '@/components/pros/pros-tour';
import { ProsPricing } from '@/components/pros/pros-pricing';
import { fillValues, guidePriceValues } from '@/lib/guides/articles';
import { ProsFaq } from '@/components/pros/pros-faq';
import { ProsCta } from '@/components/pros/pros-cta';
import { DEMO_HREF } from '@/lib/marketing/demo-booking';
import { getRequestBillingCurrency } from '@/lib/payments/billing-currency-server';

const NAV_LINKS = [
  { href: '#fonctionnalites', labelKey: 'nav.features' },
  { href: '#tarifs', labelKey: 'nav.pricing' },
  { href: '#faq', labelKey: 'nav.faq' },
] as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Marketing.pros' });
  const title = t('metaTitle');
  const description = t('metaDescription');
  return pageMetadata({ locale, path: '/pros', title, description });
}

export default async function ProsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('Marketing.pros');
  const tCommon = await getTranslations('Common');
  // Devise du pays de facturation, lue côté serveur (FON-012), jamais la langue.
  const defaultCurrency = await getRequestBillingCurrency();

  // JSON-LD : offre planners (crédits + Studio, prix HT tirés du catalogue) et
  // FAQPage (mêmes clés que l'accordéon `ProsFaq`).
  const tSeo = await getTranslations({ locale, namespace: 'Seo.pro' });
  const tFaq = await getTranslations({ locale, namespace: 'Pros.faq.items' });
  const faqValues = guidePriceValues(locale);
  const pageLd = [
    proSoftwareJsonLd(locale, {
      name: tSeo('name'),
      description: tSeo('description'),
      packName: (_pack, credits) => tSeo('pack', { credits }),
      packDescription: (credits, guests) => tSeo('packDescription', { credits, guests }),
      studioName: tSeo('studioName'),
      studioDescription: (weddings) => tSeo('studioDescription', { weddings }),
    }),
    faqPageJsonLd(
      PROS_FAQ_KEYS.map((key) => ({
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
      {/* Header sticky — logo, ancres (desktop), langue + CTA */}
      <header className="sticky top-0 z-30 border-b border-[color:var(--color-border)] bg-[color:var(--color-ivory-50)]/85 backdrop-blur supports-[backdrop-filter]:bg-[color:var(--color-ivory-50)]/65">
        <div className="container-page flex items-center justify-between gap-4 py-4 md:grid md:grid-cols-[1fr_auto_1fr] md:gap-6">
          <div className="flex items-center">
            <Link
              href="/"
              className="focus-ring inline-flex items-center"
              aria-label={t('logoHome')}
            >
              <WedillybirdLogo priority />
            </Link>
          </div>

          <nav
            aria-label={t('navAriaLabel')}
            className="hidden items-center justify-center gap-7 md:flex"
          >
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="font-mono text-[10px] tracking-[0.24em] text-[color:var(--color-ink-500)] uppercase transition-colors hover:text-[color:var(--color-ink-900)]"
              >
                {t(item.labelKey)}
              </a>
            ))}
            {/* Lien croisé vers la page couples : un couple arrivé ici par
                erreur retrouve son offre en un clic. */}
            <Link
              href="/"
              className="font-mono text-[10px] tracking-[0.24em] text-[color:var(--color-ink-500)] uppercase transition-colors hover:text-[color:var(--color-ink-900)]"
            >
              {t('nav.couples')}
            </Link>
          </nav>

          <div className="flex items-center justify-end gap-2 md:gap-3">
            <LocaleSwitcher className="hidden md:inline-flex" />
            <span aria-hidden className="hidden h-5 w-px bg-[color:var(--color-border)] md:block" />
            {/* Même raison que sur la landing : sans lien de connexion, une
                agence déjà cliente n'a aucun point d'entrée pour revenir. */}
            <HeaderCta
              href="/sign-in"
              hideWhenSignedIn
              label={tCommon('signIn')}
              source="pros_header"
              destination="/sign-in"
              variant="ghost"
              audience="pro"
              className="hidden sm:inline-flex"
            />
            <HeaderCta
              href={DEMO_HREF}
              label={t('cta')}
              source="pros_header"
              destination={DEMO_HREF}
              audience="pro"
            />
            <div className="md:hidden">
              <MobileMenu variant="pros" />
            </div>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1" tabIndex={-1}>
        <ProsHero />
        <RepliesScene />
        <ProsCoupleView />
        <CinemaRoom audience="pros" />
        <ProsJourney />
        <ProsTour />
        <ProsPricing defaultCurrency={defaultCurrency} />
        <ProsFaq />
        <ProsCta />
      </main>

      <LandingFooterRich />
    </>
  );
}
