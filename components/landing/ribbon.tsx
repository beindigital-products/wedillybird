import { useTranslations } from 'next-intl';

/**
 * Landing — ruban défilant sous le hero : les cinq univers et ce que comprend
 * le produit, en Bodoni italique séparés par des fleurons or. Pure CSS
 * (`landing-marquee` dans globals.css), deux copies du contenu pour une
 * boucle sans couture ; figé avec `prefers-reduced-motion`.
 */
export function LandingRibbon() {
  const t = useTranslations('Landing.ribbon');
  const tThemes = useTranslations('InvitationDesign.themes');
  const items = [
    tThemes('seal.name'),
    t('rsvp'),
    tThemes('floral.name'),
    t('qr'),
    tThemes('fairepart.name'),
    t('music'),
    tThemes('royal.name'),
    t('table'),
    tThemes('lanternes.name'),
    t('gallery'),
  ];

  return (
    <section
      aria-label={t('label')}
      className="relative overflow-hidden border-y border-[color:var(--color-border)] bg-[color:var(--color-ink-900)] py-5"
    >
      <div className="landing-marquee flex w-max">
        {[0, 1].map((copy) => (
          <ul
            key={copy}
            aria-hidden={copy === 1}
            className="flex shrink-0 items-center gap-10 pr-10"
          >
            {items.map((item) => (
              <li key={item} className="flex items-center gap-10 whitespace-nowrap">
                <span
                  className="font-display text-2xl italic sm:text-3xl"
                  style={{ color: 'oklch(95% 0.012 80)', letterSpacing: '-0.02em' }}
                >
                  {item}
                </span>
                <span aria-hidden style={{ color: 'oklch(78% 0.075 78)' }}>
                  ✦
                </span>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </section>
  );
}
