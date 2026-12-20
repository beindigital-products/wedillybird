import { PLANS, PLAN_GUEST_CAPS, PLAN_ORDER, type PlanTier } from '@/lib/payments/plans';
import {
  PRO_CREDIT_PACKS,
  PRO_CREDIT_PACK_ORDER,
  PRO_GUESTS_INCLUDED,
  SUBSCRIPTION_TIER_ANNUAL_PRICES,
  STUDIO_FAIR_USE_WEDDINGS_PER_YEAR,
  type ProCreditPack,
} from '@/lib/payments/subscriptions';
import { localizedPath } from '@/lib/seo/alternates';

/**
 * Données structurées schema.org (JSON-LD) des pages publiques.
 *
 * Servent deux publics : Google (résultats enrichis, fiche de marque) et les
 * moteurs de réponse IA (ChatGPT, Perplexity, Google AI Overviews), qui lisent
 * ces blocs pour citer un produit, ses prix et ses réponses aux questions.
 *
 * Les prix viennent TOUJOURS du catalogue (`lib/payments/plans.ts`,
 * `lib/payments/subscriptions.ts`) : jamais de montant écrit en dur ici, pour
 * qu'un changement de grille ne laisse pas un prix faux dans les résultats.
 * Prix en EUR seulement : la page est rendue sans pays connu, et l'USD n'est
 * qu'un affichage géolocalisé (règle devise : pays de facturation).
 */

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://wedillybird.com';

const ORG_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;

/** Montant mineur → chaîne décimale schema.org (`4900` → `"49.00"`). */
export function schemaPrice(minor: number): string {
  return (minor / 100).toFixed(2);
}

function absolute(locale: string, path: string): string {
  return `${SITE_URL}${localizedPath(locale, path)}`;
}

export function organizationJsonLd(description: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': ORG_ID,
    name: 'Wedillybird',
    url: SITE_URL,
    logo: `${SITE_URL}/wedillybird-logo.png`,
    description,
    email: 'hello@wedillybird.com',
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: 'hello@wedillybird.com',
        availableLanguage: ['French', 'English'],
      },
    ],
  };
}

export function websiteJsonLd(locale: string, description: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: 'Wedillybird',
    url: absolute(locale, '/'),
    description,
    inLanguage: locale,
    publisher: { '@id': ORG_ID },
  };
}

type FaqEntry = { question: string; answer: string };

export function faqPageJsonLd(entries: readonly FaqEntry[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: entries.map(({ question, answer }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  };
}

type CoupleOfferLabels = {
  /** Nom affiché de chaque formule (« Essentiel », « Signature », « Prestige »). */
  planName: (tier: PlanTier) => string;
  /** Description courte d'une formule, avec son plafond d'invités. */
  planDescription: (tier: PlanTier, guestCap: number) => string;
};

/**
 * Offre couples : application web, trois formules payées une fois, prix TTC.
 */
export function coupleSoftwareJsonLd(
  locale: string,
  input: { name: string; description: string } & CoupleOfferLabels,
) {
  const url = absolute(locale, '/');
  const offers = PLAN_ORDER.map((tier) => ({
    '@type': 'Offer',
    name: input.planName(tier),
    description: input.planDescription(tier, PLAN_GUEST_CAPS[tier]),
    price: schemaPrice(PLANS[tier].eurMinor),
    priceCurrency: 'EUR',
    priceSpecification: {
      '@type': 'PriceSpecification',
      price: schemaPrice(PLANS[tier].eurMinor),
      priceCurrency: 'EUR',
      valueAddedTaxIncluded: true,
    },
    availability: 'https://schema.org/InStock',
    url: `${url}#tarifs`,
  }));
  const prices = PLAN_ORDER.map((tier) => PLANS[tier].eurMinor);
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: input.name,
    description: input.description,
    url,
    applicationCategory: 'LifestyleApplication',
    operatingSystem: 'Web, iOS, Android',
    inLanguage: locale,
    publisher: { '@id': ORG_ID },
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'EUR',
      lowPrice: schemaPrice(Math.min(...prices)),
      highPrice: schemaPrice(Math.max(...prices)),
      offerCount: offers.length,
      offers,
    },
  };
}

type ProOfferLabels = {
  packName: (pack: ProCreditPack, credits: number) => string;
  studioName: string;
  studioDescription: (fairUseWeddings: number) => string;
  /** Description commune des crédits (invités inclus par mariage). */
  packDescription: (credits: number, guestsIncluded: number) => string;
};

/**
 * Offre wedding planners : crédits mariage et Studio annuel, prix HT
 * (la TVA s'ajoute au paiement en EUR).
 */
export function proSoftwareJsonLd(
  locale: string,
  input: { name: string; description: string } & ProOfferLabels,
) {
  const url = absolute(locale, '/pros');
  const htOffer = (name: string, description: string, minor: number, unitText?: string) => ({
    '@type': 'Offer',
    name,
    description,
    price: schemaPrice(minor),
    priceCurrency: 'EUR',
    priceSpecification: {
      '@type': 'UnitPriceSpecification',
      price: schemaPrice(minor),
      priceCurrency: 'EUR',
      valueAddedTaxIncluded: false,
      ...(unitText ? { unitText } : {}),
    },
    availability: 'https://schema.org/InStock',
    url: `${url}#tarifs`,
  });
  const packOffers = PRO_CREDIT_PACK_ORDER.map((pack) => {
    const def = PRO_CREDIT_PACKS[pack];
    return htOffer(
      input.packName(pack, def.credits),
      input.packDescription(def.credits, PRO_GUESTS_INCLUDED),
      def.prices.EUR,
    );
  });
  const studioMinor = SUBSCRIPTION_TIER_ANNUAL_PRICES.agency.prices.EUR;
  const studioOffer = htOffer(
    input.studioName,
    input.studioDescription(STUDIO_FAIR_USE_WEDDINGS_PER_YEAR),
    studioMinor,
    'YEAR',
  );
  const offers = [...packOffers, studioOffer];
  const prices = [...PRO_CREDIT_PACK_ORDER.map((p) => PRO_CREDIT_PACKS[p].prices.EUR), studioMinor];
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: input.name,
    description: input.description,
    url,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    inLanguage: locale,
    audience: { '@type': 'BusinessAudience', name: 'Wedding planners' },
    publisher: { '@id': ORG_ID },
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'EUR',
      lowPrice: schemaPrice(Math.min(...prices)),
      highPrice: schemaPrice(Math.max(...prices)),
      offerCount: offers.length,
      offers,
    },
  };
}

export function articleJsonLd(input: {
  url: string;
  headline: string;
  description: string;
  datePublished: string;
  dateModified: string;
  inLanguage: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: input.headline,
    description: input.description,
    url: input.url,
    mainEntityOfPage: input.url,
    datePublished: input.datePublished,
    dateModified: input.dateModified,
    inLanguage: input.inLanguage,
    image: `${SITE_URL}/opengraph-image`,
    author: { '@id': ORG_ID },
    publisher: { '@id': ORG_ID },
  };
}

export function breadcrumbJsonLd(items: readonly { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/** URL absolue d'une page traduite. */
export function absoluteUrl(locale: string, path: string): string {
  return absolute(locale, path);
}

/** Sérialise un bloc JSON-LD sans laisser `</script>` fermer la balise. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
