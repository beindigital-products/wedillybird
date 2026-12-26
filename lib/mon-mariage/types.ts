// Espace couple self-serve « /mon-mariage » — types du bundle Convex côté client.
// Miroir 1:1 du payload de `convex/coupleSpace.ts#bundle` (ids sérialisés en string).
// Les montants sont en CENTIMES dans la devise de l'event (`event.currency`).

import type { BudgetCurrency } from '@/lib/currency';
import type { StoredStationery } from '@/lib/invitation/stationery';
import type { InvitationSections } from '@/convex/lib/invitationSections';
import type {
  CouplePaymentKind,
  CoupleRoomElementKind,
  CoupleRoomFloor,
  CoupleTableShape,
  CoupleTaskStatus,
  CoupleVendorStatus,
} from '@/convex/lib/coupleModel';

export interface MmEvent {
  id: string;
  slug: string;
  title: string;
  coupleNames: { partnerA: string; partnerB: string };
  /** epoch ms */
  eventDate: number;
  timezone: string;
  currency: BudgetCurrency;
  budgetEnvelopeMinor: number | null;
  venue: { name: string; address: string; lat?: number; lng?: number } | null;
  status: 'draft' | 'active' | 'archived' | 'cancelled';
  planTier: 'essential' | 'signature' | 'premium' | null;
  pendingPlanTier: 'essential' | 'signature' | 'premium' | null;
  paidAt: number | null;
  /** Quota d'invitations du forfait (pas de personnes physiques). */
  maxGuests: number;
  galleryExpiresAt: number | null;
  hdUpsellPurchasedAt: number | null;
  /** Plan de table débloqué (Premium). */
  seatingUnlocked: boolean;
  /** Cinématique d'ouverture choisie (null = sceau, défaut). */
  invitationCinematic: string | null;
  /** Musique de l'invitation (résolue côté serveur) — null = silence. */
  invitationMusic: MmInvitationMusic | null;
  /** Photo du couple (URL résolue côté serveur) — null = pas de photo. */
  invitationPhoto: MmInvitationPhoto | null;
  /** Papeterie de la page invité (papier, encre, typo, initiales) — null = défaut. */
  invitationStationery: StoredStationery | null;
  /** Déroulé de la journée affiché sur l'invitation (vide = non renseigné). */
  ceremonySchedule: CeremonyStep[];
  /** Galerie photos du couple sur l'invitation (URL résolues côté serveur). */
  invitationGallery: MmGalleryPhoto[];
  /** Rubriques optionnelles de la page invité (null = aucune). */
  invitationSections: MmInvitationSections | null;
  /** Choix de cinématique + musique + photo débloqués (Premium). */
  cinematicUnlocked: boolean;
}

/** Une étape du déroulé de la journée (guest-facing). */
export interface CeremonyStep {
  time: string;
  title: string;
  note?: string;
}

export interface MmInvitationMusic {
  source: 'library' | 'custom';
  trackId?: string;
  title?: string;
  customUrl?: string;
}

export type MmInvitationSections = InvitationSections;

export interface MmInvitationPhoto {
  url: string;
  width?: number;
  height?: number;
}

/** Photo de galerie côté couple : porte la clé S3 (jamais exposée aux invités). */
export interface MmGalleryPhoto extends MmInvitationPhoto {
  s3Key: string;
}

export type MmRsvpStatus = 'pending' | 'attending' | 'declined' | 'maybe';

export interface MmGuest {
  id: string;
  fullName: string;
  phone: string | null;
  category: string | null;
  plusOnesAllowed: number;
  rsvpStatus: MmRsvpStatus;
  tableId: string | null;
}

export interface MmAttachment {
  name: string;
  kind: string;
}

export interface MmVendor {
  id: string;
  name: string;
  category: string;
  status: CoupleVendorStatus;
  amountMinor: number;
  paidMinor: number;
  contact: string | null;
  email: string | null;
  note: string | null;
  attachments: MmAttachment[];
}

export interface MmPayment {
  id: string;
  vendorId: string | null;
  vendorName: string;
  category: string;
  kind: CouplePaymentKind;
  /** epoch ms */
  dueDate: number;
  amountMinor: number;
  paidMinor: number;
  paidAt: number | null;
  attachments: MmAttachment[];
}

export interface MmTask {
  id: string;
  label: string | null;
  labelKey: string | null;
  status: CoupleTaskStatus;
  dueDate: number | null;
}

export interface MmPhase {
  id: string;
  label: string | null;
  labelKey: string | null;
  sub: string | null;
  subKey: string | null;
  order: number;
  tasks: MmTask[];
}

export interface MmRoomElement {
  id: string;
  kind: CoupleRoomElementKind;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  label?: string;
}

export interface MmRoom {
  name: string;
  widthM: number;
  lengthM: number;
  floor: CoupleRoomFloor;
  elements: MmRoomElement[];
}

export interface MmTable {
  id: string;
  name: string;
  capacity: number;
  shape: CoupleTableShape;
  /** Position en mètres (null = jamais posée sur le plan). */
  x: number | null;
  y: number | null;
  rotation: number;
  honor: boolean;
  notes: string | null;
}

export interface MmInvoice {
  id: string;
  kind: 'plan' | 'post_event_upsell';
  plan: 'essential' | 'signature' | 'premium' | null;
  amountMinor: number;
  currency: string;
  paidAt: number;
}

export interface MmUsage {
  invitations: number;
  storageBytes: number;
}

export interface MmReferral {
  /** Code de parrainage du couple (lien `?ref=CODE`) — null si pas encore créé. */
  code: string | null;
  /** Crédit disponible (récompenses vested), centimes dans la devise de l'event. */
  availableMinor: number;
}

export interface MmBundle {
  event: MmEvent;
  guests: MmGuest[];
  vendors: MmVendor[];
  payments: MmPayment[];
  phases: MmPhase[];
  room: MmRoom | null;
  tables: MmTable[];
  invoices: MmInvoice[];
  usage: MmUsage;
  referral: MmReferral;
}
