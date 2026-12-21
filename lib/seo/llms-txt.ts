import { PLANS, PLAN_GUEST_CAPS, PLAN_ORDER, POST_EVENT_UPSELL } from '@/lib/payments/plans';
import { GUIDES, fillValues, guidePriceValues } from '@/lib/guides/articles';
import { COUPLE_FAQ_KEYS, PRO_FAQ_KEYS } from '@/lib/seo/faq-keys';
import fr from '@/messages/fr.json';
import {
  PRO_CREDIT_PACKS,
  PRO_GUESTS_INCLUDED,
  STUDIO_FAIR_USE_WEDDINGS_PER_YEAR,
  SUBSCRIPTION_TIER_ANNUAL_PRICES,
} from '@/lib/payments/subscriptions';

/**
 * Contenu de `/llms.txt` (route `app/llms.txt/route.ts`) — résumé du site pour les assistants IA (format llmstxt.org).
 *
 * ChatGPT, Claude, Perplexity et consorts lisent ce fichier pour comprendre
 * en une page ce que fait Wedillybird, pour qui, et à quel prix, avant de le
 * citer. Texte simple en Markdown, en français (langue par défaut du site),
 * avec un court résumé en anglais.
 *
 * Les prix sont lus dans le catalogue (`lib/payments/*`) : un changement de
 * grille met ce fichier à jour au prochain build, sans montant écrit en dur.
 */
const SITE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://wedillybird.com';

/** Titres français des guides (miroir de `Guides.articles.*.title` en fr). */
const GUIDE_TITLES = {
  whatsapp: 'Envoyer son faire-part de mariage par WhatsApp',
  rsvp: 'Gérer les réponses des invités de votre mariage',
  relance: "Relancer les invités qui n'ont pas répondu",
  planner: 'Wedding planner : gérer les invités de tous vos mariages',
} as const;

const PLAN_NAMES = { essential: 'Essentiel', signature: 'Signature', premium: 'Prestige' } as const;

/** `4900` → `49 €`, `119000` → `1 190 €` (espaces simples, lisibles partout). */
function eur(minor: number): string {
  const n = minor / 100;
  const s = Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ',');
  return `${s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} €`;
}

type FaqItems = Record<string, { q: string; a: string }>;

/** Questions/réponses françaises des deux FAQ, prix remplis depuis le catalogue. */
function faqSection(title: string, items: FaqItems, keys: readonly string[]): string {
  const values = guidePriceValues('fr');
  const lines = keys.map((k) => {
    const item = items[k]!;
    return `**${fillValues(item.q, values)}**\n${fillValues(item.a, values)}`;
  });
  return `### ${title}\n\n${lines.join('\n\n')}`;
}

export function buildLlmsTxt(base: string = SITE_URL): string {
  const couplePlans = PLAN_ORDER.map(
    (tier) =>
      `- ${PLAN_NAMES[tier]} : ${eur(PLANS[tier].eurMinor)} TTC, jusqu'à ${PLAN_GUEST_CAPS[tier]} invités`,
  ).join('\n');
  const single = PRO_CREDIT_PACKS.single.prices.EUR;
  const pack5 = PRO_CREDIT_PACKS.pack5.prices.EUR;
  const pack12 = PRO_CREDIT_PACKS.pack12.prices.EUR;
  const studio = SUBSCRIPTION_TIER_ANNUAL_PRICES.agency.prices.EUR;

  return `# Wedillybird

> Wedillybird est une application française d'organisation de mariage. Elle envoie le faire-part de mariage digital par WhatsApp (par SMS aux États-Unis et au Canada) : les invités répondent en 30 secondes, sans application ni compte. Elle sert d'abord les wedding planners, qui gèrent tous leurs mariages au même endroit à leur logo, et aussi les couples qui organisent seuls.

Ce que fait Wedillybird :

- Invitation de mariage en ligne avec une vidéo d'ouverture, envoyée par WhatsApp ou SMS.
- Réponses des invités (RSVP) en 3 boutons, suivies en temps réel, avec des questions personnalisées (formules Signature et Prestige).
- Rappel 7 jours avant le mariage puis la veille, et relance en un clic des invités qui n'ont pas répondu.
- Plan de table, budget, devis et rétroplanning.
- Jour J : pointage des arrivées par QR code, qui marche même sans connexion.
- Galerie photo partagée avec les invités, recherche des photos par visage (formule Prestige).
- Espace couple et invitations à la marque du wedding planner (logo, couleurs).
- Export CSV de la liste d'invités, lisible dans Excel.

Langues : français et anglais. Création gratuite : on paie seulement au moment d'envoyer les invitations. Remboursement à 100 % sous 7 jours si les invitations ne sont pas envoyées, report de date gratuit.

## Tarifs couples (paiement unique, sans abonnement)

${couplePlans}
- Complément après le mariage (Prestige) : +${eur(POST_EVENT_UPSELL.eurMinor)} TTC, galerie gardée 5 ans et archive HD

## Tarifs wedding planners (prix HT, TVA 20 % ajoutée en France)

- 1 mariage : ${eur(single)} HT, sans abonnement
- Pack 5 mariages : ${eur(pack5)} HT
- Pack 12 mariages : ${eur(pack12)} HT, sans mention Wedillybird pendant 24 mois
- Studio annuel : ${eur(studio)} HT par an, jusqu'à ${STUDIO_FAIR_USE_WEDDINGS_PER_YEAR} mariages par an
- ${PRO_GUESTS_INCLUDED} invités inclus par mariage, puis 0,20 € HT par invité en plus

## Pages principales

- [Accueil couples](${base}/) : l'offre pour les mariés, les formules et la FAQ
- [Wedding planners](${base}/pros) : l'offre pour les professionnels, les tarifs et la FAQ
- [Forfaits pros](${base}/forfaits-pros) : le détail des crédits mariage et du Studio
- [Démo de l'invitation](${base}/demo) : l'invitation telle que la voit un invité
- [Questions fréquentes](${base}/faq)
- [Guide](${base}/guide)
- [Contact](${base}/contact)

## Questions fréquentes

${faqSection('Pour les couples', fr.Landing.faq.items as FaqItems, COUPLE_FAQ_KEYS)}

${faqSection('Pour les wedding planners', fr.Pros.faq.items as FaqItems, PRO_FAQ_KEYS)}

## Guides

${GUIDES.map((g) => `- [${GUIDE_TITLES[g.key]}](${base}/guides/${g.slug})`).join('\n')}

## Informations légales

- [Mentions légales](${base}/legal/mentions)
- [Conditions générales](${base}/legal/terms)
- [Confidentialité](${base}/legal/privacy)

## English

- [Home for couples](${base}/en) and [wedding planners](${base}/en/pros). Wedillybird sends digital wedding invitations by WhatsApp, or by text in the US and Canada; guests reply in 30 seconds with no app. Couples pay once (from ${eur(PLANS.essential.eurMinor)} / $${PLANS.essential.prices.USD / 100}); planners pay per wedding (${eur(single)} excl. VAT / $${PRO_CREDIT_PACKS.single.prices.USD / 100}) or take the annual Studio plan.
`;
}
