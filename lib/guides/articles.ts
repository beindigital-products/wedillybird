import { formatHeadlineAmount, PLANS, POST_EVENT_UPSELL } from '@/lib/payments/plans';
import {
  PRO_CREDIT_PACKS,
  STUDIO_FAIR_USE_WEDDINGS_PER_YEAR,
  SUBSCRIPTION_TIER_ANNUAL_PRICES,
} from '@/lib/payments/subscriptions';

/**
 * Guides éditoriaux publics (`/guides/<slug>`).
 *
 * Pages de contenu qui répondent aux questions que mariés et wedding planners
 * posent à Google et aux assistants IA. Le texte vit dans `messages/*.json`
 * (`Guides.articles.<key>`) ; ce fichier ne porte que la structure : slug,
 * public visé, sections et questions présentes, date de mise à jour.
 *
 * Le slug est le même dans les deux langues (`/guides/x` et `/en/guides/x`),
 * comme les autres pages du site.
 */

type GuideKey = 'whatsapp' | 'rsvp' | 'relance' | 'planner';

type GuideDefinition = {
  key: GuideKey;
  slug: string;
  audience: 'couples' | 'pros';
  /** Date ISO de la dernière mise à jour du contenu. */
  updated: string;
  sections: readonly string[];
  /** Sections dont le texte porte une liste à puces (`items`). */
  sectionsWithItems: readonly string[];
  faq: readonly string[];
  readingMinutes: number;
  related: readonly GuideKey[];
};

export const GUIDES: readonly GuideDefinition[] = [
  {
    key: 'whatsapp',
    slug: 'faire-part-mariage-whatsapp',
    audience: 'couples',
    updated: '2026-12-15',
    sections: ['s1', 's2', 's3', 's4', 's5'],
    sectionsWithItems: ['s1', 's3'],
    faq: ['q1', 'q2', 'q3'],
    readingMinutes: 4,
    related: ['rsvp', 'relance'],
  },
  {
    key: 'rsvp',
    slug: 'gerer-rsvp-mariage',
    audience: 'couples',
    updated: '2026-12-15',
    sections: ['s1', 's2', 's3', 's4'],
    sectionsWithItems: ['s1'],
    faq: ['q1', 'q2', 'q3'],
    readingMinutes: 4,
    related: ['relance', 'whatsapp'],
  },
  {
    key: 'relance',
    slug: 'relancer-invites-mariage',
    audience: 'couples',
    updated: '2026-12-15',
    sections: ['s1', 's2', 's3', 's4'],
    sectionsWithItems: ['s1'],
    faq: ['q1', 'q2', 'q3'],
    readingMinutes: 3,
    related: ['rsvp', 'whatsapp'],
  },
  {
    key: 'planner',
    slug: 'wedding-planner-gestion-invites',
    audience: 'pros',
    updated: '2026-12-15',
    sections: ['s1', 's2', 's3', 's4'],
    sectionsWithItems: ['s2'],
    faq: ['q1', 'q2', 'q3'],
    readingMinutes: 4,
    related: ['rsvp', 'relance'],
  },
];

export function guideBySlug(slug: string): GuideDefinition | undefined {
  return GUIDES.find((g) => g.slug === slug);
}

export function guideByKey(key: GuideKey): GuideDefinition {
  const guide = GUIDES.find((g) => g.key === key);
  if (!guide) throw new Error(`Unknown guide ${key}`);
  return guide;
}

/**
 * Montants cités dans les guides, tirés du catalogue (jamais en dur dans les
 * textes). EUR seulement : la page est statique et la devise suit le pays de
 * facturation, jamais la langue.
 */
export function guidePriceValues(locale: string): Record<string, string> {
  const f = (minor: number) => formatHeadlineAmount(minor, 'EUR', locale);
  return {
    essential: f(PLANS.essential.eurMinor),
    signature: f(PLANS.signature.eurMinor),
    premium: f(PLANS.premium.eurMinor),
    upsell: f(POST_EVENT_UPSELL.eurMinor),
    single: f(PRO_CREDIT_PACKS.single.prices.EUR),
    pack5: f(PRO_CREDIT_PACKS.pack5.prices.EUR),
    pack12: f(PRO_CREDIT_PACKS.pack12.prices.EUR),
    studio: f(SUBSCRIPTION_TIER_ANNUAL_PRICES.agency.prices.EUR),
    studioWeddings: String(STUDIO_FAIR_USE_WEDDINGS_PER_YEAR),
  };
}

/** Remplace les `{nom}` d'un texte lu en brut (`t.raw`). */
export function fillValues(text: string, values: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (match, name: string) => values[name] ?? match);
}
