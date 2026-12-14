import type { getTranslations } from 'next-intl/server';
import type { LucideIcon } from 'lucide-react';
import { AlarmClock, ArrowRight, CalendarHeart, FilePen, MailQuestion, Sun } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import type { FocusItem } from '@/lib/pro/today-focus';

const META: Record<FocusItem['kind'], { Icon: LucideIcon; tint: string; fg: string }> = {
  overdue: { Icon: AlarmClock, tint: 'oklch(30% 0.06 25)', fg: 'oklch(80% 0.09 22)' },
  dayOf: { Icon: CalendarHeart, tint: 'oklch(30% 0.05 78)', fg: 'oklch(84% 0.08 80)' },
  replies: { Icon: MailQuestion, tint: 'oklch(29% 0.05 20)', fg: 'var(--color-blush-300)' },
  deadline: { Icon: AlarmClock, tint: 'oklch(28% 0.03 280)', fg: 'oklch(82% 0.05 280)' },
  drafts: { Icon: FilePen, tint: 'oklch(28% 0.03 145)', fg: 'oklch(82% 0.07 145)' },
};

/**
 * Bandeau « À faire maintenant » du cockpit : au plus trois cartes, chacune
 * une action concrète et cliquable en entier. Sans urgence, une seule ligne
 * calme le dit : jamais de bloc vide. Composant synchrone : le traducteur
 * vient du cockpit (rendu testable sans contexte de requête).
 */
export function TodayFocus({ items, t }: { items: FocusItem[]; t: T }) {
  return (
    <section aria-labelledby="today-focus-title" className="flex flex-col gap-3">
      <h2
        id="today-focus-title"
        className="font-display text-xl text-[color:var(--color-foreground)]"
      >
        {t('title')}
      </h2>
      {items.length === 0 ? (
        <p className="flex items-center gap-3 rounded-2xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-5 py-4 text-sm text-[color:var(--color-muted-foreground)]">
          <Sun className="h-4 w-4 flex-shrink-0 text-[color:var(--color-gold-500)]" aria-hidden />
          {t('calm')}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {items.map((item, i) => {
            const { Icon, tint, fg } = META[item.kind];
            const copy = textFor(item, t);
            return (
              <li key={`${item.kind}-${i}`}>
                <Link
                  href={item.href as never}
                  className="focus-ring group flex h-full flex-col gap-4 rounded-2xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5 transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-[color:var(--color-border-strong)] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <span
                    aria-hidden
                    className="flex h-10 w-10 items-center justify-center rounded-xl"
                    style={{ background: tint, color: fg }}
                  >
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  </span>
                  <span className="flex flex-1 flex-col gap-1">
                    <span className="font-display text-lg leading-snug text-[color:var(--color-foreground)]">
                      {copy.title}
                    </span>
                    <span className="text-sm text-[color:var(--color-muted-foreground)]">
                      {copy.line}
                    </span>
                  </span>
                  <span
                    className="inline-flex items-center gap-1.5 text-sm font-medium"
                    style={{ color: fg }}
                  >
                    {copy.cta}
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      strokeWidth={2}
                      aria-hidden
                    />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

type T = Awaited<ReturnType<typeof getTranslations<'Pro.main.today'>>>;

function textFor(item: FocusItem, t: T): { title: string; line: string; cta: string } {
  switch (item.kind) {
    case 'overdue':
      return {
        title: t('overdue.title', { count: item.count }),
        line: t('overdue.line'),
        cta: t('overdue.cta'),
      };
    case 'dayOf':
      return {
        title: t('dayOf.title', { days: item.days }),
        line: t('dayOf.line', { couple: item.couple }),
        cta: t('dayOf.cta'),
      };
    case 'replies':
      return {
        title: t('replies.title', { pending: item.pending }),
        line: t('replies.line', { couple: item.couple, days: item.days }),
        cta: t('replies.cta'),
      };
    case 'deadline':
      return {
        title: t('deadline.title', { title: item.title }),
        line: t('deadline.line', { couple: item.couple, days: item.days }),
        cta: t('deadline.cta'),
      };
    case 'drafts':
      return {
        title: t('drafts.title', { count: item.count }),
        line: t('drafts.line'),
        cta: t('drafts.cta'),
      };
  }
}
