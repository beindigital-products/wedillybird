import { useTranslations } from 'next-intl';

/**
 * Landing — chapitre « Tout ce qui est inclus ».
 *
 * La page parlait surtout de l'invitation : ce sommaire montre l'offre
 * entière, en trois colonnes rangées par destinataire (les invités, le couple
 * avec son planner, l'activité du planner). Chaque ligne nomme un outil et dit
 * en une phrase ce qu'il fait. Rendu serveur, aucune interactivité.
 */
const GROUPS = [
  { key: 'guests', items: ['invitation', 'reply', 'door', 'photos'] },
  { key: 'wedding', items: ['list', 'reminders', 'seating', 'planning'] },
  { key: 'agency', items: ['overview', 'clients', 'budget', 'brand'] },
] as const;

const NUMERALS = ['i.', 'ii.', 'iii.'] as const;

export function LandingOfferMap() {
  const t = useTranslations('Landing.offer');

  return (
    <section id="offer" className="paper-grain relative bg-[color:var(--color-ivory-50)] py-32">
      <div className="container-page">
        <span className="mb-10 inline-block font-mono text-[11px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase">
          {t('chapter')}
        </span>

        <header className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:gap-16">
          <div className="flex flex-col gap-7">
            <span className="text-xs font-medium tracking-[0.24em] text-[color:var(--color-gold-700)] uppercase">
              {t('eyebrow')}
            </span>
            <h2
              className="font-display text-balance italic"
              style={{
                fontSize: 'clamp(2.25rem, 5vw, 3.75rem)',
                lineHeight: 1.02,
                letterSpacing: '-0.025em',
                color: 'var(--color-ink-900)',
              }}
            >
              {t('title')}
            </h2>
          </div>
          <p className="max-w-md text-base leading-relaxed text-[color:var(--color-ink-700)] sm:text-lg">
            {t('subtitle')}
          </p>
        </header>

        <div className="mt-20 grid gap-x-12 gap-y-16 lg:grid-cols-3">
          {GROUPS.map((group, g) => (
            <div key={group.key}>
              <div className="flex items-baseline gap-3 border-b border-[color:var(--color-ink-900)] pb-4">
                <span
                  aria-hidden
                  className="font-display text-2xl italic"
                  style={{ color: 'var(--color-gold-700)' }}
                >
                  {NUMERALS[g]}
                </span>
                <p className="font-mono text-[11px] tracking-[0.28em] text-[color:var(--color-ink-700)] uppercase">
                  {t(`groups.${group.key}.label`)}
                </p>
              </div>
              <ul>
                {group.items.map((item) => (
                  <li
                    key={item}
                    className="border-b border-[color:var(--color-border)] py-6 transition-colors duration-300 hover:border-[color:var(--color-gold-500)]"
                  >
                    <p
                      className="font-display text-[color:var(--color-ink-900)] italic"
                      style={{ fontSize: 'clamp(1.5rem, 2vw, 1.875rem)', lineHeight: 1.1 }}
                    >
                      {t(`groups.${group.key}.${item}.name`)}
                    </p>
                    <p className="mt-2 text-[15px] leading-relaxed text-[color:var(--color-ink-700)]">
                      {t(`groups.${group.key}.${item}.desc`)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
