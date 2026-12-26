'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

/** Valeur copiable (IBAN, numéro de compte…) avec retour visuel. */
export function CopyField({
  label,
  value,
  copyLabel,
  copiedLabel,
}: {
  label: string;
  value: string;
  copyLabel: string;
  copiedLabel: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* presse-papiers indisponible : la valeur reste visible et sélectionnable */
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4">
      <span className="font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase">
        {label}
      </span>
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-sm break-all text-[color:var(--color-ink-900)] select-all">
          {value}
        </span>
        <button
          type="button"
          onClick={() => void copy()}
          className="focus-ring inline-flex flex-shrink-0 items-center gap-1.5 rounded-full border border-[color:var(--color-border-strong)] px-3 py-1.5 text-xs font-medium text-[color:var(--color-ink-900)]"
          aria-live="polite"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5" aria-hidden />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden />
          )}
          {copied ? copiedLabel : copyLabel}
        </button>
      </div>
    </div>
  );
}
