import { NextResponse } from 'next/server';
import { getActiveSession } from '@/lib/auth/session';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import { normalizeRsvpConfig } from '@/lib/rsvp/questions';
import { buildGuestsCsv } from '@/lib/guests/csv-export';
import { hasMultipleMoments, statusForMoment } from '@/lib/rsvp/moments';

/** En-têtes français, alignés sur le modèle d'import (le fichier exporté se ré-importe tel quel). */
const BASE_HEADERS = [
  'Nom',
  'Téléphone',
  'Email',
  'Catégorie',
  'Accompagnants',
  'Noms des accompagnants',
  'Réponse',
  'Régime alimentaire',
];
const TRAILING_HEADERS = ['Notes', 'Code QR'];

const RSVP_LABELS: Record<string, string> = {
  pending: 'En attente',
  attending: 'Confirmé',
  declined: 'Décliné',
  maybe: 'Peut-être',
};

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ eventId: string }> },
): Promise<Response> {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const { eventId } = await ctx.params;
  const convex = getAuthedConvexClient();

  try {
    const [guests, event] = await Promise.all([
      convex.query(convexApi.listGuestsByEvent, { eventId }),
      convex.query(convexApi.getEventById, { eventId }),
    ]);

    // Une colonne par question custom (dans l'ordre de la config), libellée par
    // son intitulé — les réponses sont jointes par « | ».
    const questions = normalizeRsvpConfig(event?.rsvpConfig).customQuestions;
    // Mariage à plusieurs moments : une colonne par moment (réponse, « Non convié » si absent).
    const moments = hasMultipleMoments(event?.moments) ? (event?.moments ?? []) : [];
    const headers = [
      ...BASE_HEADERS,
      ...moments.map((m) => m.label),
      ...questions.map((q) => q.label),
      ...TRAILING_HEADERS,
    ];

    const rows = guests.map((g) => {
      const answerByQuestion = new Map(
        (g.customAnswers ?? []).map((a) => [a.questionId, a.values.join(' | ')]),
      );
      return [
        g.fullName,
        g.phone,
        g.email,
        g.category,
        g.plusOnesAllowed,
        (g.plusOnesNames ?? []).join(' | '),
        RSVP_LABELS[g.rsvpStatus] ?? g.rsvpStatus,
        g.dietaryRestrictions,
        ...moments.map((m) => {
          const s = statusForMoment(g, moments, m.id);
          return s === null ? 'Non convié' : (RSVP_LABELS[s] ?? s);
        }),
        ...questions.map((q) => answerByQuestion.get(q.id) ?? ''),
        g.notes,
        g.qrCodeToken,
      ];
    });
    const csv = buildGuestsCsv(headers, rows);
    return new Response(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="guests-${eventId}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (message === 'FORBIDDEN') {
      return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
    }
    // Identifiant mal formé : Convex refuse l'argument (ArgumentValidationError).
    if (message === 'EVENT_NOT_FOUND' || /Expected ID|ArgumentValidation/i.test(message)) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
    }
    return NextResponse.json({ error: 'UNKNOWN' }, { status: 500 });
  }
}
