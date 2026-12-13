'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';
import { ToolsTour } from '@/components/landing/product-tour';

const TABS = [
  'weddings',
  'replies',
  'reminders',
  'seating',
  'planning',
  'budget',
  'dayOf',
  'photos',
] as const;

/** Mariages fictifs de l'agence : couple, photo, réponses reçues / invités, alerte. */
const WEDDINGS = [
  {
    couple: 'Camille & Hugo',
    key: 'w1',
    photo: 'party-2',
    replied: 96,
    guests: 120,
    alert: 'remind',
  },
  {
    couple: 'Inès & Karim',
    key: 'w2',
    photo: 'party-6',
    replied: 148,
    guests: 180,
    alert: 'seating',
  },
  { couple: 'Julie & Thomas', key: 'w3', photo: 'party-4', replied: 12, guests: 90, alert: 'sent' },
  {
    couple: 'Fatou & Arnaud',
    key: 'w4',
    photo: 'party-8',
    replied: 0,
    guests: 140,
    alert: 'draft',
  },
] as const;

/**
 * Pros — visite des outils. Même mécanique que l'accueil (défilement sur grand
 * écran, vraies photos), avec un premier écran propre aux pros : tous les
 * mariages de l'agence, chacun avec sa photo, son avancement et ce qui demande
 * une action.
 */
export function ProsTour() {
  return (
    <ToolsTour
      ns="Pros.tour"
      tabs={TABS}
      sectionId="fonctionnalites"
      scene={(tab) => (tab === 'weddings' ? <WeddingsScene /> : null)}
    />
  );
}

function WeddingsScene() {
  const t = useTranslations('Pros.tour');
  return (
    <div className="grid min-h-[440px] grid-cols-2 gap-2 bg-[color:var(--color-ink-900)] p-2">
      {WEDDINGS.map((w) => {
        const pct = Math.round((w.replied / w.guests) * 100);
        const urgent = w.alert === 'remind' || w.alert === 'seating';
        return (
          <div key={w.key} className="relative overflow-hidden rounded-2xl">
            <Image
              src={`/landing/tour/${w.photo}.jpg`}
              alt=""
              fill
              sizes="320px"
              className="object-cover"
            />
            <div
              aria-hidden
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, oklch(18% 0.02 30 / 10%) 20%, oklch(18% 0.02 30 / 85%) 100%)',
              }}
            />
            <span
              className={cn(
                'absolute top-3 left-3 rounded-full px-2.5 py-1 text-[11px] font-medium backdrop-blur',
                urgent
                  ? 'bg-[color:var(--color-blush-600)]/90 text-white'
                  : 'bg-white/85 text-[color:var(--color-ink-900)]',
              )}
            >
              {t(`panels.alerts.${w.alert}`)}
            </span>
            <div className="absolute inset-x-3 bottom-3 text-white">
              <p className="font-display text-xl leading-tight italic">{w.couple}</p>
              <p className="mt-0.5 text-[11px] text-white/75">
                {t(`panels.dates.${w.key}`)} ·{' '}
                {t('panels.replied', { replied: w.replied, guests: w.guests })}
              </p>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/25">
                <div
                  className="h-full rounded-full bg-[color:var(--color-gold-300)]"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
