'use client';

import { CalendarPlus, Navigation } from 'lucide-react';

/**
 * Actions sous la carte « date & lieu » de l'invitation : ajout au calendrier
 * (lien Google Agenda + fichier .ics pour Apple / Outlook) et itinéraire.
 * Aucune donnée perso : uniquement ce qui est déjà affiché sur la page.
 */

const DEFAULT_DURATION_MS = 6 * 60 * 60 * 1000;

function stamp(ms: number): string {
  return new Date(ms)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

function icsEscape(s: string): string {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function buildIcs(input: {
  uid: string;
  title: string;
  startMs: number;
  endMs: number;
  location?: string;
  description?: string;
}): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Wedillybird//Invitation//FR',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${input.uid}@wedillybird`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(input.startMs)}`,
    `DTEND:${stamp(input.endMs)}`,
    `SUMMARY:${icsEscape(input.title)}`,
    ...(input.location ? [`LOCATION:${icsEscape(input.location)}`] : []),
    ...(input.description ? [`DESCRIPTION:${icsEscape(input.description)}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.join('\r\n');
}

export function AddToCalendar({
  token,
  title,
  startMs,
  location,
  mapsUrl,
  labels,
  uid,
  filename = 'mariage.ics',
  showDirections = true,
}: {
  token: string;
  /** Identifiant de l'entrée .ics (défaut : le jeton) — distinct par moment. */
  uid?: string;
  filename?: string;
  showDirections?: boolean;
  title: string;
  startMs: number;
  location?: string;
  mapsUrl?: string;
  labels: { google: string; ics: string; directions: string; heading: string };
}) {
  const endMs = startMs + DEFAULT_DURATION_MS;
  const googleHref =
    'https://calendar.google.com/calendar/render?' +
    new URLSearchParams({
      action: 'TEMPLATE',
      text: title,
      dates: `${stamp(startMs)}/${stamp(endMs)}`,
      ...(location ? { location } : {}),
    }).toString();

  function downloadIcs() {
    const blob = new Blob([buildIcs({ uid: uid ?? token, title, startMs, endMs, location })], {
      type: 'text/calendar;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const btn =
    'focus-ring inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border-strong)] bg-white px-4 py-2.5 text-sm font-medium text-[color:var(--color-ink-900)] transition-colors hover:border-[color:var(--invitation-accent)]';

  return (
    <div
      className="flex flex-wrap items-center justify-center gap-3"
      role="group"
      aria-label={labels.heading}
    >
      <a href={googleHref} target="_blank" rel="noopener noreferrer" className={btn}>
        <CalendarPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        {labels.google}
      </a>
      <button type="button" onClick={downloadIcs} className={btn}>
        <CalendarPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        {labels.ics}
      </button>
      {mapsUrl && showDirections ? (
        <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={btn}>
          <Navigation className="h-4 w-4" strokeWidth={1.75} aria-hidden />
          {labels.directions}
        </a>
      ) : null}
    </div>
  );
}
