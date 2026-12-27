'use server';

import { getSession } from '@/lib/auth/session';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import { refundPlatformPayment } from '@/lib/payments/drivers/stripe';
import type {
  CouplePaymentKind,
  CoupleRoomFloor,
  CoupleTableShape,
  CoupleTaskStatus,
  CoupleVendorStatus,
} from '@/convex/lib/coupleModel';
import type { MmAttachment, MmRoomElement } from '@/lib/mon-mariage/types';

/**
 * Server actions de l'espace couple self-serve « /mon-mariage ». Mêmes
 * conventions que le seating agence : session → UNAUTHENTICATED, erreurs
 * Convex mappées sur des codes connus, résultat `{ ok }`. Les écrans font de
 * l'optimiste (état local mis à jour immédiatement, revert sur `ok: false`).
 */

type MmActionResult = { ok: true; id?: string } | { ok: false; error: string };

const KNOWN_ERRORS = [
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'EVENT_NOT_FOUND',
  'FEATURE_LOCKED',
  'VENDOR_NOT_FOUND',
  'VENDOR_MISMATCH',
  'PAYMENT_NOT_FOUND',
  'PAID_EXCEEDS_AMOUNT',
  'PHASE_NOT_FOUND',
  'TASK_NOT_FOUND',
  'TABLE_NOT_FOUND',
  'TOO_MANY_TABLES',
  'TOO_MANY_ELEMENTS',
  'INVALID_ROOM_SIZE',
  'INVALID_CAPACITY',
  'INVALID_CATEGORY',
  'INVALID_STATUS',
  'INVALID_LABEL',
  'INVITATION_LIMIT_REACHED',
  'INVALID_CINEMATIC',
  'INVALID_MUSIC_TRACK',
  'INVALID_MUSIC_KEY',
  'INVALID_CONTENT_TYPE',
] as const;

function mapError(err: unknown): { ok: false; error: string } {
  const message = err instanceof Error ? err.message : 'UNKNOWN';
  const hit = KNOWN_ERRORS.find((code) => message.includes(code));
  return { ok: false, error: hit ?? 'UNKNOWN' };
}

async function run<T extends { ok: boolean }>(fn: (userId: string) => Promise<T>) {
  const session = await getSession();
  if (!session) return { ok: false as const, error: 'UNAUTHENTICATED' };
  try {
    return await fn(session.userId);
  } catch (err) {
    return mapError(err);
  }
}

/* ============================ Remboursement (CGU : 100 % sous 7 j si non envoyé) ============================ */

type SelfRefundInfo =
  | { ok: true; eligible: true; deadline: number; amountMinor: number; currency: string }
  | { ok: true; eligible: false; reason: string }
  | { ok: false; error: string };

export async function mmSelfRefundInfoAction(eventId: string): Promise<SelfRefundInfo> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };
  try {
    const info = await getAuthedConvexClient().query(convexApi.selfRefundInfo, { eventId });
    return { ok: true, ...info };
  } catch (err) {
    return mapError(err);
  }
}

/**
 * Rembourse intégralement le forfait si la règle publiée est respectée
 * (contrôlée côté Convex avant ET après l'appel Stripe), puis repasse
 * l'événement en brouillon non payé.
 */
export async function mmRequestRefundAction(eventId: string): Promise<MmActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };
  try {
    const convex = getAuthedConvexClient();
    const prep = await convex.query(convexApi.prepareSelfRefund, { eventId });
    let stripeRefundId: string | undefined;
    if (prep.provider === 'stripe') {
      const remaining = prep.amountMinor - prep.alreadyRefundedMinor;
      if (remaining <= 0) return { ok: false, error: 'NOT_REFUNDABLE' };
      const res = await refundPlatformPayment(prep.providerSessionId);
      stripeRefundId = res.id;
    }
    const webhookSecret = process.env.CONVEX_WEBHOOK_SECRET;
    if (!webhookSecret) return { ok: false, error: 'UNKNOWN' };
    await convex.mutation(convexApi.completeSelfRefund, {
      webhookSecret,
      userId: session.userId,
      eventId,
      stripeRefundId,
    });
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    const hit = ['WINDOW_EXPIRED', 'INVITATIONS_SENT', 'NOT_REFUNDABLE', 'NO_PAYMENT'].find((c) =>
      message.includes(c),
    );
    return hit ? { ok: false, error: hit } : mapError(err);
  }
}

/* ============================ Bundle (refetch client) ============================ */

export async function mmRefreshBundleAction(): Promise<
  | { ok: true; bundle: import('@/lib/mon-mariage/types').MmBundle | null }
  | { ok: false; error: string }
> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };
  try {
    const convex = getAuthedConvexClient();
    const bundle = await convex.query(convexApi.coupleSpaceBundle, {});
    return { ok: true, bundle };
  } catch (err) {
    return mapError(err);
  }
}

/* ============================ Invités (dashboard) ============================ */

export async function mmAddGuestAction(
  eventId: string,
  input: { fullName: string; phone?: string; category?: string; plusOnesAllowed: number },
): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    const res = await convex.mutation(convexApi.addGuest, {
      eventId,
      fullName: input.fullName,
      ...(input.phone ? { phone: input.phone } : {}),
      ...(input.category ? { category: input.category } : {}),
      plusOnesAllowed: input.plusOnesAllowed,
    });
    return { ok: true as const, id: res.id };
  });
}

/* ============================ Prestataires ============================ */

interface MmVendorInput {
  name: string;
  category: string;
  status: CoupleVendorStatus;
  amountMinor: number;
  paidMinor: number;
  contact?: string;
  email?: string;
  note?: string;
  attachments?: MmAttachment[];
}

export async function mmAddVendorAction(
  eventId: string,
  input: MmVendorInput,
): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    const id = await convex.mutation(convexApi.coupleAddVendor, {
      eventId,
      ...input,
    });
    return { ok: true as const, id };
  });
}

export async function mmUpdateVendorAction(
  vendorId: string,
  input: Partial<MmVendorInput>,
): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    await convex.mutation(convexApi.coupleUpdateVendor, {
      vendorId,
      ...input,
    });
    return { ok: true as const };
  });
}

export async function mmRemoveVendorAction(vendorId: string): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    await convex.mutation(convexApi.coupleRemoveVendor, { vendorId });
    return { ok: true as const };
  });
}

/* ============================ Échéancier & budget ============================ */

export async function mmAddPaymentAction(
  eventId: string,
  input: {
    vendorId?: string;
    vendorName: string;
    category: string;
    kind: CouplePaymentKind;
    dueDate: number;
    amountMinor: number;
  },
): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    const id = await convex.mutation(convexApi.coupleAddPayment, {
      eventId,
      ...input,
    });
    return { ok: true as const, id };
  });
}

export async function mmSetPaymentPaidAction(
  paymentId: string,
  input: { paidMinor: number; paidAt?: number; attachments?: MmAttachment[] },
): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    await convex.mutation(convexApi.coupleSetPaymentPaid, {
      paymentId,
      ...input,
    });
    return { ok: true as const };
  });
}

export async function mmRemovePaymentAction(paymentId: string): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    await convex.mutation(convexApi.coupleRemovePayment, { paymentId });
    return { ok: true as const };
  });
}

export async function mmSetBudgetEnvelopeAction(
  eventId: string,
  budgetEnvelopeMinor: number,
): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    await convex.mutation(convexApi.coupleSetBudgetEnvelope, {
      eventId,
      budgetEnvelopeMinor,
    });
    return { ok: true as const };
  });
}

/* ============================ Rétroplanning ============================ */

export async function mmEnsurePlanningAction(eventId: string): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    await convex.mutation(convexApi.coupleEnsureDefaultPlanning, {
      eventId,
    });
    return { ok: true as const };
  });
}

export async function mmAddPhaseAction(
  eventId: string,
  input: { label: string; sub?: string },
): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    const id = await convex.mutation(convexApi.coupleAddPhase, {
      eventId,
      ...input,
    });
    return { ok: true as const, id };
  });
}

export async function mmAddTaskAction(
  phaseId: string,
  input: { label: string; dueDate?: number },
): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    const id = await convex.mutation(convexApi.coupleAddTask, {
      phaseId,
      ...input,
    });
    return { ok: true as const, id };
  });
}

export async function mmSetTaskStatusAction(
  taskId: string,
  status: CoupleTaskStatus,
): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    await convex.mutation(convexApi.coupleSetTaskStatus, {
      taskId,
      status,
    });
    return { ok: true as const };
  });
}

export async function mmRemoveTaskAction(taskId: string): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    await convex.mutation(convexApi.coupleRemoveTask, { taskId });
    return { ok: true as const };
  });
}

/* ============================ Plan de table ============================ */

export async function mmSaveRoomAction(
  eventId: string,
  input: {
    name: string;
    widthM: number;
    lengthM: number;
    floor: CoupleRoomFloor;
    elements: MmRoomElement[];
  },
): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    await convex.mutation(convexApi.coupleSaveRoom, {
      eventId,
      ...input,
    });
    return { ok: true as const };
  });
}

export async function mmUpsertTableAction(
  eventId: string,
  input: {
    tableId?: string;
    name: string;
    shape: CoupleTableShape;
    capacity: number;
    x: number;
    y: number;
    rotation: number;
    honor?: boolean;
    notes?: string;
  },
): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    const id = await convex.mutation(convexApi.coupleUpsertTable, {
      eventId,
      ...input,
    });
    return { ok: true as const, id };
  });
}

export async function mmRemoveTableAction(tableId: string): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    await convex.mutation(convexApi.coupleRemoveTable, { tableId });
    return { ok: true as const };
  });
}

export async function mmAssignGuestTableAction(
  guestId: string,
  tableId: string | null,
): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    await convex.mutation(convexApi.coupleAssignGuestTable, {
      guestId,
      tableId,
    });
    return { ok: true as const };
  });
}

/* ============== Invitation (cinématique + musique + photo) ============== */

export async function mmSetInvitationDesignAction(input: {
  eventId: string;
  cinematic?: string;
  music?: { source: 'library' | 'custom'; trackId?: string; s3Key?: string; title?: string };
  clearMusic?: boolean;
  photo?: { s3Key: string; width?: number; height?: number };
  clearPhoto?: boolean;
  stationery?: { paper?: string; ink?: string; type?: string; initials?: string };
}): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    await convex.mutation(convexApi.coupleSetInvitationDesign, {
      eventId: input.eventId,
      cinematic: input.cinematic,
      music: input.music,
      clearMusic: input.clearMusic,
      photo: input.photo,
      clearPhoto: input.clearPhoto,
      stationery: input.stationery,
    });
    return { ok: true as const };
  });
}

/** Déroulé de la journée (planning de cérémonie) affiché sur l'invitation. */
export async function mmSetCeremonyScheduleAction(input: {
  eventId: string;
  schedule: Array<{ time: string; title: string; note?: string }>;
}): Promise<MmActionResult> {
  return run(async () => {
    const convex = getAuthedConvexClient();
    await convex.mutation(convexApi.coupleSetCeremonySchedule, {
      eventId: input.eventId,
      schedule: input.schedule,
    });
    return { ok: true as const };
  });
}

/** Presigned PUT S3 pour la musique personnalisée (≤ 10 Mo, audio/*). */
export async function mmCreateMusicUploadUrlAction(input: {
  eventId: string;
  contentType: string;
}): Promise<{ ok: true; uploadUrl: string; s3Key: string } | { ok: false; error: string }> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };
  try {
    const convex = getAuthedConvexClient();
    const res = await convex.action(convexApi.createInvitationMusicUploadUrl, {
      eventId: input.eventId,
      contentType: input.contentType,
    });
    return { ok: true, ...res };
  } catch (err) {
    return mapError(err);
  }
}

/** Presigned PUT S3 pour la photo du couple (JPEG/PNG/WebP, compressée client). */
export async function mmCreateInvitationPhotoUploadUrlAction(input: {
  eventId: string;
  contentType: string;
}): Promise<{ ok: true; uploadUrl: string; s3Key: string } | { ok: false; error: string }> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'UNAUTHENTICATED' };
  try {
    const convex = getAuthedConvexClient();
    const res = await convex.action(convexApi.createInvitationPhotoUploadUrl, {
      eventId: input.eventId,
      contentType: input.contentType,
    });
    return { ok: true, ...res };
  } catch (err) {
    return mapError(err);
  }
}
