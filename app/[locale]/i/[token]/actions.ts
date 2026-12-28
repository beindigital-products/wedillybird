'use server';

import { revalidatePath } from 'next/cache';
import { convexApi, getConvexServerClient } from '@/lib/auth/convex-server';
import { rsvpSubmitSchema } from '@/lib/validators/rsvp';
import type { CustomAnswer } from '@/lib/rsvp/questions';

export type RsvpActionResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | 'INVALID_INPUT'
        | 'INVITATION_NOT_FOUND'
        | 'EVENT_CLOSED'
        | 'RSVP_DEADLINE_PASSED'
        | 'PLUS_ONES_EXCEEDED'
        | 'CUSTOM_ANSWER_REQUIRED'
        | 'MOMENT_ANSWER_REQUIRED'
        | 'MOMENT_NOT_INVITED'
        | 'UNKNOWN';
      fieldErrors?: Record<string, string[]>;
    };

/**
 * Parse le champ `customAnswers` (JSON sérialisé par le formulaire) en un
 * tableau best-effort. La mutation Convex re-valide de façon autoritaire contre
 * `event.rsvpConfig` — ici on ne fait qu'un parsing défensif de la forme.
 */
function parseCustomAnswers(raw: FormDataEntryValue | null): CustomAnswer[] | undefined {
  if (typeof raw !== 'string' || raw.length === 0) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return undefined;
    const answers = parsed
      .filter(
        (a): a is { questionId: string; values: unknown[] } =>
          !!a &&
          typeof a === 'object' &&
          typeof (a as { questionId?: unknown }).questionId === 'string' &&
          Array.isArray((a as { values?: unknown }).values),
      )
      .map((a) => ({
        questionId: a.questionId,
        values: a.values.filter((v): v is string => typeof v === 'string'),
      }))
      .filter((a) => a.values.length > 0);
    return answers.length > 0 ? answers : undefined;
  } catch {
    return undefined;
  }
}

type MomentAnswerInput = { momentId: string; status: 'attending' | 'declined' | 'maybe' };

/** Parse best-effort le champ `momentAnswers` ; la mutation Convex re-valide. */
function parseMomentAnswers(raw: FormDataEntryValue | null): MomentAnswerInput[] | undefined {
  if (typeof raw !== 'string' || raw.length === 0) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return undefined;
    const answers = parsed.filter(
      (a): a is MomentAnswerInput =>
        !!a &&
        typeof a === 'object' &&
        typeof (a as { momentId?: unknown }).momentId === 'string' &&
        ['attending', 'declined', 'maybe'].includes((a as { status?: string }).status ?? ''),
    );
    return answers.length > 0 ? answers : undefined;
  } catch {
    return undefined;
  }
}

export async function submitRsvpAction(
  token: string,
  formData: FormData,
): Promise<RsvpActionResult> {
  const raw = {
    rsvpStatus: formData.get('rsvpStatus'),
    plusOnesNames: formData.getAll('plusOnesNames'),
    dietaryRestrictions: formData.get('dietaryRestrictions'),
    notes: formData.get('notes'),
  };

  const parsed = rsvpSubmitSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: 'INVALID_INPUT',
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    };
  }

  const customAnswers = parseCustomAnswers(formData.get('customAnswers'));
  const momentAnswers = parseMomentAnswers(formData.get('momentAnswers'));

  try {
    const convex = getConvexServerClient();
    await convex.mutation(convexApi.submitRsvp, {
      token,
      rsvpStatus: parsed.data.rsvpStatus,
      plusOnesNames: parsed.data.plusOnesNames.length > 0 ? parsed.data.plusOnesNames : undefined,
      dietaryRestrictions: parsed.data.dietaryRestrictions,
      notes: parsed.data.notes,
      ...(customAnswers ? { customAnswers } : {}),
      ...(momentAnswers ? { momentAnswers } : {}),
    });
    revalidatePath(`/i/${token}`);
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (message === 'INVITATION_NOT_FOUND') return { ok: false, error: 'INVITATION_NOT_FOUND' };
    if (message === 'EVENT_CLOSED') return { ok: false, error: 'EVENT_CLOSED' };
    if (message.includes('RSVP_DEADLINE_PASSED')) {
      return { ok: false, error: 'RSVP_DEADLINE_PASSED' };
    }
    if (message === 'PLUS_ONES_EXCEEDED') return { ok: false, error: 'PLUS_ONES_EXCEEDED' };
    if (message.includes('CUSTOM_ANSWER_REQUIRED')) {
      return { ok: false, error: 'CUSTOM_ANSWER_REQUIRED' };
    }
    if (message.includes('MOMENT_ANSWER_REQUIRED')) {
      return { ok: false, error: 'MOMENT_ANSWER_REQUIRED' };
    }
    if (message.includes('MOMENT_NOT_INVITED')) return { ok: false, error: 'MOMENT_NOT_INVITED' };
    return { ok: false, error: 'UNKNOWN' };
  }
}

type GuestbookActionResult =
  | { ok: true }
  | { ok: false; error: 'EMPTY_MESSAGE' | 'GUESTBOOK_DISABLED' | 'UNKNOWN' };

/** Dépose (ou modifie) le message de l'invité dans le livre d'or. Publié après validation du couple. */
export async function submitGuestbookAction(
  token: string,
  message: string,
): Promise<GuestbookActionResult> {
  try {
    const convex = getConvexServerClient();
    await convex.mutation(convexApi.submitGuestbookMessage, { token, message });
    revalidatePath(`/i/${token}`);
    return { ok: true };
  } catch (err) {
    const text = err instanceof Error ? err.message : '';
    if (text.includes('EMPTY_MESSAGE')) return { ok: false, error: 'EMPTY_MESSAGE' };
    if (text.includes('GUESTBOOK_DISABLED')) return { ok: false, error: 'GUESTBOOK_DISABLED' };
    return { ok: false, error: 'UNKNOWN' };
  }
}
