'use client';

import { useRef, useState, type ComponentProps, type MouseEvent } from 'react';
import { useTranslations } from 'next-intl';
import { ExternalLink } from 'lucide-react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

type Props = Omit<ComponentProps<'a'>, 'href'> & {
  /** Page de réservation publique (ouverte telle quelle sans JavaScript). */
  href: string;
  /** Vue intégrable de cette page, chargée dans la fenêtre. */
  embedSrc: string;
};

/**
 * Bouton « Demander une démo » qui ouvre la réservation d'appel dans une
 * fenêtre du site, pour que le visiteur ne quitte pas la page.
 *
 * Le lien reste un vrai `<a target="_blank">` : sans JavaScript, ou avec un
 * clic molette / Cmd-clic, il ouvre la page de réservation dans un onglet.
 */
export function DemoBookingLink({ href, embedSrc, onClick, children, ...rest }: Props) {
  const t = useTranslations('DemoBooking');
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (event.defaultPrevented) return;
    const newTab =
      event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (newTab) return;
    event.preventDefault();
    setLoaded(false);
    setOpen(true);
  }

  return (
    <>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-haspopup="dialog"
        onClick={handleClick}
        {...rest}
      >
        {children}
      </a>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          ref={contentRef}
          className="h-[min(42rem,90dvh)] max-w-5xl [&>div:first-of-type]:h-full [&>div:first-of-type]:p-0"
        >
          <div className="flex items-center justify-between gap-4 border-b border-[color:var(--color-border)] py-3 pr-14 pl-5">
            <div className="min-w-0">
              <DialogTitle className="text-lg">{t('title')}</DialogTitle>
              <DialogPrimitive.Description className="text-sm text-[color:var(--color-muted-foreground)]">
                {t('description')}
              </DialogPrimitive.Description>
            </div>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-[color:var(--color-muted-foreground)] transition-colors hover:text-[color:var(--color-foreground)]"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              <span className="sr-only sm:not-sr-only">{t('openInNewTab')}</span>
            </a>
          </div>
          <div className="relative min-h-0 flex-1 bg-white">
            {loaded ? null : (
              <div
                role="status"
                className="absolute inset-0 flex items-center justify-center text-sm text-[color:var(--color-muted-foreground)]"
              >
                {t('loading')}
              </div>
            )}
            <iframe
              src={embedSrc}
              title={t('frameTitle')}
              onLoad={() => {
                setLoaded(true);
                // Le cadre prend le focus en se chargeant : Échap ne remonterait
                // alors plus jusqu'à la fenêtre. On rend le focus à la fenêtre ;
                // Tab mène toujours dans l'agenda.
                contentRef.current?.focus();
              }}
              className="relative h-full w-full border-0"
              allow="payment"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
