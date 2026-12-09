'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useReducedMotion } from 'motion/react';
import { Check, ChevronLeft, Lock, ScanLine, Wifi, WifiOff } from 'lucide-react';
import { GuestQr } from '@/components/invitation/guest-qr';
import { cn } from '@/lib/cn';
import { SectionKicker, SectionTitle } from './section-kicker';

/**
 * Landing — chapitre « Le parcours de l'invité » (refonte déc. 2026).
 *
 * Récit en quatre temps, du message reçu à l'entrée dans la salle. Sur grand
 * écran, un téléphone reste collé à gauche et change d'écran au fil du
 * scroll (repère au milieu du viewport) ; sur mobile, chaque étape porte son
 * propre écran sous le texte.
 *
 * Les écrans sont des maquettes HTML fidèles au produit : le message
 * WhatsApp avec son lien, la vraie plaque filmée du Sceau, le formulaire de
 * réponse et le billet QR (QR réel, généré par `lib/qr`).
 */
const STEPS = ['message', 'open', 'rsvp', 'day'] as const;
type Step = (typeof STEPS)[number];

export function LandingGuestJourney() {
  const t = useTranslations('Landing.journey');
  const [active, setActive] = useState<Step>('message');
  const refs = useRef<Record<Step, HTMLElement | null>>({
    message: null,
    open: null,
    rsvp: null,
    day: null,
  });

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive((e.target as HTMLElement).dataset.step as Step);
        }
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    for (const el of Object.values(refs.current)) if (el) io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section
      id="journey"
      className="relative bg-[color:var(--color-ivory-100)] py-28 sm:py-36"
      aria-labelledby="journey-title"
    >
      <div aria-hidden className="paper-grain pointer-events-none absolute inset-0" />
      <div className="container-wide relative">
        <div className="max-w-3xl">
          <SectionKicker n="02">{t('kicker')}</SectionKicker>
          <div id="journey-title" className="mt-6">
            <SectionTitle>{t('title')}</SectionTitle>
          </div>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-[color:var(--color-ink-700)] sm:text-lg">
            {t('subtitle')}
          </p>
        </div>

        <div className="mt-16 grid gap-10 lg:mt-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-20">
          {/* Téléphone collé (grand écran) */}
          <div className="hidden lg:block">
            <div className="sticky top-[calc(50vh-300px)] flex justify-center">
              <Phone>
                {STEPS.map((s) => (
                  <div
                    key={s}
                    aria-hidden={s !== active}
                    className={cn(
                      'absolute inset-0 transition-[opacity,transform] duration-700 ease-[cubic-bezier(.22,1,.36,1)]',
                      s === active ? 'scale-100 opacity-100' : 'scale-[0.98] opacity-0',
                    )}
                  >
                    <Screen step={s} active={s === active} />
                  </div>
                ))}
              </Phone>
            </div>
          </div>

          {/* Étapes */}
          <ol className="flex flex-col">
            {STEPS.map((s, i) => (
              <li
                key={s}
                ref={(el) => {
                  refs.current[s] = el;
                }}
                data-step={s}
                className="flex flex-col justify-center border-t border-[color:var(--color-border)] py-14 first:border-t-0 lg:min-h-[70vh] lg:border-t-0 lg:py-0"
              >
                <div
                  className={cn(
                    'transition-opacity duration-500 lg:opacity-35',
                    s === active && 'lg:opacity-100',
                  )}
                >
                  <span className="flex items-baseline gap-4">
                    <span
                      className="font-display text-5xl italic sm:text-6xl"
                      style={{ color: 'var(--color-blush-300)', lineHeight: 1 }}
                    >
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="font-mono text-[10px] tracking-[0.3em] text-[color:var(--color-gold-700)] uppercase">
                      {t(`steps.${s}.label`)}
                    </span>
                  </span>
                  <h3
                    className="font-display mt-5 max-w-lg text-balance italic"
                    style={{
                      fontSize: 'clamp(1.9rem, 3.4vw, 2.9rem)',
                      lineHeight: 1.02,
                      letterSpacing: '-0.025em',
                      color: 'var(--color-ink-900)',
                    }}
                  >
                    {t(`steps.${s}.title`)}
                  </h3>
                  <p className="mt-5 max-w-md text-base leading-relaxed text-[color:var(--color-ink-700)] sm:text-lg">
                    {t(`steps.${s}.body`)}
                  </p>
                </div>

                {/* Écran de l'étape (mobile) */}
                <div className="mt-10 flex justify-center lg:hidden">
                  <Phone small>
                    <Screen step={s} active={s === active} />
                  </Phone>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

function Phone({ children, small }: { children: React.ReactNode; small?: boolean }) {
  return (
    <div
      className={cn(
        'relative aspect-[9/19] overflow-hidden rounded-[2.8rem] border-[10px] border-[color:var(--color-ink-900)] bg-[color:var(--color-ivory-50)]',
        small ? 'w-[min(64vw,250px)]' : 'w-[300px] xl:w-[320px]',
      )}
      style={{ boxShadow: '0 40px 80px -30px oklch(36% 0.07 24 / 45%)', containerType: 'size' }}
    >
      {children}
      <span
        aria-hidden
        className="absolute top-2 left-1/2 z-20 h-5 w-24 -translate-x-1/2 rounded-full bg-[color:var(--color-ink-900)]"
      />
    </div>
  );
}

function Screen({ step, active }: { step: Step; active: boolean }) {
  switch (step) {
    case 'message':
      return <ChatScreen />;
    case 'open':
      return <OpenScreen active={active} />;
    case 'rsvp':
      return <RsvpScreen />;
    case 'day':
      return <TicketScreen />;
  }
}

/* ── 1. Le message WhatsApp ─────────────────────────────────────────── */

function ChatScreen() {
  const t = useTranslations('Landing.journey.screen');
  return (
    <div aria-hidden className="flex h-full flex-col" style={{ background: 'oklch(93% 0.02 85)' }}>
      <div
        className="flex items-center gap-2.5 px-4 pt-11 pb-3 text-white"
        style={{ background: 'oklch(38% 0.06 165)' }}
      >
        <ChevronLeft className="h-4 w-4 opacity-80" />
        <span
          className="font-display flex h-8 w-8 items-center justify-center rounded-full text-sm italic"
          style={{ background: 'oklch(91% 0.045 22)', color: 'var(--color-blush-800)' }}
        >
          C&H
        </span>
        <span className="flex flex-col leading-tight">
          <span className="text-[13px] font-semibold">{t('chatName')}</span>
          <span className="text-[10px] opacity-80">{t('chatStatus')}</span>
        </span>
      </div>
      <div className="flex flex-1 flex-col justify-end gap-2 p-3 pb-6">
        <div className="max-w-[88%] self-start rounded-2xl rounded-tl-sm bg-white p-1.5 shadow-sm">
          <div className="overflow-hidden rounded-xl">
            <span
              className="block aspect-[4/3] bg-cover bg-center"
              style={{ backgroundImage: 'url("/cinematics/sceau/poster.jpg")' }}
            />
            <span className="block bg-[color:var(--color-ivory-100)] px-2.5 py-2">
              <span className="block text-[11px] font-semibold text-[color:var(--color-ink-900)]">
                {t('chatLinkTitle')}
              </span>
              <span className="block text-[10px] text-[color:var(--color-ink-500)]">
                {t('chatLinkHost')}
              </span>
            </span>
          </div>
          <p className="px-1.5 pt-1.5 text-[12px] leading-snug text-[color:var(--color-ink-900)]">
            {t('chatMessage')}{' '}
            <span className="underline" style={{ color: 'oklch(48% 0.1 230)' }}>
              wedillybird.com/i/lea
            </span>
          </p>
          <span className="block px-1.5 pb-0.5 text-right text-[9px] text-[color:var(--color-ink-500)]">
            {t('chatTime')}
          </span>
        </div>
      </div>
    </div>
  );
}

/* ── 2. L'ouverture : la vraie plaque du Sceau ──────────────────────── */

function OpenScreen({ active }: { active: boolean }) {
  const t = useTranslations('Landing.hero.phone');
  const reduced = useReducedMotion();
  const ref = useRef<HTMLVideoElement>(null);
  const [ended, setEnded] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v || reduced) return;
    if (active) {
      v.currentTime = 0;
      void v.play().catch(() => {});
    } else {
      v.pause();
    }
  }, [active, reduced]);

  const showNames = reduced || ended;

  return (
    <div aria-hidden className="relative h-full bg-[color:var(--color-ink-900)]">
      {reduced ? (
        <span
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: 'url("/cinematics/sceau/still.jpg")' }}
        />
      ) : (
        <video
          ref={ref}
          className="absolute inset-0 h-full w-full object-cover"
          src={active ? '/cinematics/sceau/plate.mp4' : undefined}
          poster="/cinematics/sceau/poster.jpg"
          muted
          playsInline
          preload="none"
          onPlay={() => setEnded(false)}
          onEnded={() => setEnded(true)}
        />
      )}
      <div
        className="pointer-events-none absolute top-[24%] right-[22%] left-[22%] flex h-[26%] flex-col items-center justify-center text-center transition-opacity duration-1000"
        style={{ opacity: showNames ? 1 : 0, color: 'oklch(32% 0.04 25)' }}
      >
        <span className="font-mono text-[2.4cqw] tracking-[0.3em] uppercase opacity-70">
          {t('kicker')}
        </span>
        <span
          className="font-display mt-[2.5cqw] italic"
          style={{ fontSize: '7.5cqw', lineHeight: 1.05 }}
        >
          {t('couple')}
        </span>
        <span className="mt-[2.5cqw] font-mono text-[2.2cqw] tracking-[0.28em] opacity-70">
          {t('date')}
        </span>
      </div>
    </div>
  );
}

/* ── 3. La réponse ──────────────────────────────────────────────────── */

function RsvpScreen() {
  const t = useTranslations('Landing.journey.screen');
  return (
    <div
      aria-hidden
      className="flex h-full flex-col bg-[color:var(--color-ivory-50)] px-4 pt-12 pb-5"
    >
      <span className="flex items-center justify-center gap-1 text-[9px] text-[color:var(--color-ink-500)]">
        <Lock className="h-2.5 w-2.5" /> wedillybird.com
      </span>
      <span
        className="font-display mt-5 text-center italic"
        style={{ fontSize: '1.45rem', lineHeight: 1.05, color: 'var(--color-ink-900)' }}
      >
        {t('rsvpTitle')}
      </span>
      <span aria-hidden className="mx-auto mt-3 block h-px w-10 bg-[color:var(--color-gold-500)]" />

      <div className="mt-5 grid grid-cols-2 gap-2">
        <span className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-[color:var(--color-blush-700)] bg-[color:var(--color-blush-50)] py-2.5 text-[12px] font-semibold text-[color:var(--color-blush-800)]">
          <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
          {t('rsvpYes')}
        </span>
        <span className="flex items-center justify-center rounded-xl border border-[color:var(--color-border)] bg-white py-2.5 text-[12px] text-[color:var(--color-ink-500)]">
          {t('rsvpNo')}
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-2.5">
        <Field label={t('rsvpGuests')} value={t('rsvpGuestName')} />
        <Field label={t('rsvpDiet')} value={t('rsvpDietValue')} />
        <Field label={t('rsvpNote')} value={t('rsvpNoteValue')} />
      </div>

      <span className="mt-auto flex items-center justify-center rounded-xl bg-[color:var(--color-blush-700)] py-3 text-[12px] font-semibold text-[color:var(--color-ivory-50)]">
        {t('rsvpSend')}
      </span>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <span className="block rounded-xl border border-[color:var(--color-border)] bg-white px-3 py-2">
      <span className="block text-[9px] tracking-[0.14em] text-[color:var(--color-ink-500)] uppercase">
        {label}
      </span>
      <span className="block text-[12.5px] text-[color:var(--color-ink-900)]">{value}</span>
    </span>
  );
}

/* ── 4. Le jour J : billet QR ───────────────────────────────────────── */

function TicketScreen() {
  const t = useTranslations('Landing.journey.screen');
  return (
    <div
      aria-hidden
      className="flex h-full flex-col items-center px-5 pt-12 pb-5"
      style={{
        background: 'linear-gradient(180deg, oklch(95% 0.025 22) 0%, var(--color-ivory-50) 55%)',
      }}
    >
      <span className="flex w-full items-center justify-between text-[9px] text-[color:var(--color-ink-500)]">
        <span className="flex items-center gap-1">
          <WifiOff className="h-2.5 w-2.5" /> {t('qrOffline')}
        </span>
        <Wifi className="h-2.5 w-2.5 opacity-30" />
      </span>
      <span
        className="font-display mt-5 italic"
        style={{ fontSize: '1.35rem', color: 'var(--color-ink-900)' }}
      >
        {t('qrCouple')}
      </span>
      <div className="mt-4 w-full rounded-2xl border border-[color:var(--color-border)] bg-white p-4 shadow-[var(--shadow-soft)]">
        <GuestQr value="WBB-DEMO-LEA-MARTIN" label="" className="mx-auto block w-[78%]" />
        <span className="mt-3 block text-center text-[13px] font-semibold text-[color:var(--color-ink-900)]">
          {t('qrGuest')}
        </span>
        <span className="block text-center font-mono text-[9.5px] tracking-[0.16em] text-[color:var(--color-ink-500)] uppercase">
          {t('qrTable')}
        </span>
      </div>
      <span className="mt-3 text-[10.5px] text-[color:var(--color-ink-500)]">{t('qrHint')}</span>
      <span className="mt-auto flex w-full items-center justify-center gap-2 rounded-xl bg-[color:var(--color-sage-50)] py-2.5 text-[12px] font-semibold text-[color:var(--color-sage-700)]">
        <ScanLine className="h-3.5 w-3.5" />
        {t('qrScanned')}
      </span>
    </div>
  );
}
