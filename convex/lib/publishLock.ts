/**
 * Délai de correction après publication (décision fondateur 2026-12-14).
 *
 * Une fois un mariage publié, le couple et la date restent modifiables
 * pendant 3 jours (le temps de corriger une coquille), puis ils sont figés.
 * Sans ce verrou, un mariage payé (crédit pro ou forfait couple) pourrait être
 * renommé et redaté pour servir à un autre mariage.
 *
 * Le point de départ est la PREMIÈRE publication : dépublier puis republier ne
 * rouvre pas le délai. Module pur, partagé par Convex et Next.
 */

export const PUBLISH_EDIT_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

interface PublishLockEvent {
  firstPublishedAt?: number;
  proCoverage?: { at: number };
}

/** Début du délai : première publication (ou, pour les mariages d'agence publiés avant ce champ, leur couverture). */
export function firstPublishedAtOf(ev: PublishLockEvent): number | null {
  return ev.firstPublishedAt ?? ev.proCoverage?.at ?? null;
}

/** Fin du délai de correction, ou `null` si le mariage n'a jamais été publié. */
export function identityEditableUntil(ev: PublishLockEvent): number | null {
  const start = firstPublishedAtOf(ev);
  return start === null ? null : start + PUBLISH_EDIT_WINDOW_MS;
}

/** `true` quand le couple, la date et le fuseau ne peuvent plus changer. */
export function identityLocked(ev: PublishLockEvent, now: number): boolean {
  const until = identityEditableUntil(ev);
  return until !== null && now > until;
}
