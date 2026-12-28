import 'server-only';
import { ConvexHttpClient } from 'convex/browser';
import type { FunctionReference } from 'convex/server';
import type { GenericId } from 'convex/values';
import { api } from '@/convex/_generated/api';
import { mintConvexJwt, hasConvexAuthKey } from '@/lib/auth/convex-jwt';
import { getSession } from '@/lib/auth/session';

let cachedClient: ConvexHttpClient | null = null;

function convexUrl(): string {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) {
    throw new Error('NEXT_PUBLIC_CONVEX_URL is not set');
  }
  return url;
}

/**
 * Client **anonyme**, partagé : à réserver aux appels qui n'agissent pour
 * personne — connexion (OTP, magic link), webhooks, crons, pages publiques.
 * N'y JAMAIS appeler `setAuth` : le client est partagé entre requêtes, une
 * identité posée ici fuirait vers la requête suivante.
 */
export function getConvexServerClient(): ConvexHttpClient {
  if (cachedClient) return cachedClient;
  cachedClient = new ConvexHttpClient(convexUrl());
  return cachedClient;
}

/** Surface d'appel commune au client HTTP et à la façade authentifiée. */
export type ConvexCaller = Pick<ConvexHttpClient, 'query' | 'mutation' | 'action'>;

/**
 * Nouveau client HTTP authentifié pour `userId` : jeton RS256 frais, instance
 * dédiée (jamais mise en cache, jamais partagée).
 *
 * Clé absente : repli ANONYME hors production (dev/E2E sans clé, tant que
 * Convex ignore encore l'identité) ; en production on jette plutôt que de
 * dégrader en silence.
 */
export async function createConvexClientForUser(userId: string): Promise<ConvexHttpClient> {
  const client = new ConvexHttpClient(convexUrl());
  if (!hasConvexAuthKey()) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('CONVEX_AUTH_PRIVATE_KEY is not set');
    }
    return client;
  }
  client.setAuth(await mintConvexJwt(userId));
  return client;
}

/**
 * Façade qui agit POUR L'UTILISATEUR CONNECTÉ. Synchrone (même usage que
 * `getConvexServerClient()` : `const convex = getAuthedConvexClient()`), mais
 * l'identité est résolue À CHAQUE APPEL : session cookie → JWT → nouveau
 * `ConvexHttpClient`. Aucun état conservé entre deux appels, donc aucun risque
 * de fuite d'identité même si la façade était stockée à tort au niveau module.
 * Sans session (ou hors requête : cron, webhook) l'appel part en anonyme.
 */
export function getAuthedConvexClient(): ConvexCaller {
  return lazyCaller(async () => {
    try {
      const session = await getSession();
      return session?.userId ?? null;
    } catch {
      // `cookies()` jette hors d'une requête (cron, script) : anonyme.
      return null;
    }
  });
}

/**
 * Comme {@link getAuthedConvexClient} pour une session déjà décodée (évite de
 * relire le cookie, et sert à `getActiveSession`, qui vérifie la session avant
 * de la déclarer valide).
 */
export function getConvexClientForSession(session: { userId: string }): ConvexCaller {
  return lazyCaller(async () => session.userId);
}

function lazyCaller(resolveUserId: () => Promise<string | null>): ConvexCaller {
  const clientFor = async (): Promise<ConvexHttpClient> => {
    const userId = await resolveUserId();
    return userId ? createConvexClientForUser(userId) : new ConvexHttpClient(convexUrl());
  };
  // Les surcharges génériques de `ConvexHttpClient` ne se laissent pas
  // retranscrire à la main : on délègue en `unknown`, la façade garde le type
  // public exact via l'assertion finale.
  type Loose = (ref: unknown, ...args: unknown[]) => Promise<unknown>;
  const delegate =
    (method: 'query' | 'mutation' | 'action'): Loose =>
    async (ref, ...args) => {
      const client = await clientFor();
      return (client[method] as Loose).call(client, ref, ...args);
    };
  return {
    query: delegate('query'),
    mutation: delegate('mutation'),
    action: delegate('action'),
  } as unknown as ConvexCaller;
}

/**
 * Élargit récursivement les `Id<"table">` (branded strings Convex) en `string`
 * nu **uniquement dans le type des arguments**. Côté serveur Next, les
 * identifiants circulent en `string` (session, params de route, corps de
 * requête) : on ne suit pas le branding `Id` sur le client. À l'exécution un
 * `Id` EST un `string`, donc c'est neutre pour le runtime (le
 * `ConvexHttpClient` sérialise à l'identique) ; ça ne relâche que la contrainte
 * de branding à la frontière d'appel, pas les vrais types (union de littéraux,
 * objets, etc.), qui restent dérivés du code Convex.
 */
type DeBrandIds<T> =
  T extends GenericId<string>
    ? string
    : T extends (infer U)[]
      ? DeBrandIds<U>[]
      : T extends object
        ? { [K in keyof T]: DeBrandIds<T[K]> }
        : T;

/**
 * Applique {@link DeBrandIds} au type des arguments d'une référence de fonction
 * générée, en conservant type/visibilité/retour intacts.
 */
type WithStringIdArgs<Ref> =
  Ref extends FunctionReference<infer Type, infer Vis, infer Args, infer Ret, infer Comp>
    ? FunctionReference<Type, Vis, DeBrandIds<Args>, Ret, Comp>
    : Ref;

type FacadeOf<T> = { [K in keyof T]: WithStringIdArgs<T[K]> };

/**
 * Miroir « façade » des fonctions Convex publiques appelées côté serveur.
 *
 * Chaque nom convivial pointe désormais directement sur la référence générée
 * (`convex/_generated/api.ts`) au lieu d'un `makeFunctionReference` tapé à la
 * main : les types d'arguments et de retour sont donc dérivés du vrai code
 * Convex. Un renommage ou un changement de signature côté `convex/` casse
 * maintenant le typecheck (au lieu d'échouer silencieusement au runtime).
 *
 * Seul assouplissement : les arguments `Id<"table">` sont exposés en `string`
 * (cf. {@link DeBrandIds}), car les call-sites serveur passent des `string`
 * bruts ; c'est neutre à l'exécution.
 */
const rawConvexApi = {
  requestOtp: api.auth.requestOtp,
  verifyOtp: api.auth.verifyOtp,
  requestMagicLink: api.auth.requestMagicLink,
  verifyMagicLink: api.auth.verifyMagicLink,
  currentUser: api.auth.currentUser,
  completeOnboarding: api.users.completeOnboarding,
  userByPhone: api.auth.userByPhone,
  createEvent: api.events.create,
  smsApplyStatusWebhook: api.smsDeliveries.applyStatusWebhook,
  deliveryForEvent: api.smsDeliveries.deliveryForEvent,
  publishEvent: api.events.publish,
  unpublishEvent: api.events.unpublish,
  orgPublishQuotaStatus: api.events.orgPublishQuotaStatus,

  // --- Plan de table / seating (feature Premium + Pro) ---
  createTable: api.seating.createTable,
  updateTable: api.seating.updateTable,
  deleteTable: api.seating.deleteTable,
  assignSeat: api.seating.assignSeat,
  autoAssignGuests: api.seating.autoAssignGuests,
  getSeatingPlan: api.seating.getSeatingPlan,
  listEventsByOwner: api.events.listByOwner,
  updateEventMessagingConfig: api.events.updateMessagingConfig,
  updateRsvpConfig: api.events.updateRsvpConfig,
  updateEvent: api.events.update,
  reconcileEventMaxGuests: api.events.reconcileMaxGuests,
  getEventById: api.events.getById,
  setFaceSearchEnabled: api.events.setFaceSearchEnabled,

  // ---- Espace couple (mariages d'agence) ----
  linkCouple: api.events.linkCouple,
  unlinkCouple: api.events.unlinkCouple,
  coupleLinks: api.events.coupleLinks,
  coupleOverview: api.events.coupleOverview,
  listMineAsCouple: api.events.listMineAsCouple,
  addGuest: api.guests.add,
  addGuests: api.guests.addMany,
  updateGuest: api.guests.update,
  setGuestMoments: api.guests.setMoments,
  updateEventMoments: api.events.updateMoments,
  removeGuest: api.guests.remove,
  listGuestsByEvent: api.guests.listByEvent,
  countGuestsByEvent: api.guests.countByEvent,
  getGuestByToken: api.guests.getByToken,
  submitRsvp: api.rsvps.submit,
  submitGuestbookMessage: api.guestbook.submit,
  listGuestbook: api.guestbook.listForEvent,
  moderateGuestbook: api.guestbook.moderate,
  listGuestsForCheckIn: api.guests.listForCheckIn,
  checkInByToken: api.guests.checkInByToken,
  undoCheckIn: api.guests.undoCheckIn,
  createOwnerS3UploadUrl: api.photosActions.createOwnerS3UploadUrl,
  createGuestS3UploadUrl: api.photosActions.createGuestS3UploadUrl,
  confirmOwnerUpload: api.photos.confirmOwnerUpload,
  confirmGuestUpload: api.photos.confirmGuestUpload,
  listPhotosForOwner: api.photos.listForOwner,
  listApprovedPhotosForGuest: api.photos.listApprovedForGuest,
  moderatePhoto: api.photos.moderate,
  removePhoto: api.photos.remove,
  searchPhotosByFace: api.photos.searchPhotosByFace,
  archiveEvent: api.events.archive,
  recordPaymentIntent: api.payments.recordIntent,
  findPaymentBySession: api.payments.findBySession,
  markPaymentSucceeded: api.payments.markSucceeded,
  markPaymentFailed: api.payments.markFailed,
  markPaymentRefundedByWebhook: api.payments.markRefundedByWebhook,
  listPaymentsByEvent: api.payments.listByEvent,
  guestAlertStatus: api.guestAlerts.status,
  sendGuestAlert: api.guestAlertActions.send,
  selfRefundInfo: api.payments.selfRefundInfo,
  prepareSelfRefund: api.payments.prepareSelfRefund,
  completeSelfRefund: api.payments.completeSelfRefund,
  // ---- Observabilité T2 (health-check, cron réconciliation, monitor entitlement) ----
  verifyWebhookSecretHealth: api.health.probeWebhookBridge,
  listStalePendingPayments: api.payments.listStalePending,
  scanOrphanedEntitlements: api.payments.scanOrphanedEntitlements,
  getPaymentForInvoice: api.paymentsInvoice.getForInvoice,
  createOrganization: api.organizations.create,
  myOrganization: api.organizations.myOrganization,
  billingContext: api.organizations.billingContext,
  updateNotificationPrefs: api.organizations.updateNotificationPrefs,
  updateMessagingDefaults: api.organizations.updateMessagingDefaults,
  updateWhiteLabel: api.organizations.updateWhiteLabel,
  setPaymentsSettings: api.organizations.setPaymentsSettings,
  proCockpit: api.pro.cockpit,

  // ---- CRM clients (Business+) ----
  clientsListByOrg: api.clients.listByOrg,
  clientNotesByClient: api.clients.notesByClient,
  createClient: api.clients.create,
  updateClient: api.clients.update,
  addClientNote: api.clients.addClientNote,
  updateClientStage: api.clients.updateStage,
  removeClient: api.clients.remove,
  convertClientToWedding: api.clients.convertToWedding,

  // ---- Budget (lecture tous tiers, édition Business+) ----
  budgetListByEvent: api.budget.listByEvent,
  createBudgetLine: api.budget.createLine,
  updateBudgetLine: api.budget.updateLine,
  removeBudgetLine: api.budget.removeLine,
  setBudgetEnvelope: api.budget.setEnvelope,
  addBudgetPayment: api.budget.addPayment,
  removeBudgetPayment: api.budget.removePayment,
  generateBudgetProofUploadUrl: api.budget.generateProofUploadUrl,
  createBudgetOnlinePaymentIntent: api.budget.createOnlinePaymentIntent,
  attachBudgetOnlineSession: api.budget.attachOnlineSession,
  markBudgetOnlinePaymentSucceeded: api.budget.markOnlinePaymentSucceeded,
  markBudgetOnlinePaymentFailed: api.budget.markOnlinePaymentFailed,

  // ---- Liens de paiement génériques (facture / libre) ----
  createPaymentLinkIntent: api.paymentLinks.createIntent,
  attachPaymentLinkSession: api.paymentLinks.attachSession,
  removePaymentLink: api.paymentLinks.remove,
  markPaymentLinkSucceeded: api.paymentLinks.markSucceeded,
  markPaymentLinkFailed: api.paymentLinks.markFailed,
  listPaymentLinks: api.paymentLinks.listByOrg,
  listPaymentLinksForEvent: api.paymentLinks.listForEvent,

  // ---- Rétroplanning (tous tiers) ----
  planningListByEvent: api.planning.listByEvent,
  createPlanningTask: api.planning.createTask,
  createPlanningTasks: api.planning.createTasks,
  togglePlanningTask: api.planning.toggleTask,
  setPlanningTaskStatus: api.planning.setTaskStatus,
  setPlanningSubtasks: api.planning.setSubtasks,
  updatePlanningTask: api.planning.updateTask,
  removePlanningTask: api.planning.removeTask,
  planningListTemplates: api.planning.listTemplates,
  planningSaveTemplateFromEvent: api.planning.saveTemplateFromEvent,
  planningApplyTemplate: api.planning.applyTemplate,
  planningDeleteTemplate: api.planning.deleteTemplate,

  // ---- Prestataires (annuaire, tous tiers ; Starter ≤ 25) ----
  vendorsListByOrg: api.vendors.listByOrg,
  createVendor: api.vendors.create,
  updateVendor: api.vendors.update,
  removeVendor: api.vendors.remove,
  vendorListEngagementsByOrg: api.vendors.listEngagementsByOrg,
  vendorAttach: api.vendors.attachVendor,
  vendorSetEngagementStatus: api.vendors.setEngagementStatus,
  vendorDetach: api.vendors.detachVendor,

  // ---- Analytics consolidé (Agency) ----
  proAnalytics: api.analytics.consolidated,
  findOrgBySlug: api.organizations.findBySlug,
  findPublicEventBySlug: api.events.findPublicEventBySlug,
  updateOrgBranding: api.organizations.updateBranding,
  generateOrgLogoUploadUrl: api.organizations.generateLogoUploadUrl,
  setOrgLogo: api.organizations.setLogo,
  clearOrgLogo: api.organizations.clearLogo,
  orgConnectStatus: api.organizations.connectStatus,
  setConnectAccount: api.organizations.setConnectAccount,
  updateConnectStatus: api.organizations.updateConnectStatus,
  disconnectStripeAccount: api.organizations.disconnectStripeAccount,
  getOrganization: api.organizations.getById,
  listOrgEvents: api.organizations.listEvents,
  listOrgMembers: api.organizations.listMembers,
  transferOrgOwnership: api.organizations.transferOwnership,
  deleteOrganization: api.organizations.deleteOrganization,
  inviteOrgMember: api.organizations.invite,
  acceptOrgInvite: api.organizations.acceptInvite,
  orgInviteStatus: api.organizations.inviteStatus,
  revokeOrgMembership: api.organizations.revokeMembership,
  updateMemberRole: api.organizations.updateMemberRole,
  cancelOrgInvite: api.organizations.cancelInvite,
  resendOrgInvite: api.organizations.resendInvite,
  reactivateOrgMember: api.organizations.reactivateMember,

  // Public webhook bridge (validates `CONVEX_WEBHOOK_SECRET`). La mutation
  // sous-jacente `organizations:updateSubscription` est passée en
  // `internalMutation` pour fix F-01 (audit avril 2026) — on ne peut plus
  // l'appeler depuis le client.
  updateOrgSubscriptionFromWebhook: api.organizations.updateSubscriptionFromWebhook,
  cancelOrgSubscriptionByStripeId: api.organizations.cancelSubscriptionByStripeId,
  markPaygPurchase: api.paygPurchases.markPurchase,
  revokePaygPurchaseBySession: api.paygPurchases.revokeBySession,
  markProGuestPurchase: api.proGuestPurchases.markPurchase,
  proGuestCheckoutContext: api.proGuestPurchases.checkoutContext,
  getPaygCreditsByOrganization: api.paygPurchases.getCreditsByOrganization,
  listPaygPurchasesByOrganization: api.paygPurchases.listByOrganization,
  getUserById: api.users.getById,
  newsletterSubscribe: api.newsletter.subscribe,
  consumePublicSendQuota: api.newsletter.consumePublicSendQuota,
  newsletterUnsubscribe: api.newsletter.unsubscribe,
  newsletterListCampaigns: api.newsletter.listCampaigns,
  newsletterSendCampaign: api.emailActions.sendNewsletterCampaign,
  broadcastInvitations: api.invitationActions.broadcast,
  requestLinkPhone: api.auth.requestLinkPhone,
  verifyLinkPhone: api.auth.verifyLinkPhone,
  requestLinkEmail: api.auth.requestLinkEmail,
  verifyLinkEmail: api.auth.verifyLinkEmail,

  // ---- WhatsApp custom templates ----
  createWhatsappTemplate: api.whatsappTemplates.create,
  updateWhatsappTemplateDraft: api.whatsappTemplates.updateDraft,
  submitWhatsappTemplateToMeta: api.whatsappTemplates.submitToMeta,
  listWhatsappTemplatesByEvent: api.whatsappTemplates.listByEvent,
  applyWhatsappTemplateWebhook: api.whatsappTemplates.applyWebhookStatusUpdate,
  applyWhatsappOptOut: api.guests.applyWhatsappOptOut,

  // ---- Admin dashboard ----
  adminDashboardKpi: api.admin.dashboardKpi,
  adminListUsers: api.admin.listUsers,
  adminListAllEvents: api.admin.listAllEvents,
  adminListAllPayments: api.admin.listAllPayments,
  adminListAllOrganizations: api.admin.listAllOrganizations,
  adminListPendingPhotos: api.admin.listPendingPhotos,
  adminListAllWhatsappTemplates: api.admin.listAllWhatsappTemplates,
  adminListNewsletterSubscribers: api.admin.listNewsletterSubscribers,
  adminListAuditLog: api.admin.listAuditLog,
  adminSuspendUser: api.admin.suspendUser,
  adminUnsuspendUser: api.admin.unsuspendUser,
  adminChangeUserRole: api.admin.changeUserRole,
  adminUserDeletionPreview: api.admin.userDeletionPreview,
  adminDeleteUser: api.admin.deleteUser,
  adminUpdateEventStatus: api.admin.updateEventStatus,
  adminGrantEventPlan: api.admin.grantEventPlan,
  adminRevokeEventPlan: api.admin.revokeEventPlan,
  adminModeratePhoto: api.admin.adminModeratePhoto,
  adminDeleteEvent: api.admin.deleteEvent,
  adminGetPaymentRefundInfo: api.admin.getPaymentRefundInfo,
  adminMarkPaymentRefunded: api.admin.markPaymentRefunded,
  adminGetOrgSubscriptionInfo: api.admin.getOrgSubscriptionInfo,
  adminMarkSubscriptionCanceled: api.admin.markSubscriptionCanceled,
  adminMarkSubscriptionReactivated: api.admin.markSubscriptionReactivated,
  adminLogAction: api.admin.logAction,
  adminPlatformAnalytics: api.admin.platformAnalytics,

  // ----- Devis & Factures (module Finances) -----
  quotesListByOrg: api.quotes.listByOrg,
  quotesGetById: api.quotes.getById,
  quotesCreate: api.quotes.create,
  quotesUpdate: api.quotes.update,
  quotesUpdateStatus: api.quotes.updateStatus,
  quotesRecordSchedulePayment: api.quotes.recordSchedulePayment,
  quotesConvertToInvoice: api.quotes.convertToInvoice,
  quotesRemove: api.quotes.remove,

  // ----- Paiements agence (module Finances) -----
  paymentsOverview: api.payments.overview,

  // ----- Contrats (module Finances) -----
  contractsListByOrg: api.contracts.listByOrg,
  contractsGetById: api.contracts.getById,
  contractsCreate: api.contracts.create,
  contractsAdvance: api.contracts.advance,
  contractsUpdate: api.contracts.update,
  contractsSetStatus: api.contracts.setStatus,
  contractsRemove: api.contracts.remove,

  // --- Features #68 (affiliate / upsell HD / couple mon-mariage / photobook / bug reports) ---
  coupleSpaceBundle: api.coupleSpace.bundle,
  coupleAddVendor: api.coupleSpace.addVendor,
  coupleUpdateVendor: api.coupleSpace.updateVendor,
  coupleRemoveVendor: api.coupleSpace.removeVendor,
  coupleAddPayment: api.coupleSpace.addPayment,
  coupleSetPaymentPaid: api.coupleSpace.setPaymentPaid,
  coupleRemovePayment: api.coupleSpace.removePayment,
  coupleSetBudgetEnvelope: api.coupleSpace.setBudgetEnvelope,
  coupleEnsureDefaultPlanning: api.coupleSpace.ensureDefaultPlanning,
  coupleAddPhase: api.coupleSpace.addPhase,
  coupleAddTask: api.coupleSpace.addTask,
  coupleSetTaskStatus: api.coupleSpace.setTaskStatus,
  coupleRemoveTask: api.coupleSpace.removeTask,
  coupleSaveRoom: api.coupleSpace.saveRoom,
  coupleUpsertTable: api.coupleSpace.upsertTable,
  coupleRemoveTable: api.coupleSpace.removeTable,
  coupleAssignGuestTable: api.coupleSpace.assignGuestTable,
  coupleSetInvitationDesign: api.coupleSpace.setInvitationDesign,
  coupleSetCeremonySchedule: api.coupleSpace.setCeremonySchedule,
  setInvitationGallery: api.events.setInvitationGallery,
  setInvitationSections: api.events.setInvitationSections,
  createInvitationGalleryUploadUrl: api.invitationAudio.createInvitationGalleryUploadUrl,
  createInvitationMusicUploadUrl: api.invitationAudio.createInvitationMusicUploadUrl,
  createInvitationPhotoUploadUrl: api.invitationAudio.createInvitationPhotoUploadUrl,
  getAffiliateByCode: api.affiliate.getAffiliateByCode,
  createAffiliate: api.affiliate.createAffiliate,
  setAffiliateStatus: api.affiliate.setAffiliateStatus,
  deleteAffiliate: api.affiliate.deleteAffiliate,
  setAffiliateOwner: api.affiliate.setAffiliateOwner,
  setAffiliateContact: api.affiliate.setAffiliateContact,
  setAffiliateStripeCoupon: api.affiliate.setAffiliateStripeCoupon,
  getAffiliateForAdmin: api.affiliate.getAffiliateForAdmin,
  listAffiliates: api.affiliate.listAffiliates,
  listReferrals: api.affiliate.listReferrals,
  reserveCreditForCheckout: api.affiliate.reserveCreditForCheckout,
  releaseCreditReservation: api.affiliate.releaseCreditReservationMutation,
  referralForUser: api.affiliate.referralForUser,
  ensureReferralCode: api.affiliate.ensureReferralCode,
  markReferralPaid: api.affiliate.markReferralPaid,
  isPartner: api.affiliate.isPartner,
  partnerDashboard: api.affiliate.partnerDashboard,
  createPartnerInvite: api.partnerInvites.create,
  revokePartnerInvite: api.partnerInvites.revoke,
  sendPartnerInvite: api.emailActions.sendPartnerInvite,
  listPartnerInvites: api.partnerInvites.listForAdmin,
  getPartnerInviteByToken: api.partnerInvites.getByToken,
  redeemPartnerInvite: api.partnerInvites.redeem,
  requestPhotoBook: api.photoBooks.request,
  getPhotoBookOrder: api.photoBooks.getForEvent,
  applyPostEventUpsell: api.payments.applyPostEventUpsell,
  adminListPhotoBookOrders: api.admin.listPhotoBookOrders,
  adminUpdatePhotoBookStatus: api.admin.updatePhotoBookStatus,
  submitBugReport: api.bugReports.submitBugReport,
  listBugReports: api.bugReports.listBugReports,
  getBugReport: api.bugReports.getBugReport,
  updateBugReportStatus: api.bugReports.updateBugReportStatus,
} as const;

/**
 * Références générées telles quelles à l'exécution ; seuls les types des
 * arguments `Id` sont élargis en `string` à la frontière d'appel. Le cast est
 * une identité runtime (mêmes objets `FunctionReference`).
 */
export const convexApi = rawConvexApi as FacadeOf<typeof rawConvexApi>;
