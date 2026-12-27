import { v } from 'convex/values';
import type { Infer } from 'convex/values';
import { cdnUrl } from './invitationDesign';

/**
 * Rubriques optionnelles de la page d'invitation (guest-facing) : programme,
 * galerie, histoire, tenue, hébergements, cadeaux, FAQ, contacts.
 * Le couple choisit lesquelles afficher et dans quel ordre ; une rubrique
 * sans contenu n'est jamais rendue.
 */

export const SECTION_IDS = [
  'schedule',
  'gallery',
  'story',
  'attire',
  'lodging',
  'gifts',
  'faq',
  'contacts',
] as const;
export type SectionId = (typeof SECTION_IDS)[number];

/** Plafond absolu ; la limite par formule vit dans `invitationPlan.ts`. */
export const MAX_GALLERY_PHOTOS = 12;
export const MAX_LODGINGS = 8;
export const MAX_FAQ = 12;
export const MAX_CONTACTS = 8;
export const MAX_COLORS = 6;

export const invitationSectionsValidator = v.object({
  /** Ordre d'affichage (ids de SECTION_IDS). Absent = ordre par défaut. */
  order: v.optional(v.array(v.string())),
  /** Rubriques masquées par le couple (le contenu est conservé). */
  hidden: v.optional(v.array(v.string())),
  /** Annonce de dernière minute (météo, navette, changement d'horaire…), en tête de page. */
  announcement: v.optional(v.object({ text: v.string() })),
  /** Plan de table partagé aux invités après leur confirmation. */
  seating: v.optional(v.object({ shared: v.boolean(), showNeighbors: v.optional(v.boolean()) })),
  /** Livre d'or : les invités laissent un message, publié après validation du couple. */
  guestbook: v.optional(v.object({ enabled: v.boolean() })),
  story: v.optional(v.object({ title: v.optional(v.string()), text: v.string() })),
  attire: v.optional(
    v.object({ text: v.optional(v.string()), colors: v.optional(v.array(v.string())) }),
  ),
  lodging: v.optional(
    v.array(
      v.object({ name: v.string(), note: v.optional(v.string()), url: v.optional(v.string()) }),
    ),
  ),
  gifts: v.optional(
    v.object({
      message: v.optional(v.string()),
      url: v.optional(v.string()),
      holder: v.optional(v.string()),
      account: v.optional(v.string()),
      bankNote: v.optional(v.string()),
    }),
  ),
  faq: v.optional(v.array(v.object({ q: v.string(), a: v.string() }))),
  contacts: v.optional(
    v.array(v.object({ name: v.string(), role: v.optional(v.string()), phone: v.string() })),
  ),
});

export type InvitationSections = Infer<typeof invitationSectionsValidator>;

export const invitationGalleryValidator = v.array(
  v.object({
    s3Key: v.string(),
    width: v.optional(v.number()),
    height: v.optional(v.number()),
  }),
);

export type StoredGalleryPhoto = Infer<typeof invitationGalleryValidator>[number];

const clip = (s: string | undefined, max: number): string | undefined => {
  const out = s?.trim().slice(0, max);
  return out ? out : undefined;
};

/** Seuls http(s) sont acceptés : jamais de `javascript:` dans un lien invité. */
export function safeUrl(raw: string | undefined): string | undefined {
  const s = raw?.trim();
  if (!s || s.length > 500) return undefined;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

const HEX = /^#[0-9a-f]{6}$/i;
const PHONE = /^\+?[0-9 ().-]{6,24}$/;

const isSectionId = (s: string): s is SectionId => (SECTION_IDS as readonly string[]).includes(s);

function uniqueIds(ids: string[] | undefined): SectionId[] | undefined {
  if (!ids) return undefined;
  return [...new Set(ids.filter(isSectionId))];
}

/** Nettoie et borne une saisie du couple. Retourne `undefined` si tout est vide. */
export function sanitizeSections(input: InvitationSections): InvitationSections | undefined {
  const out: InvitationSections = {};

  const order = uniqueIds(input.order);
  if (order && order.length > 0) out.order = order;
  const hidden = uniqueIds(input.hidden);
  if (hidden && hidden.length > 0) out.hidden = hidden;

  const announcement = clip(input.announcement?.text, 400);
  if (announcement) out.announcement = { text: announcement };

  if (input.seating?.shared) {
    out.seating = {
      shared: true,
      showNeighbors: input.seating.showNeighbors === true ? true : undefined,
    };
  }

  if (input.guestbook?.enabled) out.guestbook = { enabled: true };

  const storyText = clip(input.story?.text, 2000);
  if (storyText) out.story = { title: clip(input.story?.title, 80), text: storyText };

  const attireText = clip(input.attire?.text, 600);
  const colors = (input.attire?.colors ?? []).filter((c) => HEX.test(c)).slice(0, MAX_COLORS);
  if (attireText || colors.length > 0) {
    out.attire = { text: attireText, colors: colors.length > 0 ? colors : undefined };
  }

  const lodging = (input.lodging ?? [])
    .map((l) => ({ name: clip(l.name, 120), note: clip(l.note, 300), url: safeUrl(l.url) }))
    .filter((l): l is { name: string; note: string | undefined; url: string | undefined } =>
      Boolean(l.name),
    )
    .slice(0, MAX_LODGINGS);
  if (lodging.length > 0) out.lodging = lodging;

  const g = input.gifts;
  if (g) {
    const gifts = {
      message: clip(g.message, 600),
      url: safeUrl(g.url),
      holder: clip(g.holder, 120),
      account: clip(g.account, 80),
      bankNote: clip(g.bankNote, 200),
    };
    if (Object.values(gifts).some(Boolean)) out.gifts = gifts;
  }

  const faq = (input.faq ?? [])
    .map((f) => ({ q: clip(f.q, 160), a: clip(f.a, 800) }))
    .filter((f): f is { q: string; a: string } => Boolean(f.q && f.a))
    .slice(0, MAX_FAQ);
  if (faq.length > 0) out.faq = faq;

  const contacts = (input.contacts ?? [])
    .map((c) => ({ name: clip(c.name, 80), role: clip(c.role, 80), phone: c.phone.trim() }))
    .filter((c): c is { name: string; role: string | undefined; phone: string } =>
      Boolean(c.name && PHONE.test(c.phone)),
    )
    .slice(0, MAX_CONTACTS);
  if (contacts.length > 0) out.contacts = contacts;

  return Object.keys(out).length > 0 ? out : undefined;
}

/** Valide la clé S3 d'une photo de galerie : cloisonnée par event, hors modération. */
export function isValidGalleryKey(eventId: string, s3Key: string): boolean {
  return s3Key.startsWith(`invitation/${eventId}/`) && !s3Key.includes('..');
}

export function sanitizeGallery(
  eventId: string,
  photos: StoredGalleryPhoto[],
  max: number = MAX_GALLERY_PHOTOS,
): StoredGalleryPhoto[] {
  const seen = new Set<string>();
  const out: StoredGalleryPhoto[] = [];
  for (const p of photos) {
    if (!isValidGalleryKey(eventId, p.s3Key)) throw new Error('INVALID_PHOTO_KEY');
    if (seen.has(p.s3Key)) continue;
    seen.add(p.s3Key);
    out.push({ s3Key: p.s3Key, width: p.width, height: p.height });
  }
  return out.slice(0, Math.min(max, MAX_GALLERY_PHOTOS));
}

export function galleryForClient(
  photos: StoredGalleryPhoto[] | undefined | null,
): Array<{ url: string; width?: number; height?: number }> {
  const out: Array<{ url: string; width?: number; height?: number }> = [];
  for (const p of photos ?? []) {
    const url = cdnUrl(p.s3Key);
    if (url) out.push({ url, width: p.width, height: p.height });
  }
  return out;
}

/** Ids à afficher, dans l'ordre : `order` du couple puis le reste, moins les masqués. */
export function resolveSectionOrder(sections: InvitationSections | null | undefined): SectionId[] {
  const hidden = new Set(sections?.hidden ?? []);
  const base = (sections?.order ?? []).filter(isSectionId);
  const all = [...base, ...SECTION_IDS.filter((id) => !base.includes(id))];
  return all.filter((id) => !hidden.has(id));
}
