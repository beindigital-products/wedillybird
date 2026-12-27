/**
 * Désinscription WhatsApp : détection des demandes d'arrêt dans les webhooks
 * Meta (`messages` entrants et statuts d'échec). Pur, testé.
 */

const STOP_WORDS =
  /^\s*(stop|stop all|unsubscribe|cancel|end|quit|arr[eê]t|arr[eê]ter|d[eé]sinscri(?:re|ption|s-moi)|ne plus recevoir)\s*[.!]?\s*$/i;

export function isOptOutMessage(text: string | null | undefined): boolean {
  return typeof text === 'string' && STOP_WORDS.test(text);
}

/** 131050 : « user stopped marketing messages » — Meta nous dit que l'utilisateur s'est désabonné. */
export const META_OPT_OUT_ERROR_CODES: readonly number[] = [131050];

export type WhatsappOptOut = { phone: string };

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
