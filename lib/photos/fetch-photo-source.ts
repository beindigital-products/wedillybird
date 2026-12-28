/**
 * Récupère le fichier à servir pour le téléchargement d'une photo.
 *
 * Ordre : 1) l'original pleine résolution (`originalUrl`, `originals/`, conservé
 * avec la photo) ; 2) la copie de travail (`url`, `incoming/`, réduite à 2000 px
 * et supprimée par le bucket après 30 jours) ; 3) la variante `large` (2048 px,
 * `processed/`, conservée). Ainsi une photo reste téléchargeable tant que la
 * galerie existe, même si l'original n'a pas pu être envoyé (connexion faible)
 * ou si la photo date d'avant l'envoi des originaux.
 */

interface PhotoSourceInput {
  originalUrl?: string | null;
  url: string | null;
  variants?: { large?: string; medium?: string } | undefined;
  contentType: string;
}

interface PhotoSource {
  response: Response;
  contentType: string;
  /** `true` quand le fichier servi est la variante WebP et non l'envoi. */
  fromVariant: boolean;
}

export async function fetchPhotoSource(photo: PhotoSourceInput): Promise<PhotoSource | null> {
  if (photo.originalUrl) {
    const res = await safeFetch(photo.originalUrl);
    if (res) return { response: res, contentType: photo.contentType, fromVariant: false };
  }
  if (photo.url) {
    const res = await safeFetch(photo.url);
    if (res) return { response: res, contentType: photo.contentType, fromVariant: false };
  }
  const fallback = photo.variants?.large ?? photo.variants?.medium;
  if (fallback) {
    const res = await safeFetch(fallback);
    if (res) return { response: res, contentType: 'image/webp', fromVariant: true };
  }
  return null;
}

async function safeFetch(url: string): Promise<Response | null> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    return res.ok && res.body ? res : null;
  } catch {
    return null;
  }
}
