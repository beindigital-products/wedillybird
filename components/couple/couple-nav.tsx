'use client';

import { useState, type MouseEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Armchair,
  CalendarCheck,
  Camera,
  CreditCard,
  Ellipsis,
  Home,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Mail,
  MessageCircle,
  QrCode,
  Store,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Link, usePathname } from '@/i18n/navigation';
import { signOutAction } from '@/app/[locale]/(auth)/actions';
import { Mark } from '@/components/mon-mariage/icons';
import { cn } from '@/lib/cn';
import {
  ORGANISE_KEYS,
  activeCoupleKey,
  type CoupleNavKey,
  type OrganiseKey,
} from '@/lib/couple/nav-keys';

/**
 * Navigation unique de l'espace couple.
 *
 * Avant cette refonte, un couple vivait dans deux mondes sans passerelle : la
 * page de son mariage (`/events/<id>` et ses sous-pages, reliées par un simple
 * « Retour à l'événement ») et l'espace « Mon mariage » (`/mon-mariage` :
 * rétroplanning, prestataires, budget, forfait), qu'aucun lien n'ouvrait. Cette
 * barre réunit les deux : mêmes entrées, même ordre, sur chaque écran. Le
 * couple sait toujours où il est et tout est à un clic.
 *
 * Ordre = ordre du parcours : préparer (invités, invitation, message), placer,
 * vivre le jour J, puis les souvenirs. « Organiser » regroupe ce qui ne dépend
 * pas des invités.
 *
 * Desktop : barre latérale collée. Mobile : barre d'onglets en bas (les quatre
 * écrans du quotidien + « Plus », qui ouvre le reste dans une feuille).
 */
interface Item {
  key: CoupleNavKey;
  icon: LucideIcon;
  href: string;
}

function buildItems(eventId: string): { main: Item[]; organise: Item[]; account: Item[] } {
  const e = `/events/${eventId}`;
  return {
    main: [
      { key: 'home', icon: Home, href: e },
      { key: 'guests', icon: Users, href: `${e}/guests` },
      { key: 'invitation', icon: Mail, href: `${e}/edit` },
      { key: 'message', icon: MessageCircle, href: `${e}/messaging` },
      { key: 'seating', icon: Armchair, href: `${e}/seating` },
      { key: 'checkin', icon: QrCode, href: `${e}/check-in` },
      { key: 'gallery', icon: Camera, href: `${e}/gallery` },
    ],
    organise: [
      { key: 'planning', icon: ListChecks, href: '/mon-mariage?s=planning' },
      { key: 'vendors', icon: Store, href: '/mon-mariage?s=vendors' },
      { key: 'budget', icon: Wallet, href: '/mon-mariage?s=budget' },
    ],
    account: [{ key: 'forfait', icon: CreditCard, href: '/mon-mariage?s=forfait' }],
  };
}

export interface CoupleNavProps {
  eventId: string;
  /** « Camille & Hugo » — rappelé en pied de barre. */
  coupleLabel?: string;
  /** « J−60 », déjà localisé. */
  countdown?: string;
  /**
   * Mariage porté par une agence : pas d'espace « Organiser » ni de forfait
   * particulier (l'agence les gère dans son back-office) ; un lien y ramène.
   */
  managedByAgency?: boolean;
  /**
   * Fourni par `/mon-mariage` : changer d'écran « Organiser » sans recharger la
   * page. Sans lui, les entrées sont de simples liens.
   */
  onOrganise?: (key: OrganiseKey) => void;
}

function useActiveKey(): CoupleNavKey | null {
  const pathname = usePathname();
  const screen = useSearchParams().get('s');
  return activeCoupleKey(pathname, screen);
}

function useItemClick(onOrganise?: (key: OrganiseKey) => void) {
  return (item: Item) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (!onOrganise) return;
    if (!(ORGANISE_KEYS as readonly string[]).includes(item.key)) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onOrganise(item.key as OrganiseKey);
  };
}

export function CoupleSidebar({
  eventId,
  coupleLabel,
  countdown,
  managedByAgency = false,
  onOrganise,
}: CoupleNavProps) {
  const t = useTranslations('CoupleNav');
  const active = useActiveKey();
  const items = buildItems(eventId);
  const click = useItemClick(onOrganise);

  const row = (item: Item) => {
    const on = active === item.key;
    return (
      <Link
        key={item.key}
        href={item.href as never}
        onClick={click(item)}
        aria-current={on ? 'page' : undefined}
        className={cn(
          'focus-ring group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors',
          on
            ? 'bg-[color:var(--color-blush-100)] font-medium text-[color:var(--color-blush-800)]'
            : 'text-[color:var(--color-ink-700)] hover:bg-[color:var(--color-blush-50)] hover:text-[color:var(--color-ink-900)]',
        )}
      >
        <item.icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} aria-hidden />
        {t(`items.${item.key}`)}
      </Link>
    );
  };

  return (
    <aside
      aria-label={t('label')}
      className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-1 border-e border-[color:var(--color-border)] bg-[color:color-mix(in_oklab,var(--color-surface)_55%,var(--color-background))] px-4 py-6 lg:flex"
    >
      <Link
        href={`/events/${eventId}` as never}
        className="focus-ring mb-3 flex items-center gap-2.5 border-b border-[color:var(--color-border)] px-2.5 pb-5"
        aria-label={t('items.home')}
      >
        <span className="text-[color:var(--color-blush-700)]">
          <Mark size={30} />
        </span>
        <span className="flex min-w-0 flex-col">
          <b className="font-display text-[21px] leading-none font-normal tracking-tight text-[color:var(--color-ink-900)] italic">
            wedillybird
          </b>
          <span className="mt-1 font-mono text-[8.5px] tracking-[0.18em] text-[color:var(--color-ink-500)] uppercase">
            {t('space')}
          </span>
        </span>
      </Link>

      <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
        {items.main.map(row)}

        {managedByAgency ? (
          <Link
            href="/pro/dashboard"
            className="focus-ring mt-4 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[color:var(--color-ink-700)] hover:bg-[color:var(--color-blush-50)]"
          >
            <LayoutDashboard className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden />
            {t('backOffice')}
          </Link>
        ) : (
          <>
            <span className="mt-5 mb-1 px-3 font-mono text-[9px] tracking-[0.26em] text-[color:var(--color-ink-500)] uppercase">
              {t('organise')}
            </span>
            {items.organise.map(row)}
          </>
        )}
      </nav>

      <div className="mt-auto flex flex-col gap-1 border-t border-[color:var(--color-border)] pt-4">
        {managedByAgency ? null : items.account.map(row)}
        <div className="mt-2 flex items-center gap-3 rounded-xl px-3 py-2">
          <span className="flex min-w-0 flex-1 flex-col">
            {coupleLabel ? (
              <span className="font-display truncate text-base text-[color:var(--color-ink-900)] italic">
                {coupleLabel}
              </span>
            ) : null}
            {countdown ? (
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] text-[color:var(--color-ink-500)] uppercase">
                <CalendarCheck className="h-3 w-3" strokeWidth={2} aria-hidden />
                {countdown}
              </span>
            ) : null}
          </span>
          <form action={signOutAction}>
            <button
              type="submit"
              aria-label={t('signOut')}
              title={t('signOut')}
              className="focus-ring flex h-9 w-9 items-center justify-center rounded-lg text-[color:var(--color-ink-500)] transition-colors hover:bg-[color:var(--color-ivory-100)] hover:text-[color:var(--color-ink-900)]"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.9} aria-hidden />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}

const TAB_KEYS: readonly CoupleNavKey[] = ['home', 'guests', 'invitation', 'seating'];

export function CoupleTabbar({ eventId, managedByAgency = false, onOrganise }: CoupleNavProps) {
  const t = useTranslations('CoupleNav');
  const active = useActiveKey();
  const pathname = usePathname();
  const items = buildItems(eventId);
  const click = useItemClick(onOrganise);
  // La feuille est ouverte « pour un écran » : changer d'écran la referme,
  // sans effet ni état à resynchroniser.
  const here = `${pathname}?${useSearchParams().get('s') ?? ''}`;
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === here;
  const setOpen = (next: boolean | ((v: boolean) => boolean)) =>
    setOpenAt((typeof next === 'function' ? next(open) : next) ? here : null);

  const all = [...items.main, ...(managedByAgency ? [] : [...items.organise, ...items.account])];
  const tabs = all.filter((i) => TAB_KEYS.includes(i.key));
  const more = all.filter((i) => !TAB_KEYS.includes(i.key));
  const moreActive = more.some((i) => i.key === active);

  const tabClass = (on: boolean) =>
    cn(
      'focus-ring flex flex-1 flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[10px] transition-colors',
      on ? 'font-medium text-[color:var(--color-blush-800)]' : 'text-[color:var(--color-ink-500)]',
    );

  return (
    <>
      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label={t('close')}
            className="absolute inset-0 bg-[oklch(18%_0.018_28/35%)] backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('more')}
            className="animate-slide-up absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-[color:var(--color-border)] bg-[color:var(--color-ivory-50)] px-5 pt-5 pb-[calc(5.5rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-popover)]"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-xl text-[color:var(--color-ink-900)] italic">
                {t('more')}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t('close')}
                className="focus-ring flex h-9 w-9 items-center justify-center rounded-full border border-[color:var(--color-border)] text-[color:var(--color-ink-700)]"
              >
                <X className="h-4 w-4" strokeWidth={2} aria-hidden />
              </button>
            </div>
            <ul className="grid grid-cols-3 gap-2">
              {more.map((item) => (
                <li key={item.key}>
                  <Link
                    href={item.href as never}
                    onClick={(e) => {
                      click(item)(e);
                      setOpen(false);
                    }}
                    aria-current={active === item.key ? 'page' : undefined}
                    className={cn(
                      'focus-ring flex flex-col items-center gap-2 rounded-2xl border px-2 py-4 text-center text-xs',
                      active === item.key
                        ? 'border-[color:var(--color-blush-300)] bg-[color:var(--color-blush-50)] text-[color:var(--color-blush-800)]'
                        : 'border-[color:var(--color-border)] bg-white text-[color:var(--color-ink-700)]',
                    )}
                  >
                    <item.icon className="h-5 w-5" strokeWidth={1.8} aria-hidden />
                    {t(`items.${item.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      <nav
        data-bottom-bar
        aria-label={t('label')}
        className="fixed inset-x-0 bottom-0 z-50 flex justify-around border-t border-[color:var(--color-border)] bg-[color:color-mix(in_oklab,var(--color-surface)_92%,transparent)] px-1.5 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden"
      >
        {tabs.map((item) => {
          const on = active === item.key && !open;
          return (
            <Link
              key={item.key}
              href={item.href as never}
              aria-current={on ? 'page' : undefined}
              className={tabClass(on)}
            >
              <item.icon className="h-[21px] w-[21px]" strokeWidth={1.9} aria-hidden />
              {t(`short.${item.key}`)}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={tabClass(open || moreActive)}
        >
          <Ellipsis className="h-[21px] w-[21px]" strokeWidth={1.9} aria-hidden />
          {t('more')}
        </button>
      </nav>
    </>
  );
}
