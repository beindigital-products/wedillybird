'use client';

import { useTranslations } from 'next-intl';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
} from 'react';
import { cn } from '@/lib/cn';

interface OtpInputProps {
  length?: number;
  name?: string;
  error?: string;
  autoFocus?: boolean;
  onChange?: (value: string) => void;
  onComplete?: (value: string) => void;
}

export function OtpInput({
  length = 6,
  name = 'code',
  error,
  autoFocus = true,
  onChange,
  onComplete,
}: OtpInputProps) {
  const t = useTranslations('Auth');
  const [digits, setDigits] = useState<string[]>(() => Array.from({ length }, () => ''));
  const refs = useRef<Array<HTMLInputElement | null>>([]);

  const value = digits.join('');

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);

  useEffect(() => {
    onChange?.(value);
    if (value.length === length && !digits.includes('')) {
      onComplete?.(value);
    }
  }, [value, digits, length, onChange, onComplete]);

  // Miroir synchrone de `digits` : deux frappes très rapprochées arrivent avant
  // le prochain rendu. Lire l'état React donnerait une valeur périmée et la
  // seconde frappe écraserait la première (INT-023).
  const digitsRef = useRef<string[]>(digits);

  const commit = useCallback((next: string[]) => {
    digitsRef.current = next;
    setDigits(next);
  }, []);

  const setDigit = useCallback(
    (index: number, raw: string) => {
      const clean = raw.replace(/\D/g, '');
      if (!clean) {
        const next = [...digitsRef.current];
        next[index] = '';
        commit(next);
        return;
      }
      const next = [...digitsRef.current];
      // Pas de `maxLength` : si le focus n'a pas encore quitté une case déjà
      // remplie, elle reçoit « ancien + nouveau ». Le nouveau chiffre est celui
      // que la personne tape après : il va dans la case suivante, au lieu
      // d'être jeté par le navigateur.
      const previous = next[index] ?? '';
      let start = index;
      let typed = clean;
      if (previous && clean.length === 2 && clean.includes(previous)) {
        start = Math.min(index + 1, length - 1);
        typed = clean[0] === previous ? clean.slice(1) : clean.slice(0, 1);
      }
      const chars = typed.split('').slice(0, length - start);
      for (let i = 0; i < chars.length; i++) next[start + i] = chars[i]!;
      commit(next);
      const nextIndex = Math.min(start + chars.length, length - 1);
      refs.current[nextIndex]?.focus();
    },
    [length, commit],
  );

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Backspace' && !digitsRef.current[index] && index > 0) {
      e.preventDefault();
      refs.current[index - 1]?.focus();
      const next = [...digitsRef.current];
      next[index - 1] = '';
      commit(next);
    }
    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      refs.current[index - 1]?.focus();
    }
    if (e.key === 'ArrowRight' && index < length - 1) {
      e.preventDefault();
      refs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text');
    if (!/\d/.test(text)) return;
    e.preventDefault();
    setDigit(0, text);
  };

  return (
    <div>
      <input type="hidden" name={name} value={value} />
      <div
        role="group"
        aria-label={t('otpGroupLabel')}
        className="flex justify-center gap-1.5 sm:gap-2"
        onPaste={handlePaste}
      >
        {digits.map((digit, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            onFocus={(e) => e.currentTarget.select()}
            value={digit}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setDigit(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(e, i)}
            aria-label={t('otpDigitLabel', { position: i + 1, total: length })}
            aria-invalid={!!error}
            className={cn(
              // Fluid boxes: grow to fill the row, cap at 48px (w-12). Never overflows
              // the AuthCard on narrow phones (≥320px); identical 48px look from ~390px up.
              'focus-ring h-14 max-w-12 min-w-0 flex-1 rounded-lg border bg-[color:var(--color-surface)] text-center font-mono text-xl',
              error
                ? 'border-[color:var(--color-destructive)]'
                : 'border-[color:var(--color-border)]',
            )}
          />
        ))}
      </div>
      {error ? (
        <p className="mt-2 text-xs text-[color:var(--color-danger-text,var(--color-danger))]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
