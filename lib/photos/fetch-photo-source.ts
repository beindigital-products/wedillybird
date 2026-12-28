/**
 * Récupère le fichier à servir pour le téléchargement d'une photo.
 *
 * Le fichier d'envoi (`url`, préfixe S3 `incoming/`) est supprimé par la règle
 * de cycle de vie du bucket après 30 jours, alors que la galerie est vendue 12
 * mois (5 ans avec l'archive HD). Les variantes WebP (`processed/`) restent.
 * On essaie donc l'envoi d'abord, puis la variante `large` (2048 px) en
 * secours, pour qu'une photo reste téléchargeable tant que la galerie existe.
 */

export interface PhotoSourceInput {
  url: string | null;
  variants?: { large?: string; medium?: string } | undefined;
  contentType: string;
}

export interface PhotoSource {
  response: Response;
  contentType: string;
  /** `true` quand le fichier servi est la variante WebP et non l'envoi. */
  fromVariant: boolean;
}

export async function fetchPhotoSource(photo: PhotoSourceInput): Promise<PhotoSource | null> {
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
