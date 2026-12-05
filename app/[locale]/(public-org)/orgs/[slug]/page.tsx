import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { convexApi, getConvexServerClient } from '@/lib/auth/convex-server';
import { pageTitle } from '@/lib/seo/page-title';

export const generateMetadata = pageTitle('publicOrg');

export const dynamic = 'force-dynamic';

/**
 * Accueil d'une agence sous son sous-domaine : `<slug>.wedillybird.com/`.
 *
 * Sans cette page, la racine du sous-domaine répondait 404 (FON-007) alors que
 * le lien partagé par l'agence est souvent juste son adresse. Page volontairement
 * sobre : le branding (logo, couleurs) est posé par le layout `(public-org)` ;
 * ici le nom de l'agence et la consigne pour retrouver une invitation, qui reste
 * accessible uniquement par le lien personnel envoyé par les mariés.
 */
export default async function PublicOrgHomePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const org = await getConvexServerClient().query(convexApi.findOrgBySlug, { slug });
  if (!org) notFound();

  const t = await getTranslations('OrgPublic');

  return (
    <section className="container-page flex flex-col items-center gap-4 py-20 text-center">
      <h1
        className="font-display text-4xl italic md:text-5xl"
        style={{ color: 'var(--brand-primary, var(--color-foreground))' }}
      >
        {org.name}
      </h1>
      <p className="max-w-md text-[color:var(--color-ink-700)]">{t('homeIntro')}</p>
    </section>
  );
}
