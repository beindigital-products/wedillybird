'use client';

import { useEffect, useState, useTransition } from 'react';
import { X } from 'lucide-react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { isRtlLocale, type Locale } from '@/i18n/routing';
import { detectPreferredLocale } from '@/lib/i18n/detect-preferred-locale';
import { cn } from '@/lib/cn';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

function setDismissCookie(name: string) {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=1; path=/; max-age=${ONE_YEAR_SECONDS}; SameSite=Lax`;
}

export type SuggestionLabels = {
  suggestion: string;
  accept: string;
  dismiss: string;
  flag: string;
};

function isDismissed(name: string): boolean {
  try {
    return document.cookie.split('; ').some((c) => c.startsWith(`${name}=`));
  } catch {
    return false;
  }
}

/**
 * Bannière de suggestion de langue — 100 % client (voir le composant serveur).
 * Flottante (hors flux) : elle apparaît après l'hydratation sans décaler la
 * page (pas de CLS).
 */
export function LocaleSuggestionBannerClient({
  currentLocale,
  dismissCookieName,
  labels,
}: {
  currentLocale: Locale;
  dismissCookieName: string;
  /** Textes préparés côté serveur, par locale suggérable. */
  labels: Record<string, SuggestionLabels>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [suggestedLocale, setSuggestedLocale] = useState<Locale | null>(null);
  const [hidden, setHidden] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (isDismissed(dismissCookieName)) return;
    const preferred = detectPreferredLocale(
      (navigator.languages ?? [navigator.language]).join(','),
    );
    if (preferred && preferred !== currentLocale && labels[preferred]) {
      // Langue du navigateur + cookie : lisibles seulement côté client.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSuggestedLocale(preferred);
    }
  }, [currentLocale, dismissCookieName, labels]);

  const text = suggestedLocale ? labels[suggestedLocale] : null;
  if (!suggestedLocale || !text) return null;
  const target: Locale = suggestedLocale;
  function handleAccept() {
    setDismissCookie(dismissCookieName);
    // Changer de langue ne change que la traduction : la devise suit le pays de
    // facturation, jamais la langue d'interface (règle v2.4).
    startTransition(() => {
      router.replace(pathname, { locale: target });
    });
    setHidden(true);
  }

  function handleDismiss() {
    setDismissCookie(dismissCookieName);
    setHidden(true);
  }

  if (hidden) return null;

  return (
    <div
      role="region"
      aria-label={text.suggestion}
      lang={suggestedLocale}
      dir={isRtlLocale(suggestedLocale) ? 'rtl' : 'ltr'}
      className="fixed inset-x-3 bottom-[7.25rem] z-[44] rounded-2xl border border-[color:var(--color-border)] bg-[color:var(--color-ivory-100)] shadow-lg sm:inset-x-auto sm:start-4 sm:bottom-24 sm:max-w-md"
    >
      <div className="flex flex-col items-stretch gap-3 px-4 py-3">
        <p className="flex items-center gap-2 text-sm text-[color:var(--color-ink-700)]">
          <span aria-hidden className="text-base leading-none">
            {text.flag}
          </span>
          <span>{text.suggestion}</span>
        </p>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleAccept}
            disabled={isPending}
            lang={suggestedLocale}
            className={cn(
              'focus-ring inline-flex items-center gap-1.5 rounded-full bg-[color:var(--color-primary)] px-4 py-2 text-sm font-medium text-[color:var(--color-primary-foreground)] transition-opacity disabled:opacity-60',
              '[@media(hover:hover)]:hover:opacity-90',
            )}
          >
            <span aria-hidden>{text.flag}</span>
            {text.accept}
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label={text.dismiss}
            className="focus-ring inline-flex h-9 w-9 items-center justify-center rounded-full text-[color:var(--color-ink-700)] [@media(hover:hover)]:hover:bg-[color:var(--color-ivory-200)]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
