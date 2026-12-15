import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { WedillybirdLogo } from '@/components/brand/wedillybird-logo';
import { LocaleSwitcher } from '@/components/layout/locale-switcher';
import { CurrencySwitcher } from '@/components/layout/currency-switcher';
import { FooterSwitch } from '@/components/layout/footer-switch';
import { NewsletterForm } from '@/components/landing/newsletter-form';
import { publisherSignature } from '@/lib/legal/entity';

// Un lien = une page qui existe et qui tient sa promesse. Les entrées « API &
// intégrations », « Lieux de réception », « Agences » (toutes vers /pros) et le
// journal sans articles ont été retirées (audit sept. 2026) ; elles reviendront
// avec le contenu correspondant.
const PRODUCT_LINKS = [
  { key: 'features', href: '/#features' as const },
  { key: 'pricing', href: '/#pricing' as const },
  { key: 'demo', href: '/demo' as const },
  { key: 'templates', href: '/templates' as const },
] as const;

const PROS_LINKS = [{ key: 'planners', href: '/pros' as const }] as const;

const RESOURCES_LINKS = [
  { key: 'guides', href: '/guides' as const },
  { key: 'guide', href: '/guide' as const },
  { key: 'faq', href: '/faq' as const },
  { key: 'support', href: '/contact' as const },
] as const;

const LEGAL_LINKS = [
  { key: 'terms', href: '/legal/terms' as const },
  { key: 'privacy', href: '/legal/privacy' as const },
  { key: 'cookies', href: '/legal/cookies' as const },
  { key: 'mentions', href: '/legal/mentions' as const },
  { key: 'rgpd', href: '/legal/privacy' as const },
] as const;

/**
 * Pied de page du site. Sur la page d'un invité et sur l'aperçu couple, il
 * cède la place à une ligne discrète (VIS-005 / INT-029).
 */
export function LandingFooterRich() {
  return <FooterSwitch rich={<FooterRichFull />} minimal={<InvitationMinimalFooter />} />;
}

function InvitationMinimalFooter() {
  const t = useTranslations('Landing.footer');
  const tCommon = useTranslations('Common');
  return (
    <footer className="border-t border-[color:var(--color-border)] bg-[color:var(--color-ivory-100)]">
      <div className="container-page flex flex-col items-center justify-between gap-3 py-6 text-center text-sm text-[color:var(--color-ink-500)] sm:flex-row sm:text-start">
        <p>{t('invitationNote')}</p>
        <Link
          href="/"
          className="focus-ring font-medium text-[color:var(--color-ink-900)] underline underline-offset-4 hover:text-[color:var(--color-blush-700)]"
        >
          {tCommon('appName')}
        </Link>
      </div>
    </footer>
  );
}

function FooterRichFull() {
  const t = useTranslations('Landing.footer');
  const tCommon = useTranslations('Common');
  const tFooter = useTranslations('Footer');
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[color:var(--color-border)] bg-[color:var(--color-ivory-100)]">
      <div className="container-page py-20">
        {/* Block top : tagline + newsletter */}
        <div className="grid gap-12 border-b border-[color:var(--color-border)] pb-14 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
          <div className="flex flex-col gap-5">
            <Link
              href="/"
              className="focus-ring inline-flex items-center"
              aria-label={tCommon('appName')}
            >
              <WedillybirdLogo />
            </Link>
            <p className="max-w-md text-sm leading-relaxed text-[color:var(--color-ink-500)]">
              {t('tagline')}
            </p>
          </div>

          <div className="flex flex-col gap-4">
            <h2
              className="font-display text-2xl"
              style={{ letterSpacing: '-0.018em', lineHeight: 1.1, color: 'var(--color-ink-900)' }}
            >
              {t('newsletterTitle')}
            </h2>
            <p className="text-sm text-[color:var(--color-ink-500)]">{t('newsletterSubtitle')}</p>
            <NewsletterForm />
          </div>
        </div>

        {/* Block middle : 4 colonnes liens cliquables */}
        <div className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
          <FooterColumn
            title={t('columns.product.title')}
            links={PRODUCT_LINKS.map((l) => ({
              ...l,
              label: t(`columns.product.links.${l.key}`),
            }))}
          />
          <FooterColumn
            title={t('columns.pros.title')}
            links={PROS_LINKS.map((l) => ({
              ...l,
              label: t(`columns.pros.links.${l.key}`),
            }))}
          />
          <FooterColumn
            title={t('columns.resources.title')}
            links={RESOURCES_LINKS.map((l) => ({
              ...l,
              label: t(`columns.resources.links.${l.key}`),
            }))}
          />
          <FooterColumn
            title={t('columns.legal.title')}
            links={LEGAL_LINKS.map((l) => ({
              ...l,
              label: t(`columns.legal.links.${l.key}`),
            }))}
          />
        </div>

        {/* Block langue + devise + paiements */}
        <div className="flex flex-col gap-6 border-t border-[color:var(--color-border)] pt-10 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <LocaleSwitcher />
            <span aria-hidden className="h-5 w-px bg-[color:var(--color-border)]" />
            <CurrencySwitcher />
          </div>
          <div className="flex flex-col gap-2 lg:items-end">
            <span className="font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase">
              {t('payments')}
            </span>
            <div className="flex items-center gap-4">
              <span className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5 text-xs font-bold tracking-wide text-[#635bff]">
                Stripe
              </span>
            </div>
          </div>
        </div>

        {/* Copyright */}
        <div className="mt-10 border-t border-[color:var(--color-border)] pt-8 font-mono text-[10px] tracking-[0.24em] text-[color:var(--color-ink-500)] uppercase">
          © {year} Wedillybird · {t('rights')} ·{' '}
          {tFooter('publishedBy', { value: publisherSignature() })}
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: ReadonlyArray<{ key: string; label: string; href: string }>;
}) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-mono text-[11px] font-semibold tracking-[0.24em] text-[color:var(--color-ink-900)] uppercase">
        {title}
      </h3>
      <ul className="flex flex-col gap-2">
        {links.map((link) => (
          <li key={link.key}>
            <Link
              href={link.href}
              className="text-sm text-[color:var(--color-ink-500)] transition-colors hover:text-[color:var(--color-blush-700)]"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
