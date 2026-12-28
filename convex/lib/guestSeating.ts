import type { Doc } from '../_generated/dataModel';
import type { QueryCtx } from '../_generated/server';
import { eventHasFeature } from './entitlements';
import { needsSeat } from '../../lib/rsvp/moments';

/**
 * Plan de table vu par UN invité, une fois sa présence confirmée. Rien n'est
 * exposé tant que le couple n'a pas activé le partage (`sections.seating`) et
 * que la formule n'inclut pas le plan de table. Ne renvoie que des prénoms et
 * des noms de table : jamais d'identifiant d'un autre invité.
 */
export type GuestSeating = {
  /** L'invité et ses accompagnants nommés, avec leur table (null = pas encore placé). */
  members: Array<{ name: string; tableName: string | null; tableId: string | null }>;
  /** Prénoms des autres convives de la table de l'invité (si le couple l'autorise). */
  neighbors: string[];
  /** Salle et tables positionnées (éditeur couple, en mètres), pour le plan. */
  room: {
    name: string;
    widthM: number;
    lengthM: number;
    floor: 'parquet' | 'marble' | 'carpet' | 'grass' | 'concrete';
    elements: Array<{
      id: string;
      kind: string;
      x: number;
      y: number;
      w: number;
      h: number;
      rotation: number;
      label?: string;
    }>;
    tables: Array<{
      id: string;
      name: string;
      shape: string;
      capacity: number;
      x: number;
      y: number;
      rotation: number;
      honor: boolean;
    }>;
  } | null;
};

const first = (name: string): string => name.trim().split(/\s+/)[0] ?? '';

export async function buildGuestSeating(
  ctx: QueryCtx,
  event: Doc<'events'>,
  guest: Doc<'guests'>,
): Promise<GuestSeating | null> {
  // Plusieurs moments : seuls ceux qui viennent à un moment « à table » ont une place.
  if (!needsSeat(guest, event.moments)) return null;
  const cfg = event.invitationSections?.seating;
  if (!cfg?.shared || !eventHasFeature(event, 'seatingPlan')) return null;

  const [tables, myAssignments, rooms] = await Promise.all([
    ctx.db
      .query('tables')
      .withIndex('by_event', (q) => q.eq('eventId', event._id))
      .collect(),
    ctx.db
      .query('tableAssignments')
      .withIndex('by_guest', (q) => q.eq('guestId', guest._id))
      .collect(),
    ctx.db
      .query('coupleRooms')
      .withIndex('by_event', (q) => q.eq('eventId', event._id))
      .take(1),
  ]);
  const byId = new Map(tables.map((t) => [String(t._id), t]));

  const members: GuestSeating['members'] = [
    { name: first(guest.fullName), tableId: guest.tableId ? String(guest.tableId) : null },
    ...(guest.plusOnesNames ?? []).map((n, i) => {
      const a = myAssignments.find((x) => x.memberIndex === i + 1);
      return { name: first(n), tableId: a ? String(a.tableId) : null };
    }),
  ]
    .filter((m) => m.name.length > 0)
    .map((m) => ({
      name: m.name,
      tableId: m.tableId && byId.has(m.tableId) ? m.tableId : null,
      tableName: m.tableId ? (byId.get(m.tableId)?.name ?? null) : null,
    }));

  let neighbors: string[] = [];
  const mainTable = guest.tableId;
  if (cfg.showNeighbors && mainTable) {
    const [guestsAtTable, extraSeats] = await Promise.all([
      ctx.db
        .query('guests')
        .withIndex('by_table', (q) => q.eq('tableId', mainTable))
        .collect(),
      ctx.db
        .query('tableAssignments')
        .withIndex('by_table', (q) => q.eq('tableId', mainTable))
        .collect(),
    ]);
    const names = guestsAtTable
      .filter((g) => g._id !== guest._id && g.rsvpStatus !== 'declined')
      .map((g) => first(g.fullName));
    for (const a of extraSeats) {
      if (a.guestId === guest._id) continue;
      const owner = await ctx.db.get(a.guestId);
      if (!owner || owner.rsvpStatus === 'declined') continue;
      const n = owner.plusOnesNames?.[a.memberIndex - 1];
      if (n) names.push(first(n));
    }
    neighbors = names.filter(Boolean).slice(0, 40);
  }

  const room = rooms[0];
  const placed = tables.filter((t) => t.posX !== undefined && t.posY !== undefined);
  return {
    members,
    neighbors,
    room:
      room && placed.length > 0
        ? {
            name: room.name,
            widthM: room.widthM,
            lengthM: room.lengthM,
            floor: room.floor,
            elements: room.elements,
            tables: placed.map((t) => ({
              id: String(t._id),
              name: t.name,
              shape: t.shape ?? 'round',
              capacity: t.capacity,
              x: t.posX!,
              y: t.posY!,
              rotation: t.rotation ?? 0,
              honor: t.honor === true,
            })),
          }
        : null,
  };
}
