/**
 * Envoi facultatif de l'original d'une photo de galerie.
 *
 * La copie de travail (réduite à 2000 px) part en premier et suffit à publier
 * la photo. L'original part ensuite, sous `originals/`, puis est rattaché à la
 * photo. Sur une connexion faible cet envoi peut échouer ou dépasser le délai :
 * la photo reste alors en 2000 px et rien n'est bloqué pour l'invité.
 */

/** Plafond d'un original : miroir de `MAX_ORIGINAL_BYTES` dans `convex/photos.ts`. */
export const MAX_ORIGINAL_UPLOAD_BYTES = 30 * 1024 * 1024;

/** Délai maximum pour un original ; au-delà on abandonne et on garde la copie réduite. */
const ORIGINAL_UPLOAD_TIMEOUT_MS = 120_000;

type UrlResult = { ok: true; uploadUrl: string; s3Key: string } | { ok: false; error: string };

interface UploadOriginalInput {
  file: Blob;
  contentType: string;
  /** Clé S3 de la copie de travail déjà confirmée. */
  workingS3Key: string;
  getUploadUrl: () => Promise<UrlResult>;
  attach: (input: {
    s3Key: string;
    originalS3Key: string;
    sizeBytes: number;
  }) => Promise<{ ok: boolean }>;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/** `true` si l'original est envoyé ET rattaché ; `false` sinon (jamais d'exception). */
export async function uploadOriginalBestEffort(input: UploadOriginalInput): Promise<boolean> {
  const { file, contentType } = input;
  if (file.size <= 0 || file.size > MAX_ORIGINAL_UPLOAD_BYTES) return false;
  const doFetch = input.fetchImpl ?? fetch;

  try {
    const urlResult = await input.getUploadUrl();
    if (!urlResult.ok) return false;

    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      input.timeoutMs ?? ORIGINAL_UPLOAD_TIMEOUT_MS,
    );
    let response: Response;
    try {
      response = await doFetch(urlResult.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: file,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    if (!response.ok) return false;

    const attached = await input.attach({
      s3Key: input.workingS3Key,
      originalS3Key: urlResult.s3Key,
      sizeBytes: file.size,
    });
    return attached.ok;
  } catch {
    return false;
  }
}
