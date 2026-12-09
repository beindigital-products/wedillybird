import { useTranslations } from 'next-intl';
import { Check, Download, ScanLine, Search, WifiOff } from 'lucide-react';
import { cn } from '@/lib/cn';
import { SectionKicker, SectionTitle } from './section-kicker';

/**
 * Landing — chapitre « De votre côté » (refonte V6, déc. 2026).
 *
 * Remplace les quatre piliers illustrés en SVG abstrait et la section des
 * canaux : quatre tuiles qui montrent l'outil du couple en maquettes HTML
 * sobres (réponses en direct, plan de table, entrée hors ligne, galerie).
 * Chiffres de démonstration d'un mariage fictif de 120 invités, jamais
 * présentés comme des statistiques.
 *
 * Rendu 100 % serveur : aucune interactivité, rien à hydrater.
 */
export function LandingCoupleSide() {
  const t = useTranslations('Landing.couple');

  return (
    <section id="features" className="relative bg-[color:var(--color-ivory-50)] py-28 sm:py-36">
      <div className="container-wide">
        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div>
            <SectionKicker n="04">{t('kicker')}</SectionKicker>
            <div className="mt-6">
              <SectionTitle>{t('title')}</SectionTitle>
            </div>
          </div>
          <p className="max-w-md text-base leading-relaxed text-[color:var(--color-ink-700)] sm:text-lg">
            {t('subtitle')}
          </p>
        </div>

        <div className="mt-16 grid gap-5 lg:grid-cols-6">
          <Tile className="lg:col-span-4" title={t('rsvp.title')} desc={t('rsvp.desc')}>
            <RsvpMock />
          </Tile>
          <Tile className="lg:col-span-2" title={t('checkin.title')} desc={t('checkin.desc')}>
            <CheckinMock />
          </Tile>
          <Tile
            className="lg:col-span-3"
            title={t('table.title')}
            desc={t('table.desc')}
            premium={t('premiumTag')}
          >
            <TableMock />
          </Tile>
          <Tile
            className="lg:col-span-3"
            title={t('gallery.title')}
            desc={t('gallery.desc')}
            premium={t('premiumTag')}
          >
            <GalleryMock />
          </Tile>
        </div>
      </div>
    </section>
  );
}

function Tile({
  className,
  title,
  desc,
  premium,
  children,
}: {
  className?: string;
  title: string;
  desc: string;
  premium?: string;
  children: React.ReactNode;
}) {
  return (
    <article
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-[1.75rem] border border-[color:var(--color-border)] bg-white',
        className,
      )}
      style={{ boxShadow: 'var(--shadow-soft)' }}
    >
      <div
        aria-hidden
        className="relative flex min-h-[230px] flex-1 items-center justify-center overflow-hidden p-6 sm:p-8"
        style={{
          background:
            'radial-gradient(80% 90% at 50% 0%, oklch(96% 0.022 22) 0%, var(--color-ivory-100) 70%)',
        }}
      >
        <div className="w-full transition-transform duration-700 ease-[cubic-bezier(.22,1,.36,1)] [@media(hover:hover)]:group-hover:-translate-y-1">
          {children}
        </div>
      </div>
      <div className="flex flex-col gap-2 border-t border-[color:var(--color-border)] p-6 sm:p-7">
        <div className="flex items-center gap-3">
          <h3
            className="font-display text-[1.6rem] italic"
            style={{ letterSpacing: '-0.02em', lineHeight: 1.05, color: 'var(--color-ink-900)' }}
          >
            {title}
          </h3>
          {premium ? (
            <span className="rounded-full border border-[color:var(--color-gold-300)] px-2 py-0.5 font-mono text-[9px] tracking-[0.16em] text-[color:var(--color-gold-700)] uppercase">
              {premium}
            </span>
          ) : null}
        </div>
        <p className="max-w-lg text-[15px] leading-relaxed text-[color:var(--color-ink-700)]">
          {desc}
        </p>
      </div>
    </article>
  );
}

/* ── Maquettes ──────────────────────────────────────────────────────── */

function MockCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[color:var(--color-border)] bg-white/95 p-4',
        className,
      )}
      style={{ boxShadow: '0 16px 36px -20px oklch(36% 0.07 24 / 30%)' }}
    >
      {children}
    </div>
  );
}

function RsvpMock() {
  const t = useTranslations('Landing.couple.mock');
  const total = 120;
  const parts = [
    { key: 'confirmed', n: 86, color: 'var(--color-blush-700)' },
    { key: 'pending', n: 25, color: 'var(--color-gold-500)' },
    { key: 'declined', n: 9, color: 'oklch(85% 0.012 60)' },
  ] as const;
  const diets = [
    { key: 'dietVeg', n: 14 },
    { key: 'dietNoGluten', n: 5 },
    { key: 'dietKids', n: 8 },
  ] as const;
  return (
    <div className="mx-auto grid max-w-2xl gap-4 sm:grid-cols-[1.3fr_1fr]">
      <MockCard>
        <div className="flex items-baseline gap-2">
          <span
            className="font-display text-5xl italic tabular-nums"
            style={{ color: 'var(--color-ink-900)', lineHeight: 1 }}
          >
            86
          </span>
          <span className="text-sm text-[color:var(--color-ink-500)]">{t('of', { total })}</span>
        </div>
        <div className="mt-4 flex h-2.5 overflow-hidden rounded-full">
          {parts.map((p) => (
            <span key={p.key} style={{ width: `${(p.n / total) * 100}%`, background: p.color }} />
          ))}
        </div>
        <ul className="mt-4 grid grid-cols-3 gap-2">
          {parts.map((p) => (
            <li key={p.key} className="flex flex-col">
              <span className="flex items-center gap-1.5 text-[11px] text-[color:var(--color-ink-500)]">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.color }} />
                {t(p.key)}
              </span>
              <span className="text-lg font-semibold text-[color:var(--color-ink-900)] tabular-nums">
                {p.n}
              </span>
            </li>
          ))}
        </ul>
      </MockCard>
      <MockCard className="flex flex-col">
        <span className="font-mono text-[10px] tracking-[0.2em] text-[color:var(--color-ink-500)] uppercase">
          {t('diets')}
        </span>
        <ul className="mt-3 flex flex-col gap-2">
          {diets.map((d) => (
            <li
              key={d.key}
              className="flex items-center justify-between text-[13px] text-[color:var(--color-ink-700)]"
            >
              {t(d.key)}
              <span className="font-semibold text-[color:var(--color-ink-900)] tabular-nums">
                {d.n}
              </span>
            </li>
          ))}
        </ul>
        <span className="mt-auto flex items-center justify-center gap-1.5 rounded-lg border border-[color:var(--color-border)] pt-2 pb-2 text-[12px] font-medium text-[color:var(--color-ink-700)]">
          <Download className="h-3.5 w-3.5" />
          {t('export')}
        </span>
      </MockCard>
    </div>
  );
}

function CheckinMock() {
  const t = useTranslations('Landing.couple.mock');
  return (
    <MockCard className="mx-auto max-w-[260px]">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[color:var(--color-ivory-100)] px-2 py-1 font-mono text-[9px] tracking-[0.16em] text-[color:var(--color-ink-700)] uppercase">
          <WifiOff className="h-3 w-3" />
          {t('offline')}
        </span>
        <ScanLine className="h-4 w-4 text-[color:var(--color-blush-700)]" />
      </div>
      <div className="mt-4 flex items-baseline gap-2">
        <span
          className="font-display text-4xl italic tabular-nums"
          style={{ color: 'var(--color-ink-900)', lineHeight: 1 }}
        >
          64
        </span>
        <span className="text-sm text-[color:var(--color-ink-500)]">/ 86 {t('arrived')}</span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[color:var(--color-ivory-100)]">
        <span
          className="block h-full rounded-full"
          style={{ width: '74%', background: 'var(--color-sage-500)' }}
        />
      </div>
      <span className="mt-4 flex items-center gap-2 rounded-xl bg-[color:var(--color-sage-50)] px-3 py-2 text-[12px] font-medium text-[color:var(--color-sage-700)]">
        <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
        {t('lastArrival')}
      </span>
    </MockCard>
  );
}

function TableMock() {
  const t = useTranslations('Landing.couple.mock');
  const tables = [
    { name: t('table1'), seats: 8, filled: 8 },
    { name: t('table2'), seats: 8, filled: 6 },
    { name: t('table3'), seats: 8, filled: 7 },
  ];
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-5">
      <div className="flex items-end justify-center gap-5 sm:gap-7">
        {tables.map((tb, i) => (
          <div key={tb.name} className={cn('flex flex-col items-center', i === 1 && 'mb-5')}>
            <div className="relative h-[88px] w-[88px]">
              {Array.from({ length: tb.seats }).map((_, s) => {
                const a = (s / tb.seats) * Math.PI * 2 - Math.PI / 2;
                return (
                  <span
                    key={s}
                    className="absolute h-3.5 w-3.5 rounded-full border"
                    style={{
                      left: `calc(50% + ${Math.cos(a) * 38}px - 7px)`,
                      top: `calc(50% + ${Math.sin(a) * 38}px - 7px)`,
                      background: s < tb.filled ? 'var(--color-blush-300)' : 'white',
                      borderColor:
                        s < tb.filled ? 'var(--color-blush-400)' : 'var(--color-border-strong)',
                    }}
                  />
                );
              })}
              <span className="absolute inset-[18px] flex items-center justify-center rounded-full border border-[color:var(--color-gold-300)] bg-white text-center font-mono text-[8.5px] tracking-[0.08em] text-[color:var(--color-ink-700)] uppercase">
                {tb.filled}/{tb.seats}
              </span>
            </div>
            <span className="font-display mt-2 text-sm text-[color:var(--color-ink-900)] italic">
              {tb.name}
            </span>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <span className="font-mono text-[9px] tracking-[0.18em] text-[color:var(--color-ink-500)] uppercase">
          {t('unseated')}
        </span>
        {['Léa M.', 'Tom R.', 'Inès B.'].map((n, i) => (
          <span
            key={n}
            className={cn(
              'rounded-full border border-[color:var(--color-border)] bg-white px-2.5 py-1 text-[11px] text-[color:var(--color-ink-700)]',
              i === 0 &&
                '-rotate-3 border-[color:var(--color-blush-400)] shadow-[var(--shadow-lifted)]',
            )}
          >
            {n}
          </span>
        ))}
      </div>
    </div>
  );
}

function GalleryMock() {
  const t = useTranslations('Landing.couple.mock');
  // Une vraie photo de couple, puis des tirages « en cours d'envoi » :
  // pas de fausses photos d'invités.
  const tints = [
    'linear-gradient(160deg, oklch(90% 0.05 22), oklch(80% 0.07 30))',
    'linear-gradient(160deg, oklch(93% 0.04 80), oklch(84% 0.06 70))',
    'linear-gradient(160deg, oklch(88% 0.03 150), oklch(78% 0.05 140))',
    'linear-gradient(160deg, oklch(86% 0.04 300), oklch(74% 0.06 320))',
  ];
  return (
    <div className="mx-auto max-w-md">
      <div className="grid h-[190px] grid-cols-4 grid-rows-2 gap-1.5 overflow-hidden rounded-2xl">
        <span
          className="col-span-2 row-span-2 bg-cover bg-center"
          style={{ backgroundImage: 'url("/landing/couple.jpg")' }}
        />
        {tints.map((bg, i) => (
          <span key={bg} className="relative" style={{ background: bg }}>
            {i === 3 ? (
              <span className="absolute inset-0 flex items-center justify-center bg-black/25 text-sm font-semibold text-white tabular-nums">
                +408
              </span>
            ) : null}
          </span>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between">
        <span className="text-[12px] text-[color:var(--color-ink-500)]">
          <span className="font-semibold text-[color:var(--color-ink-900)] tabular-nums">412</span>{' '}
          {t('photos')}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[color:var(--color-ink-900)] px-3 py-1.5 text-[11px] font-medium text-[color:var(--color-ivory-50)]">
          <Search className="h-3 w-3" />
          {t('faceSearch')}
        </span>
      </div>
    </div>
  );
}
