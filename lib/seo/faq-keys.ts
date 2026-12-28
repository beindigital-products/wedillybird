/**
 * Identifiants des questions des FAQ publiques. Le texte vit dans
 * `messages/*.json` (`Landing.faq.items.<clé>` et `Pros.faq.items.<clé>`).
 *
 * Une seule liste par FAQ, partagée entre l'accordéon affiché et le JSON-LD
 * `FAQPage` : ce que lit Google est exactement ce que voit le visiteur.
 */
export const COUPLE_FAQ_KEYS = [
  'whatIs',
  'weddingPage',
  'moments',
  'whyWhatsapp',
  'howSend',
  'noApp',
  'olderGuests',
  'noWhatsapp',
  'whenToSend',
  'howRsvp',
  'plusOnes',
  'dietary',
  'customQuestions',
  'noReply',
  'seating',
  'dayOf',
  'sharedList',
  'guestLimit',
  'cost',
  'cancellation',
  'editAfterPublish',
  'photos',
  'afterEvent',
  'branding',
  'withPlanner',
  'data',
] as const;

export const PRO_FAQ_KEYS = [
  'whatIs',
  'brand',
  'couplesPay',
  'tools',
  'guests',
  'importGuests',
  'vsSpreadsheet',
  'couplePortal',
  'cost',
  'plans',
  'money',
  'cancel',
  'overage',
  'editAfterPublish',
  'beginner',
  'data',
] as const;
