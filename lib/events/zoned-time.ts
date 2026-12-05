/**
 * Conversion heure murale <-> instant UTC dans un fuseau IANA donné.
 *
 * Pourquoi : un `<input type="datetime-local">` envoie « 2027-06-12T15:00 »,
 * sans fuseau. `new Date(valeur)` l'interprète dans le fuseau du PROCESS (UTC
 * sur Vercel), donc un mariage à 15:00 à Paris était enregistré à 15:00 UTC
 * puis affiché 17:00 (SEN-001). Ici l'heure se lit toujours dans le fuseau de
 * l'événement. Sans dépendance : `Intl.DateTimeFormat` suffit.
 */

const LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatterCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatterCache.set(timeZone, f);
  }
  return f;
}

/** Composants de l'heure murale de `ms` dans `timeZone` (jette si fuseau inconnu). */
function wallParts(ms: number, timeZone: string) {
  const out: Record<string, number> = {};
  for (const p of formatterFor(timeZone).formatToParts(new Date(ms))) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  return {
    year: out.year!,
    month: out.month!,
    day: out.day!,
    hour: out.hour! % 24,
    minute: out.minute!,
    second: out.second!,
  };
}

/** Décalage (ms) du fuseau par rapport à UTC à l'instant `ms` : heure murale - UTC. */
function offsetAt(ms: number, timeZone: string): number {
  const p = wallParts(ms, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

/**
 * Instant UTC (ms) correspondant à `local` (« yyyy-MM-ddTHH:mm[:ss] ») lu dans
 * `timeZone`. `null` si la chaîne ou le fuseau est invalide. Heure inexistante
 * (saut de printemps) : décalée vers l'avant ; heure ambiguë (retour d'hiver) :
 * première occurrence.
 */
export function zonedLocalToUtcMs(local: string, timeZone: string): number | null {
  const m = LOCAL_RE.exec(local.trim());
  if (!m) return null;
  const [year, month, day, hour, minute, second] = [m[1], m[2], m[3], m[4], m[5], m[6] ?? '0'].map(
    Number,
  ) as [number, number, number, number, number, number];
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) {
    return null;
  }
  const guess = Date.UTC(year, month - 1, day, hour, minute, second);
  // Rejette les dates impossibles (31 février) que Date.UTC normaliserait.
  const check = new Date(guess);
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  try {
    const first = guess - offsetAt(guess, timeZone);
    return guess - offsetAt(first, timeZone);
  } catch {
    return null;
  }
}

/** « yyyy-MM-ddTHH:mm » de `ms` dans `timeZone`, pour pré-remplir un `datetime-local`. */
export function utcMsToZonedLocal(ms: number, timeZone: string): string {
  let p;
  try {
    p = wallParts(ms, timeZone);
  } catch {
    p = wallParts(ms, 'UTC');
  }
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}
