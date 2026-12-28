'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { addGuestSchema, updateGuestSchema } from '@/lib/validators/guests';
import { GUEST_IMPORT_MAX } from '@/lib/guests/csv';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import { getSession } from '@/lib/auth/session';

export type GuestActionResult =
  | { ok: true; id?: string; qrCodeToken?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

function rawFromForm(fd: FormData, key: string): string | undefined {
  const v = fd.get(key);
  if (typeof v !== 'string') return undefined;
  const trimmed = v.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export async function addGuestAction(
  eventId: string,
  formData: FormData,
): Promise<GuestActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };

  const parsed = addGuestSchema.safeParse({
    fullName: rawFromForm(formData, 'fullName'),
    phone: rawFromForm(formData, 'phone'),
    email: rawFromForm(formData, 'email'),
    category: rawFromForm(formData, 'category'),
    plusOnesAllowed: rawFromForm(formData, 'plusOnesAllowed') ?? '0',
    notes: rawFromForm(formData, 'notes'),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: 'INVALID_INPUT',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const convex = getAuthedConvexClient();
  let created: { id: string; qrCodeToken: string };
  try {
    created = await convex.mutation(convexApi.addGuest, {
      eventId,
      fullName: parsed.data.fullName,
      plusOnesAllowed: parsed.data.plusOnesAllowed,
      ...(parsed.data.phone ? { phone: parsed.data.phone } : {}),
      ...(parsed.data.email ? { email: parsed.data.email } : {}),
      ...(parsed.data.category ? { category: parsed.data.category } : {}),
      ...(parsed.data.notes ? { notes: parsed.data.notes } : {}),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (message.includes('INVITATION_LIMIT_REACHED')) {
      return { ok: false, error: 'INVITATION_LIMIT_REACHED' };
    }
    if (message.includes('DUPLICATE_GUEST')) {
      return { ok: false, error: 'DUPLICATE_GUEST' };
    }
    return { ok: false, error: message };
  }

  revalidatePath(`/events/${eventId}/guests`);
  return { ok: true, id: created.id, qrCodeToken: created.qrCodeToken };
}

type ImportGuestsResult = { ok: true; created: number } | { ok: false; error: string };

const importGuestsSchema = z.array(addGuestSchema).min(1).max(GUEST_IMPORT_MAX);

/**
 * Import en lot d'invités (CSV). Les lignes sont re-validées ici avec le même
 * schéma que le formulaire d'ajout : le navigateur n'est pas une frontière de
 * confiance. Tout ou rien — un quota dépassé n'insère aucune ligne.
 */
export async function importGuestsAction(
  eventId: string,
  guests: unknown,
): Promise<ImportGuestsResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };

  const parsed = importGuestsSchema.safeParse(guests);
  if (!parsed.success) return { ok: false, error: 'INVALID_INPUT' };

  const convex = getAuthedConvexClient();
  try {
    const res = await convex.mutation(convexApi.addGuests, {
      eventId,
      guests: parsed.data.map((g) => ({
        fullName: g.fullName,
        plusOnesAllowed: g.plusOnesAllowed,
        ...(g.phone ? { phone: g.phone } : {}),
        ...(g.email ? { email: g.email } : {}),
        ...(g.category ? { category: g.category } : {}),
        ...(g.notes ? { notes: g.notes } : {}),
      })),
    });
    revalidatePath(`/events/${eventId}/guests`);
    return { ok: true, created: res.created };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'UNKNOWN';
    if (message.includes('INVITATION_LIMIT_REACHED')) {
      return { ok: false, error: 'INVITATION_LIMIT_REACHED' };
    }
    return { ok: false, error: message };
  }
}

export async function updateGuestAction(
  guestId: string,
  eventId: string,
  formData: FormData,
): Promise<GuestActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };

  const parsed = updateGuestSchema.safeParse({
    fullName: rawFromForm(formData, 'fullName'),
    phone: rawFromForm(formData, 'phone'),
    email: rawFromForm(formData, 'email'),
    category: rawFromForm(formData, 'category'),
    plusOnesAllowed: rawFromForm(formData, 'plusOnesAllowed'),
    notes: rawFromForm(formData, 'notes'),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: 'INVALID_INPUT',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const convex = getAuthedConvexClient();
  try {
    await convex.mutation(convexApi.updateGuest, {
      guestId,
      ...(parsed.data.fullName !== undefined ? { fullName: parsed.data.fullName } : {}),
      // Champ présent mais vidé dans le formulaire = on efface la valeur (Convex
      // traite '' comme « effacer »).
      ...clearable('phone', parsed.data.phone, formData),
      ...clearable('email', parsed.data.email, formData),
      ...clearable('category', parsed.data.category, formData),
      ...(parsed.data.plusOnesAllowed !== undefined
        ? { plusOnesAllowed: parsed.data.plusOnesAllowed }
        : {}),
      ...clearable('notes', parsed.data.notes, formData),
    });
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'UNKNOWN' };
  }

  revalidatePath(`/events/${eventId}/guests`);
  return { ok: true };
}

function clearable(
  key: 'phone' | 'email' | 'category' | 'notes',
  value: string | undefined,
  fd: FormData,
): Record<string, string> {
  if (value !== undefined) return { [key]: value };
  return fd.has(key) ? { [key]: '' } : {};
}

/** Choisit les moments auxquels un ou plusieurs invités sont conviés. */
export async function setGuestMomentsAction(
  eventId: string,
  guestIds: string[],
  momentIds: string[],
): Promise<GuestActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };
  if (guestIds.length === 0 || momentIds.length === 0) return { ok: false, error: 'INVALID_INPUT' };

  const convex = getAuthedConvexClient();
  try {
    await convex.mutation(convexApi.setGuestMoments, { eventId, guestIds, momentIds });
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'UNKNOWN' };
  }
  revalidatePath(`/events/${eventId}/guests`);
  return { ok: true };
}

export async function removeGuestAction(
  guestId: string,
  eventId: string,
): Promise<GuestActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };

  const convex = getAuthedConvexClient();
  try {
    await convex.mutation(convexApi.removeGuest, {
      guestId,
    });
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'UNKNOWN' };
  }

  revalidatePath(`/events/${eventId}/guests`);
  return { ok: true };
}
