'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';

/** Les 5 vidéos proposées aux couples (cf. `AVAILABLE_CINEMATIC_IDS`). */
const FILMS = [
  { id: 'seal', dir: 'sceau' },
  { id: 'floral', dir: 'floral' },
  { id: 'fairepart', dir: 'fairepart' },
  { id: 'royal', dir: 'royal' },
  { id: 'lanternes', dir: 'lanternes' },
] as const;

/**
 * Landing — la vidéo d'ouverture, en une ligne.
 *
 * L'ancien lecteur plein cadre donnait l'impression que le produit ne faisait
 * que des invitations animées. La vidéo d'ouverture est désormais un détail de
 * l'invitation : un titre court et la planche des 5 vidéos disponibles.
 */
export function LandingCinematicInvitation() {
  const t = useTranslations('Landing.cinematic');
  const tThemes = useTranslations('InvitationDesign.themes');

  return (
    <section className="paper-grain relative bg-[color:var(--color-ivory-50)] py-24">
      <div className="container-page grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:gap-16">
        <div>
          <span className="font-mono text-[11px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase">
            {t('chapter')}
          </span>
          <h2
            className="font-display mt-6 text-balance italic"
            style={{
              fontSize: 'clamp(1.75rem, 3.2vw, 2.5rem)',
              lineHeight: 1.08,
              letterSpacing: '-0.022em',
              color: 'var(--color-ink-900)',
            }}
          >
            {t('title')}
          </h2>
          <p className="mt-4 max-w-md text-base leading-relaxed text-[color:var(--color-ink-700)]">
            {t('subtitle')}
          </p>
          <p className="mt-4 max-w-md text-sm text-[color:var(--color-ink-500)]">
            {t('filmsNote')}
          </p>
        </div>
        <ul className="flex snap-x gap-3 overflow-x-auto pb-3 lg:grid lg:grid-cols-5 lg:overflow-visible lg:pb-0">
          {FILMS.map((film) => (
            <li key={film.id} className="w-[34vw] shrink-0 snap-start sm:w-40 lg:w-auto">
              <div className="relative aspect-[9/16] overflow-hidden rounded-[var(--radius-xl)] border border-[color:var(--color-border)]">
                <Image
                  src={`/cinematics/${film.dir}/still.jpg`}
                  alt=""
                  fill
                  sizes="(max-width: 1024px) 34vw, 140px"
                  className="object-cover"
                />
              </div>
              <p className="font-display mt-3 text-base text-[color:var(--color-ink-900)] italic">
                {tThemes(`${film.id}.name`)}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
