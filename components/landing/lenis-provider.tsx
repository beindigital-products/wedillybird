'use client';

import { useEffect } from 'react';

/**
 * Lenis smooth scroll provider — non-négociable selon les standards 2026.
 *
 * Active le smooth scroll natif Lenis sur toute la landing. Tous les sites
 * Awwwards SOTD 2025-2026 (Adovasio, Off Menu, Ruinart) tournent là-dessus.
 *
 * Désactivé automatiquement si `prefers-reduced-motion: reduce` (la prop
 * `prevent` couvre ce cas via Lenis lui-même qui respecte la pref OS).
 *
 * GSAP ScrollTrigger est connecté à Lenis via le requestAnimationFrame
 * partagé pour que les animations scroll-driven (cinematic invitation)
 * restent synchrones avec le smooth scroll.
 */
export function LenisProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Respecte prefers-reduced-motion
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    // Lenis et GSAP ne servent qu'au confort de défilement : ils sont chargés
    // à la demande, quand le navigateur est inactif, pour ne pas concurrencer
    // le LCP ni gonfler le JS initial (PERF-007).
    let cancelled = false;
    let cleanup: (() => void) | undefined;

    const start = async () => {
      try {
        const [{ default: Lenis }, { gsap }, { ScrollTrigger }] = await Promise.all([
          import('lenis'),
          import('gsap'),
          import('gsap/ScrollTrigger'),
        ]);
        if (cancelled) return;
        gsap.registerPlugin(ScrollTrigger);
        const lenis = new Lenis({
          duration: 1.1,
          easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
          smoothWheel: true,
          touchMultiplier: 1.4,
          // Le ticker GSAP pilote Lenis (un seul rAF partagé).
          autoRaf: false,
        });
        lenis.on('scroll', ScrollTrigger.update);
        const tick = (time: number) => lenis.raf(time * 1000);
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);
        cleanup = () => {
          gsap.ticker.remove(tick);
          lenis.destroy();
        };
      } catch {
        // Chunk indisponible : le défilement natif suffit.
      }
    };

    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    if (w.requestIdleCallback)
      idleId = w.requestIdleCallback(() => void start(), { timeout: 3000 });
    else timeoutId = setTimeout(() => void start(), 1500);

    return () => {
      cancelled = true;
      if (idleId !== undefined) w.cancelIdleCallback?.(idleId);
      if (timeoutId !== undefined) clearTimeout(timeoutId);
      cleanup?.();
    };
  }, []);

  return <>{children}</>;
}
