'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

/**
 * Galerie photos du couple sur la page d'invitation : mosaïque éditoriale
 * (première photo en grand) + visionneuse plein écran (clavier, balayage
 * natif au bouton). Distincte de la galerie partagée des invités, après le
 * mariage.
 */
export function InvitationGallery({
  photos,
  title,
  labels,
}: {
  photos: ReadonlyArray<{ url: string; width?: number; height?: number }>;
  title: string;
  labels: { open: string; close: string; prev: string; next: string };
}) {
  const [index, setIndex] = useState<number | null>(null);
  const count = photos.length;
  const lonely = (i: number) => count > 2 && i === count - 1 && (count - 1) % 2 === 1;

  const step = useCallback(
    (d: number) => setIndex((i) => (i === null ? i : (i + d + count) % count)),
    [count],
  );

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIndex(null);
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [index, step]);

  if (count === 0) return null;

  return (
    <section className="flex flex-col items-center gap-8">
      <span className="font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase">
        {title}
      </span>
      <ul className="grid w-full grid-cols-2 gap-3 sm:grid-cols-3">
        {photos.map((p, i) => (
          <li
            key={p.url}
            className={
              i === 0 && count > 2
                ? 'col-span-2 row-span-2'
                : lonely(i) // dernière photo seule sur sa ligne (mobile) : pleine largeur
                  ? 'max-sm:col-span-2'
                  : ''
            }
          >
            <button
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`${labels.open} ${i + 1}/${count}`}
              className="focus-ring group block h-full w-full overflow-hidden rounded-2xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- URL CloudFront externe; next/image exigerait remotePatterns */}
              <img
                src={p.url}
                alt=""
                loading="lazy"
                decoding="async"
                className={
                  'h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] ' +
                  (i === 0 && count > 2
                    ? 'aspect-square'
                    : lonely(i)
                      ? 'aspect-[4/5] max-sm:aspect-[16/10]'
                      : 'aspect-[4/5]')
                }
              />
            </button>
          </li>
        ))}
      </ul>

      {index !== null ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setIndex(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- URL CloudFront externe */}
          <img
            src={photos[index]!.url}
            alt=""
            className="max-h-full max-w-full rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            type="button"
            onClick={() => setIndex(null)}
            aria-label={labels.close}
            className="focus-ring absolute top-4 right-4 rounded-full bg-white/15 p-2.5 text-white"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
          {count > 1 ? (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  step(-1);
                }}
                aria-label={labels.prev}
                className="focus-ring absolute left-3 rounded-full bg-white/15 p-2.5 text-white"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  step(1);
                }}
                aria-label={labels.next}
                className="focus-ring absolute right-3 rounded-full bg-white/15 p-2.5 text-white"
              >
                <ChevronRight className="h-5 w-5" aria-hidden />
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
