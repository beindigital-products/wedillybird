import type { Metadata } from 'next';
import { parsePlanIntent, intentToQuery } from '@/lib/auth/plan-intent';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { getSession } from '@/lib/auth/session';
import { convexApi, getAuthedConvexClient } from '@/lib/auth/convex-server';
import { ProShell } from '@/components/pro/pro-shell';
import { OrgOnboardingForm } from '@/components/pro/org-onboarding-form';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Pro' });
  return { title: t('onboardingTitle') };
}

export default async function ProOnboardingPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ plan?: string; billing?: string }>;
}) {
  const { locale } = await params;
  const { plan, billing } = await searchParams;
  const intent = parsePlanIntent(plan, billing);
  const proIntent = intent?.kind === 'pro' ? intent : null;
  setRequestLocale(locale);

  const session = await getSession();
  if (!session) redirect({ href: '/sign-in', locale });

  const convex = getAuthedConvexClient();
  const existing = await convex.query(convexApi.myOrganization, {
    userId: session!.userId,
  });
  if (existing) redirect({ href: '/pro/dashboard', locale });

  const user = await convex.query(convexApi.currentUser, { userId: session!.userId });
  if (!user || (user.role !== 'pro' && user.role !== 'admin')) {
    redirect({ href: '/dashboard', locale });
  }

  const t = await getTranslations('Pro');
  const tp = await getTranslations('ProPages');

  return (
    <ProShell userName={user!.fullName}>
      <div className="container-page mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-8 py-16">
        <header className="flex flex-col items-center gap-3 text-center">
          <span className="font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-blush-300)] uppercase">
            {tp('onboardingEyebrow')}
          </span>
          <h1
            className="font-display text-balance italic"
            style={{
              fontSize: 'clamp(1.875rem, 3.5vw, 2.5rem)',
              lineHeight: 1.05,
              letterSpacing: '-0.022em',
              color: 'var(--color-foreground)',
            }}
          >
            {t('onboardingTitle')}
          </h1>
          <p className="text-sm leading-relaxed text-[color:var(--color-muted-foreground)] sm:text-base">
            {t('onboardingSubtitle')}
          </p>
        </header>
        <OrgOnboardingForm planQuery={proIntent ? intentToQuery(proIntent) : undefined} />
      </div>
    </ProShell>
  );
}
