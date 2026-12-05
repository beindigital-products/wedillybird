/**
 * Pages où le visiteur n'est PAS dans le parcours commercial : l'invitation
 * reçue par un invité (`/i/<jeton>`, y compris sous un sous-domaine
 * d'organisation) et l'aperçu côté couple (`/events/<id>/preview`). Y afficher
 * le pied de page marketing (newsletter, tarifs, devise, logo Stripe) casse
 * l'illusion de l'invitation (VIS-005 / INT-029).
 */
const INVITATION_PATH = /(^|\/)i\/[^/]+|\/events\/[^/]+\/preview(\/|$)/;

export function isInvitationPath(pathname: string): boolean {
  return INVITATION_PATH.test(pathname);
}

/**
 * Back-office agence (univers sombre « Linear-grade ») : `/pro/*` et `/admin/*`.
 * Les éléments posés au niveau du layout racine (bandeau cookies) sortent des
 * wrappers `data-theme` des shells et doivent relire ce thème eux-mêmes.
 */
export function isBackOfficePath(pathname: string): boolean {
  return /^\/(pro|admin)(\/|$)/.test(pathname);
}
