import { getTranslations } from 'next-intl/server';
import { Armchair } from 'lucide-react';
import type { GuestSeating } from '@/convex/lib/guestSeating';
import { Reveal } from './reveal';
import { RoomPlan } from './room-plan';

const EYEBROW =
  'font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase';

const ELEMENT_KEYS = [
  'dancefloor',
  'stage',
  'dj',
  'bar',
  'buffet',
  'cake',
  'photobooth',
  'gifts',
  'guestbook',
  'entrance',
  'arch',
  'plant',
] as const;

/**
 * « Votre table » : affiché une fois la présence confirmée, quand le couple a
 * partagé son plan de table. Tant que l'invité n'est pas placé, un message
 * l'explique (la page se met à jour d'elle-même à sa prochaine visite).
 * Appelé comme une fonction depuis `InvitationContent` (composant serveur async).
 */
export async function GuestSeatingCard({ seating }: { seating: GuestSeating | null | undefined }) {
  if (!seating) return null;
  const t = await getTranslations('Invitation');
  const placed = seating.members.filter((m) => m.tableId);
  const main = seating.members[0];
  const mineIds = new Set(placed.map((m) => m.tableId as string));
  const elementLabels = Object.fromEntries(ELEMENT_KEYS.map((k) => [k, t(`roomEl.${k}`)]));
  const sameTable = placed.length > 0 && placed.every((m) => m.tableId === placed[0]!.tableId);

  return (
    <Reveal>
      <section
        id="wp-table"
        data-wp-nav={t('navTable')}
        data-testid="guest-seating"
        className="inv-suite-card inv-suite-insert alt paper-grain flex scroll-mt-20 flex-col items-center gap-5 rounded-3xl border border-[color:var(--color-border)] bg-white p-8 text-center shadow-[var(--shadow-soft)]"
      >
        <span className={EYEBROW}>{t('seatingEyebrow')}</span>

        {placed.length === 0 ? (
          <>
            <Armchair
              className="h-6 w-6 text-[color:var(--invitation-accent)]"
              strokeWidth={1.5}
              aria-hidden
            />
            <p className="font-display text-xl text-balance italic">{t('seatingPendingTitle')}</p>
            <p className="max-w-sm text-sm text-[color:var(--color-ink-500)]">
              {t('seatingPendingHint')}
            </p>
          </>
        ) : (
          <>
            {sameTable ? (
              <>
                <p
                  className="font-display text-balance italic"
                  style={{ fontSize: 'clamp(2rem, 6vw, 3rem)', lineHeight: 1.05 }}
                >
                  {placed[0]!.tableName}
                </p>
                {seating.members.length > 1 ? (
                  <p className="text-sm text-[color:var(--color-ink-500)]">
                    {t('seatingFor', { names: seating.members.map((m) => m.name).join(', ') })}
                  </p>
                ) : null}
              </>
            ) : (
              <ul className="flex flex-col gap-2 text-base">
                {seating.members.map((m, i) => (
                  <li key={i}>
                    <span className="font-medium">{m.name}</span>
                    {' — '}
                    {m.tableName ? (
                      <span className="font-display italic">{m.tableName}</span>
                    ) : (
                      <span className="text-[color:var(--color-ink-500)]">
                        {t('seatingMemberPending')}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {seating.room ? (
              <div className="w-full">
                <RoomPlan
                  room={seating.room}
                  mineIds={mineIds}
                  ariaLabel={t('seatingMapAria', { table: main?.tableName ?? '' })}
                  elementLabels={elementLabels}
                />
                <p className="mt-2 text-xs text-[color:var(--color-ink-500)]">
                  {t('seatingMapHint')}
                </p>
              </div>
            ) : null}

            {seating.neighbors.length > 0 ? (
              <div className="flex flex-col gap-2">
                <span className={EYEBROW}>{t('seatingNeighbors')}</span>
                <p className="max-w-md text-sm text-[color:var(--color-ink-700)]">
                  {seating.neighbors.join(' · ')}
                </p>
              </div>
            ) : null}
          </>
        )}
      </section>
    </Reveal>
  );
}
