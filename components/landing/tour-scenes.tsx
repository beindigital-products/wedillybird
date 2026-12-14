'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Check, ScanLine } from 'lucide-react';
import { cn } from '@/lib/cn';
import {
  BudgetPanel,
  DEMO,
  DayOfCard,
  Panel,
  RepliesPanel,
  SeatingPanel,
  Stat,
  TasksPanel,
  WhatsAppCard,
  repliedAt,
} from './product-mocks';

/**
 * Écrans du tour des outils : chaque outil est montré dans une vraie
 * situation (photo libre de droits, crédits dans
 * `public/landing/tour/CREDITS.md`), avec l'interface posée par-dessus.
 * Le visiteur comprend d'un coup d'œil, sans lire.
 */

const DIR = '/landing/tour';

const TOUR_GUESTS = [
  // Dans l'ordre des portraits guest-1 … guest-6.
  { name: 'Aminata Diallo', side: 'bride' },
  { name: 'Tom Girard', side: 'groom' },
  { name: 'Léa Girard', side: 'groom' },
  { name: 'Sophie Arnaud', side: 'bride' },
  { name: 'Mamadou Keita', side: 'bride' },
  { name: 'Hugo Lambert', side: 'groom' },
] as const;

/** Photos de la galerie où apparaît la personne du selfie (recadré dans party-2). */
const SELFIE_MATCHES = [1];

function Avatar({ i, className }: { i: number; className?: string }) {
  return (
    <Image
      src={`${DIR}/guest-${(i % 6) + 1}.jpg`}
      alt=""
      width={80}
      height={80}
      className={cn('shrink-0 rounded-full object-cover', className)}
    />
  );
}

/** Grande photo de situation, avec un léger voile pour lire l'interface posée dessus. */
function Scene({
  src,
  children,
  className,
}: {
  src: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('relative h-full min-h-[440px] overflow-hidden', className)}>
      <Image
        src={`${DIR}/${src}`}
        alt=""
        fill
        sizes="(min-width: 1024px) 640px, 100vw"
        className="object-cover"
      />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, oklch(20% 0.02 30 / 0%) 35%, oklch(20% 0.02 30 / 45%) 100%)',
        }}
      />
      {children}
    </div>
  );
}

const FLOAT = 'shadow-[0_24px_50px_-20px_oklch(20%_0.03_30/55%)]';

export function TourScene({ tab, step }: { tab: string; step: number }) {
  const t = useTranslations('Landing.tour');
  const tp = useTranslations('Landing.product');
  const replied = repliedAt(step);

  if (tab === 'guests') {
    return (
      <div className="grid min-h-[440px] content-center gap-3 bg-[color:var(--color-ivory-50)] p-5 sm:p-8">
        <div className="grid grid-cols-2 gap-3">
          <Stat label={tp('stats.guests')} value={DEMO.guests} />
          <Stat label={tp('stats.replied')} value={replied} />
        </div>
        <Panel title={t('panels.guestList')} aside={t('panels.shared')}>
          <ul className="grid gap-2.5">
            {TOUR_GUESTS.slice(0, 5).map((g, i) => (
              <li key={g.name} className="flex items-center gap-3">
                <Avatar i={i} className="h-8 w-8" />
                <span className="flex-1">{g.name}</span>
                <span className="text-[color:var(--color-ink-500)]">
                  {t(`panels.groups.${g.side}`)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center gap-3 border-t border-[color:var(--color-border)] pt-3">
            <div className="flex -space-x-2">
              {[5, 2, 3].map((i) => (
                <Avatar key={i} i={i} className="h-7 w-7 ring-2 ring-white" />
              ))}
            </div>
            <span className="text-[color:var(--color-ink-500)]">{t('panels.more')}</span>
          </div>
        </Panel>
      </div>
    );
  }

  if (tab === 'replies') {
    const who = TOUR_GUESTS[step % TOUR_GUESTS.length]!;
    return (
      <Scene src="replies.jpg">
        <div
          key={step}
          className={cn(
            'animate-fade-in absolute top-5 left-5 flex items-center gap-3 rounded-2xl bg-white/95 py-2 pr-4 pl-2 backdrop-blur',
            FLOAT,
          )}
        >
          <Avatar i={step} className="h-9 w-9" />
          <span className="text-sm">
            <span className="font-medium">{who.name}</span>{' '}
            <span className="text-[color:var(--color-ink-500)]">{t('panels.justReplied')}</span>
          </span>
        </div>
        <RepliesPanel
          step={step}
          className={cn('absolute right-5 bottom-5 w-[min(78%,340px)]', FLOAT)}
        />
      </Scene>
    );
  }

  if (tab === 'reminders') {
    return (
      <Scene src="reminders.jpg">
        <div className="absolute right-5 bottom-5 left-5 grid gap-3 sm:left-auto sm:w-[320px]">
          <WhatsAppCard className={FLOAT} />
          <Panel
            title={t('panels.noReply')}
            aside={String(DEMO.guests - replied)}
            className={FLOAT}
          >
            <div className="rounded-xl bg-[color:var(--color-blush-700)] py-2.5 text-center text-sm font-medium text-white">
              {t('panels.remindAll')}
            </div>
          </Panel>
        </div>
      </Scene>
    );
  }

  if (tab === 'seating') {
    return (
      <Scene src="seating.jpg">
        <SeatingPanel
          step={step}
          className={cn('absolute right-5 bottom-5 w-[min(86%,400px)]', FLOAT)}
        />
      </Scene>
    );
  }

  if (tab === 'planning') {
    return (
      <Scene src="planning.jpg">
        <div className="absolute top-5 left-5 grid grid-cols-2 gap-2">
          <Stat label={t('panels.tasksDone')} value={31} className={FLOAT} />
          <Stat label={tp('stats.lateTasks')} value={2} tone="blush" className={FLOAT} />
        </div>
        <TasksPanel className={cn('absolute right-5 bottom-5 w-[min(80%,340px)]', FLOAT)} />
      </Scene>
    );
  }

  if (tab === 'budget') {
    return (
      <Scene src="budget.jpg">
        <BudgetPanel className={cn('absolute right-5 bottom-5 w-[min(84%,360px)]', FLOAT)} />
      </Scene>
    );
  }

  if (tab === 'dayOf') {
    return (
      <Scene src="dayof.jpg">
        <div
          className={cn(
            'absolute top-5 left-5 flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-xs font-medium backdrop-blur',
            FLOAT,
          )}
        >
          <ScanLine className="h-4 w-4 text-[color:var(--color-blush-700)]" aria-hidden />
          {t('panels.offline')}
        </div>
        <div className="absolute right-5 bottom-5 grid w-[min(80%,320px)] gap-3">
          <DayOfCard step={step} className={FLOAT} />
          <Panel title={t('panels.lastScans')} className={FLOAT}>
            <ul className="grid gap-2">
              {TOUR_GUESTS.slice(0, 3).map((g, i) => (
                <li key={g.name} className="flex items-center gap-2.5">
                  <Avatar i={i + step} className="h-7 w-7" />
                  <span className="flex-1">{TOUR_GUESTS[(i + step) % 6]!.name}</span>
                  <span className="text-[color:var(--color-ink-500)] tabular-nums">
                    {t('panels.table', { n: ((i + step) % 6) + 1 })}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </Scene>
    );
  }

  // photos : le selfie retrouve les photos où la personne apparaît
  const found = step % 5 >= 1;
  return (
    <div className="grid min-h-[440px] content-center gap-4 bg-[color:var(--color-ivory-50)] p-5 sm:grid-cols-[120px_1fr] sm:items-center sm:p-7">
      <div className="flex items-center gap-3 sm:flex-col sm:items-start">
        <div className="relative">
          <Image
            src={`${DIR}/selfie.jpg`}
            alt=""
            width={240}
            height={240}
            className="h-20 w-20 rounded-2xl object-cover ring-4 ring-white sm:h-28 sm:w-28"
          />
          <span className="absolute -right-2 -bottom-2 grid h-7 w-7 place-items-center rounded-full bg-[color:var(--color-blush-700)] text-white">
            <Check className="h-4 w-4" aria-hidden />
          </span>
        </div>
        <div>
          <p className="font-mono text-[10px] tracking-[0.24em] text-[color:var(--color-gold-700)] uppercase">
            {t('panels.yourSelfie')}
          </p>
          <p className="font-display mt-1 text-xl leading-tight">
            {found ? t('panels.youAppear', { n: SELFIE_MATCHES.length }) : t('panels.searching')}
          </p>
        </div>
      </div>
      <div>
        <div className="mb-2 flex justify-between text-xs text-[color:var(--color-ink-500)]">
          <span className="font-semibold text-[color:var(--color-ink-900)]">
            {t('panels.gallery')}
          </span>
          <span>{t('panels.photoCount')}</span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {Array.from({ length: 8 }, (_, i) => {
            const match = SELFIE_MATCHES.includes(i);
            return (
              <div key={i} className="relative aspect-square overflow-hidden rounded-lg">
                <Image
                  src={`${DIR}/party-${i + 1}.jpg`}
                  alt=""
                  fill
                  sizes="120px"
                  className={cn(
                    'object-cover transition-all duration-700',
                    found && !match && 'scale-95 opacity-35 grayscale',
                  )}
                />
                {found && match ? (
                  <span className="absolute inset-0 rounded-lg ring-[3px] ring-[color:var(--color-blush-600)] ring-inset">
                    <span className="absolute top-1.5 right-1.5 grid h-5 w-5 place-items-center rounded-full bg-[color:var(--color-blush-700)] text-white">
                      <Check className="h-3 w-3" aria-hidden />
                    </span>
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-[color:var(--color-ink-500)]">{t('panels.selfie')}</p>
      </div>
    </div>
  );
}
