'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

export type CameraProblem = 'denied' | 'none' | 'insecure' | 'unknown';

interface Props {
  onScan: (decodedText: string) => void;
  paused: boolean;
  /** Appelé une fois si la caméra ne démarre pas : l'écran propose alors la saisie manuelle. */
  onUnavailable?: (problem: CameraProblem) => void;
}

/** Traduit l'échec de `getUserMedia` / html5-qrcode en une cause que l'utilisateur comprend. */
function classifyCameraError(err: unknown): CameraProblem {
  if (typeof window !== 'undefined' && window.isSecureContext === false) return 'insecure';
  const text = `${err instanceof Error ? err.name : ''} ${err instanceof Error ? err.message : String(err)}`;
  if (/NotAllowed|Permission|denied/i.test(text)) return 'denied';
  if (/NotFound|DevicesNotFound|no camera|Requested device not found/i.test(text)) return 'none';
  return 'unknown';
}

const READER_ID = 'qr-scanner-reader';

export function QrScanner({ onScan, paused, onUnavailable }: Props) {
  const t = useTranslations('Checkin');
  const scannerRef = useRef<InstanceType<typeof import('html5-qrcode').Html5Qrcode> | null>(null);
  const [problem, setProblem] = useState<CameraProblem | null>(null);
  const onUnavailableRef = useRef(onUnavailable);
  const [ready, setReady] = useState(false);
  const onScanRef = useRef(onScan);

  useEffect(() => {
    onScanRef.current = onScan;
    onUnavailableRef.current = onUnavailable;
  }, [onScan, onUnavailable]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const mod = await import('html5-qrcode');
        if (cancelled) return;
        const scanner = new mod.Html5Qrcode(READER_ID);
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 260, height: 260 } },
          (decodedText) => {
            onScanRef.current(decodedText);
          },
          () => {
            /* scan frame miss — silent */
          },
        );
        setReady(true);
      } catch (err) {
        if (cancelled) return;
        const kind = classifyCameraError(err);
        setProblem(kind);
        onUnavailableRef.current?.(kind);
      }
    })();

    return () => {
      cancelled = true;
      const s = scannerRef.current;
      if (s) {
        s.stop()
          .catch(() => {
            /* already stopped */
          })
          .finally(() => {
            s.clear();
          });
      }
    };
  }, []);

  useEffect(() => {
    const s = scannerRef.current;
    if (!s || !ready) return;
    if (paused) {
      s.pause(true);
    } else {
      s.resume();
    }
  }, [paused, ready]);

  return (
    <div className="flex flex-col gap-2" data-testid="qr-scanner">
      {/* Le lecteur reste monté (html5-qrcode y attache la vidéo) mais disparaît
          si la caméra n'a pas démarré : plus de grand cadre noir muet. */}
      <div
        id={READER_ID}
        hidden={problem !== null}
        className="aspect-square w-full overflow-hidden rounded-xl border border-[color:var(--color-border)] bg-black"
      />
      {problem ? (
        <p
          role="alert"
          data-testid="camera-problem"
          className="rounded-xl border border-dashed border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4 text-sm text-[color:var(--color-ink-700)]"
        >
          {t(`camera.${problem}`)}
        </p>
      ) : null}
    </div>
  );
}
