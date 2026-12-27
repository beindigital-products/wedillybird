/**
 * Désinscription WhatsApp : détection des demandes d'arrêt dans les webhooks
 * Meta (`messages` entrants et statuts d'échec). Pur, testé.
 */

const STOP_WORDS = new Set([
  'stop',
  'stop all',
  'unsubscribe',
  'cancel',
  'end',
  'quit',
  'arret',
  'arreter',
  'desinscrire',
  'desinscription',
  'desinscris-moi',
  'ne plus recevoir',
]);

export function isOptOutMessage(text: string | null | undefined): boolean {
  if (typeof text !== 'string' || text.length > 40) return false;
  const normalized = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[.!]+$/, '')
    .trim();
  return STOP_WORDS.has(normalized);
}

/** 131050 : « user stopped marketing messages » — Meta nous dit que l'utilisateur s'est désabonné. */
const META_OPT_OUT_ERROR_CODES: readonly number[] = [131050];

type WhatsappOptOut = { phone: string };

type InboundMessage = { from?: string; type?: string; text?: { body?: string } };
type StatusItem = { recipient_id?: string; errors?: Array<{ code?: number }> };

/** Extrait les numéros (E.164 avec `+`) à désinscrire d'une valeur `messages` du webhook. */
export function extractOptOuts(value: unknown): WhatsappOptOut[] {
  if (!value || typeof value !== 'object') return [];
  const v = value as { messages?: InboundMessage[]; statuses?: StatusItem[] };
  const out = new Map<string, WhatsappOptOut>();
  for (const m of v.messages ?? []) {
    if (m.type === 'text' && m.from && isOptOutMessage(m.text?.body)) {
      out.set(m.from, { phone: `+${m.from.replace(/^\+/, '')}` });
    }
  }
  for (const s of v.statuses ?? []) {
    if (
      s.recipient_id &&
      (s.errors ?? []).some((e) => META_OPT_OUT_ERROR_CODES.includes(e.code ?? 0))
    ) {
      out.set(s.recipient_id, { phone: `+${s.recipient_id.replace(/^\+/, '')}` });
    }
  }
  return [...out.values()];
}
