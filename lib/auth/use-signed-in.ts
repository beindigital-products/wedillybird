'use client';

import { useEffect, useState } from 'react';

/**
 * L'utilisateur a-t-il une session ? Lecture côté client de
 * `/api/auth/session-state` pour que les en-têtes des pages marketing restent
 * statiques (INT-021). Rend `false` côté serveur et avant la réponse : un
 * visiteur anonyme (cas courant) ne voit donc aucun changement ; un utilisateur
 * connecté voit disparaître « Se connecter » dès que la réponse arrive.
 * Une seule requête par chargement de page, partagée entre les composants.
 */
let pending: Promise<boolean> | null = null;

function fetchSignedIn(): Promise<boolean> {
  pending ??= fetch('/api/auth/session-state', { credentials: 'same-origin', cache: 'no-store' })
    .then((res) => (res.ok ? (res.json() as Promise<{ authenticated?: boolean }>) : null))
    .then((body) => body?.authenticated === true)
    .catch(() => false);
  return pending;
}

/** Réinitialise le cache (tests). */
export function resetSignedInCache(): void {
  pending = null;
}

export function useSignedIn(enabled = true): boolean {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void fetchSignedIn().then((value) => {
      if (active) setSignedIn(value);
    });
    return () => {
      active = false;
    };
  }, [enabled]);
  return signedIn;
}
