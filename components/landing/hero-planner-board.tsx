'use client';

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { Check, QrCode, WifiOff } from 'lucide-react';

/**
 * Landing — figure du hero côté wedding planner : le tableau du jour J.
 *
 * Une seule liste, à jour, là où le planner jongle aujourd'hui entre trois
 * versions d'un tableur : réponses comptées, tables attribuées, entrées
 * validées au QR code — hors ligne. Les invités « arrivent » un par un pour
 * que la maquette raconte la soirée plutôt qu'un état figé.
 *
 * Habillée dans l'univers sombre du back-office agence. Purement décorative
 * (`aria-hidden`) : le texte qui porte le sens est dans le hero.
 */
const GUESTS = [
  { name: 'Léa Martin', table: '4' },
  { name: 'Tom Girard', table: '4' },
  { name: 'Awa Diop', table: '2' },
  { name: 'Karim Benali', table: '7' },
  { name: 'Inès Laurent', table: '1' },
] as const;

const CONFIRMED = 131;
const START_ARRIVED = 61;

export function HeroPlannerBoard() {
  const t = useTranslations('Landing.hero.board');
  const reduced = useReducedMotion();
  const [arrived, setArrived] = useState(reduced ? GUESTS.length : 2);

  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => setArrived((n) => (n >= GUESTS.length ? 1 : n + 1)), 1900);
    return () => clearInterval(id);
  }, [reduced]);

  const count = START_ARRIVED + arrived;
  const last = GUESTS[arrived - 1] ?? GUESTS[0];

  return (
    <div aria-hidden className="relative mx-auto w-full max-w-[520px]">
      <div
        data-theme="dark"
        className="relative overflow-hidden rounded-[1.75rem] border p-5 sm:p-6 lg:rotate-[1.2deg]"
        style={{
          background: 'oklch(19% 0.018 330)',
          borderColor: 'oklch(100% 0 0 / 10%)',
          color: 'oklch(95% 0.01 80)',
          boxShadow: '0 40px 80px -30px oklch(20% 0.04 330 / 55%)',
        }}
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(60% 50% at 100% 0%, oklch(55% 0.08 80 / 22%) 0%, transparent 70%)',
          }}
        />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <span
              className="font-mono text-[9px] tracking-[0.26em] uppercase"
              style={{ color: 'oklch(80% 0.08 80)' }}
            >
              {t('eyebrow')}
            </span>
            <p className="font-display mt-1 text-2xl italic">{t('couple')}</p>
          </div>
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[9px] tracking-[0.18em] uppercase"
            style={{ background: 'oklch(100% 0 0 / 8%)', color: 'oklch(85% 0.012 80)' }}
          >
            <WifiOff className="h-3 w-3" strokeWidth={2} />
            {t('offline')}
          </span>
        </div>

        {/* Compteurs */}
        <div className="relative mt-5 grid grid-cols-3 gap-3">
          {[
            { v: '148', l: t('invited') },
            { v: String(CONFIRMED), l: t('confirmed') },
            { v: String(count), l: t('arrived'), accent: true },
          ].map((s) => (
            <div
              key={s.l}
              className="rounded-2xl px-3 py-3"
              style={{ background: 'oklch(100% 0 0 / 5%)' }}
            >
              <span
                className="font-display block text-3xl leading-none italic tabular-nums"
                style={{ color: s.accent ? 'oklch(82% 0.09 150)' : undefined }}
              >
                {s.v}
              </span>
              <span
                className="mt-1.5 block font-mono text-[8.5px] tracking-[0.2em] uppercase"
                style={{ color: 'oklch(75% 0.012 80)' }}
              >
                {s.l}
              </span>
            </div>
          ))}
        </div>

        {/* Jauge d'arrivées */}
        <div
          className="relative mt-4 h-1.5 overflow-hidden rounded-full"
          style={{ background: 'oklch(100% 0 0 / 9%)' }}
        >
          <motion.span
            className="absolute inset-y-0 left-0 rounded-full"
            style={{ background: 'oklch(72% 0.1 150)' }}
            animate={{ width: `${(count / CONFIRMED) * 100}%` }}
            transition={{ duration: 0.6 }}
          />
        </div>

        {/* Liste */}
        <ul className="relative mt-4 flex flex-col">
          {GUESTS.map((g, i) => {
            const here = i < arrived;
            return (
              <li
                key={g.name}
                className="flex items-center justify-between gap-3 border-t py-2.5 text-sm"
                style={{ borderColor: 'oklch(100% 0 0 / 8%)' }}
              >
                <span className="flex items-center gap-3">
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded-full transition-colors duration-500"
                    style={{
                      background: here ? 'oklch(72% 0.1 150)' : 'oklch(100% 0 0 / 10%)',
                      color: 'oklch(19% 0.018 330)',
                    }}
                  >
                    {here ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
                  </span>
                  <span style={{ color: here ? undefined : 'oklch(78% 0.012 80)' }}>{g.name}</span>
                </span>
                <span
                  className="font-mono text-[10px] tracking-[0.14em] uppercase"
                  style={{ color: 'oklch(72% 0.012 80)' }}
                >
                  {t('table', { n: g.table })}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Scan validé — flotte devant le tableau */}
      <motion.div
        key={last.name}
        initial={reduced ? false : { opacity: 0, y: 10, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="absolute -bottom-5 left-3 flex items-center gap-3 rounded-2xl border border-white/70 bg-white/95 px-4 py-3 backdrop-blur sm:-left-6"
        style={{ boxShadow: '0 18px 40px -16px oklch(36% 0.07 24 / 35%)' }}
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[color:var(--color-sage-50)] text-[color:var(--color-sage-700)]">
          <QrCode className="h-4.5 w-4.5" strokeWidth={1.9} />
        </span>
        <span className="flex flex-col">
          <span className="font-mono text-[9px] tracking-[0.18em] text-[color:var(--color-ink-500)] uppercase">
            {t('scanLabel')}
          </span>
          <span className="text-sm font-medium text-[color:var(--color-ink-900)]">
            {t('scan', { name: last.name, table: last.table })}
          </span>
        </span>
      </motion.div>
    </div>
  );
}
