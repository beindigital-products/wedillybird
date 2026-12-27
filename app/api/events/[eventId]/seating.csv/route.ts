import { NextResponse } from 'next/server';
import { getActiveSession } from '@/lib/auth/session';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import { buildGuestsCsv } from '@/lib/guests/csv-export';

const HEADERS = {
  fr: ['Table', 'Invité', 'Places', 'Accompagnants', 'Catégorie'],
  en: ['Table', 'Guest', 'Seats', 'Plus-ones', 'Category'],
} as const;
const UNASSIGNED = { fr: 'Non placé', en: 'Unassigned' } as const;

/** Export CSV du plan de table : une ligne par invité, triée par table (traiteur, placement jour J). */
export async function GET(
  req: Request,
  ctx: { params: Promise<{ eventId: string }> },
): Promise<Response> {
  const session = await getActiveSession();
  if (!session) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

  const { eventId } = await ctx.params;
  const lang = new URL(req.url).searchParams.get('lang') === 'en' ? 'en' : 'fr';

  try {
    const plan = await getAuthedConvexClient().query(convexApi.getSeatingPlan, { eventId });
    const row = (table: string, g: (typeof plan.unassigned)[number]) => [
      table,
      g.fullName,
      g.seats,
      g.plusOnesNames.join(' | '),
      g.category,
    ];
    const rows = [
      ...plan.tables.flatMap((tb) => tb.assigned.map((g) => row(tb.name, g))),
      ...plan.unassigned.map((g) => row(UNASSIGNED[lang], g)),
    ];
    return new Response(buildGuestsCsv(HEADERS[lang], rows), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="seating-${eventId}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (message.includes('FORBIDDEN') || message.includes('FEATURE_LOCKED')) {
      return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
    }
    return NextResponse.json({ error: 'UNKNOWN' }, { status: 500 });
  }
}
