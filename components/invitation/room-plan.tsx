import {
  ELEMENT_KINDS,
  tableSurfaceM,
  type ElementKind,
  type TableShape,
} from '@/components/mon-mariage/seating-model';
import type { GuestSeating } from '@/convex/lib/guestSeating';

/**
 * Plan de la salle en lecture seule (SVG, à l'échelle en mètres) : la table de
 * l'invité est mise en valeur, les autres restent discrètes. Même géométrie
 * que l'éditeur du couple (`seating-model.ts`).
 */

const FLOORS: Record<NonNullable<GuestSeating['room']>['floor'], string> = {
  parquet: 'oklch(87% 0.04 72)',
  marble: 'oklch(94% 0.012 85)',
  carpet: 'oklch(70% 0.05 22)',
  grass: 'oklch(78% 0.1 146)',
  concrete: 'oklch(85% 0.007 68)',
};

export function RoomPlan({
  room,
  mineIds,
  ariaLabel,
  elementLabels,
}: {
  room: NonNullable<GuestSeating['room']>;
  mineIds: ReadonlySet<string>;
  ariaLabel: string;
  elementLabels: Record<string, string>;
}) {
  const { widthM: W, lengthM: L } = room;
  const fs = Math.max(0.32, Math.min(W, L) / 38);

  return (
    <svg
      viewBox={`0 0 ${W} ${L}`}
      role="img"
      aria-label={ariaLabel}
      className="h-auto w-full rounded-2xl border border-[color:var(--color-border)]"
    >
      <rect width={W} height={L} fill={FLOORS[room.floor]} />
      {room.elements.map((el) => {
        const spec = ELEMENT_KINDS[el.kind as ElementKind];
        const label = el.label || elementLabels[el.kind] || '';
        const round = spec?.variant === 'round';
        return (
          <g key={el.id} transform={`translate(${el.x} ${el.y}) rotate(${el.rotation})`}>
            <rect
              x={-el.w / 2}
              y={-el.h / 2}
              width={el.w}
              height={el.h}
              rx={round ? Math.min(el.w, el.h) / 2 : 0.12}
              fill="oklch(98% 0.005 85 / 0.55)"
              stroke="oklch(55% 0.03 70 / 0.55)"
              strokeWidth={0.05}
              strokeDasharray={spec?.variant === 'line' ? '0.15 0.12' : undefined}
            />
            {label && el.w > 0.9 ? (
              <text
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={fs * 0.8}
                fill="oklch(35% 0.03 60)"
              >
                {label}
              </text>
            ) : null}
          </g>
        );
      })}
      {room.tables.map((t) => {
        const surf = tableSurfaceM(t.shape as TableShape, t.capacity);
        const mine = mineIds.has(t.id);
        const circle = t.shape === 'round' || t.shape === 'oval';
        return (
          <g key={t.id} transform={`translate(${t.x} ${t.y})`}>
            <g transform={`rotate(${t.rotation})`}>
              {circle ? (
                <ellipse
                  rx={surf.w / 2}
                  ry={surf.h / 2}
                  fill={mine ? 'var(--invitation-accent, oklch(72% 0.09 20))' : 'white'}
                  stroke={mine ? 'oklch(40% 0.05 30)' : 'oklch(60% 0.03 70)'}
                  strokeWidth={mine ? 0.1 : 0.05}
                />
              ) : (
                <rect
                  x={-surf.w / 2}
                  y={-surf.h / 2}
                  width={surf.w}
                  height={surf.h}
                  rx={0.1}
                  fill={mine ? 'var(--invitation-accent, oklch(72% 0.09 20))' : 'white'}
                  stroke={mine ? 'oklch(40% 0.05 30)' : 'oklch(60% 0.03 70)'}
                  strokeWidth={mine ? 0.1 : 0.05}
                />
              )}
            </g>
            <text
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={mine ? fs * 1.05 : fs * 0.85}
              fontWeight={mine ? 700 : 500}
              fill="oklch(25% 0.03 50)"
            >
              {t.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
