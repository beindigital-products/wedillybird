/**
 * Découpe d'une galerie en archives ZIP de taille raisonnable.
 *
 * Une route Vercel est limitée à 300 s, et le temps compte jusqu'à la fin du
 * téléchargement côté navigateur. Avec des originaux, 500 à 1 000 photos pèsent
 * plusieurs Go : un seul ZIP dépasserait la limite. On découpe en parties, par
 * ordre chronologique, avec un plafond de poids et de nombre de fichiers. Même
 * découpage côté serveur (route) et côté interface (liens), donc une seule règle.
 */

/**
 * Plafond de poids par partie : 100 Mo se télécharge en moins de 300 s dès
 * ~2,7 Mbit/s, soit une ADSL faible ou une connexion mobile moyenne.
 */
export const ZIP_PART_MAX_BYTES = 100 * 1024 * 1024;
/** Plafond de fichiers par partie (limite aussi la latence des lectures une à une). */
export const ZIP_PART_MAX_FILES = 60;

interface ZipPartItem {
  _id: string;
  createdAt: number;
  /** Poids du fichier servi : l'original s'il existe, sinon la copie de travail. */
  bytes: number;
}

/** Ordre stable : date croissante, puis identifiant. */
export function sortForZip<T extends { _id: string; createdAt: number }>(items: T[]): T[] {
  return [...items].sort((a, b) =>
    a.createdAt !== b.createdAt ? a.createdAt - b.createdAt : a._id < b._id ? -1 : 1,
  );
}

/** Découpe glouton ; une photo plus lourde que le plafond forme sa propre partie. */
export function splitIntoZipParts<T extends ZipPartItem>(items: T[]): T[][] {
  const parts: T[][] = [];
  let current: T[] = [];
  let bytes = 0;
  for (const item of sortForZip(items)) {
    if (
      current.length > 0 &&
      (current.length >= ZIP_PART_MAX_FILES || bytes + item.bytes > ZIP_PART_MAX_BYTES)
    ) {
      parts.push(current);
      current = [];
      bytes = 0;
    }
    current.push(item);
    bytes += item.bytes;
  }
  if (current.length > 0) parts.push(current);
  return parts;
}
