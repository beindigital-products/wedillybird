import { getTranslations } from 'next-intl/server';
import { Gift, Phone, MessageCircle, BedDouble, ExternalLink } from 'lucide-react';
import { resolveSectionOrder, type InvitationSections } from '@/convex/lib/invitationSections';
import { Reveal } from './reveal';
import { InvitationSchedule } from './invitation-schedule';
import { InvitationGallery } from './invitation-gallery';
import { CopyField } from './copy-field';

const EYEBROW =
  'font-mono text-[10px] tracking-[0.32em] text-[color:var(--color-ink-500)] uppercase';

const CARD =
  'inv-suite-card inv-suite-insert paper-grain flex flex-col gap-5 rounded-3xl border border-[color:var(--color-border)] bg-white p-8 shadow-[var(--shadow-soft)]';

/**
 * Rubriques optionnelles de la page d'invitation, dans l'ordre choisi par le
 * couple : programme, galerie, histoire, tenue, hébergements, cadeaux, FAQ,
 * contacts. Une rubrique vide ou masquée n'est pas rendue (la page reste
 * sobre). Serveur pur, partagé entre la page publique, la marque blanche et
 * l'aperçu du couple.
 */
export async function InvitationExtras({
  sections,
  schedule,
  gallery,
}: {
  sections?: InvitationSections | null;
  schedule?: ReadonlyArray<{ time: string; title: string; note?: string }>;
  gallery?: ReadonlyArray<{ url: string; width?: number; height?: number }>;
}) {
  const t = await getTranslations('Invitation');
  const ids = resolveSectionOrder(sections);

  const blocks = ids.flatMap((id) => {
    switch (id) {
      case 'schedule': {
        const steps = (schedule ?? []).filter((s) => s.title.trim() || s.time.trim());
        if (steps.length === 0) return [];
        return [<InvitationSchedule key={id} schedule={steps} title={t('scheduleTitle')} />];
      }
      case 'gallery': {
        if (!gallery || gallery.length === 0) return [];
        return [
          <InvitationGallery
            key={id}
            photos={gallery}
            title={t('coupleGalleryTitle')}
            labels={{
              open: t('galleryOpen'),
              close: t('galleryClose'),
              prev: t('galleryPrev'),
              next: t('galleryNext'),
            }}
          />,
        ];
      }
      case 'story': {
        const s = sections?.story;
        if (!s?.text) return [];
        return [
          <section key={id} className="flex flex-col items-center gap-5 text-center">
            <span className={EYEBROW}>{t('storyEyebrow')}</span>
            <h2
              className="font-display text-balance italic"
              style={{ fontSize: 'clamp(1.6rem, 3.4vw, 2.4rem)', lineHeight: 1.1 }}
            >
              {s.title || t('storyTitle')}
            </h2>
            <p className="max-w-prose text-base leading-relaxed whitespace-pre-line text-[color:var(--color-ink-700)]">
              {s.text}
            </p>
          </section>,
        ];
      }
      case 'attire': {
        const a = sections?.attire;
        if (!a) return [];
        return [
          <section key={id} className={CARD}>
            <span className={EYEBROW}>{t('attireEyebrow')}</span>
            {a.text ? (
              <p className="text-base leading-relaxed whitespace-pre-line text-[color:var(--color-ink-700)]">
                {a.text}
              </p>
            ) : null}
            {a.colors && a.colors.length > 0 ? (
              <ul className="flex flex-wrap gap-3" aria-label={t('attireColors')}>
                {a.colors.map((c) => (
                  <li
                    key={c}
                    className="h-10 w-10 rounded-full border border-[color:var(--color-border-strong)] shadow-sm"
                    style={{ background: c }}
                    title={c}
                  />
                ))}
              </ul>
            ) : null}
          </section>,
        ];
      }
      case 'lodging': {
        const l = sections?.lodging;
        if (!l || l.length === 0) return [];
        return [
          <section key={id} className="flex flex-col gap-5">
            <span className={`${EYEBROW} text-center`}>{t('lodgingEyebrow')}</span>
            <ul className="flex flex-col gap-3">
              {l.map((h, i) => (
                <li
                  key={i}
                  className="flex items-start gap-4 rounded-2xl border border-[color:var(--color-border)] bg-white p-5"
                >
                  <BedDouble
                    className="mt-1 h-4 w-4 flex-shrink-0 text-[color:var(--invitation-accent)]"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                  <div className="flex flex-col gap-1">
                    <span className="text-base font-medium text-[color:var(--color-ink-900)]">
                      {h.name}
                    </span>
                    {h.note ? (
                      <span className="text-sm text-[color:var(--color-ink-500)]">{h.note}</span>
                    ) : null}
                    {h.url ? (
                      <a
                        href={h.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="focus-ring inline-flex items-center gap-1 text-sm text-[color:var(--color-ink-900)] underline underline-offset-4"
                      >
                        {t('lodgingLink')}
                        <ExternalLink className="h-3 w-3" aria-hidden />
                      </a>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>,
        ];
      }
      case 'gifts': {
        const g = sections?.gifts;
        if (!g) return [];
        return [
          <section key={id} className={CARD}>
            <div className="flex items-center gap-3">
              <Gift
                className="h-4 w-4 text-[color:var(--invitation-accent)]"
                strokeWidth={1.75}
                aria-hidden
              />
              <span className={EYEBROW}>{t('giftsEyebrow')}</span>
            </div>
            {g.message ? (
              <p className="text-base leading-relaxed whitespace-pre-line text-[color:var(--color-ink-700)]">
                {g.message}
              </p>
            ) : null}
            {g.holder ? <CopyFieldHolder label={t('giftsHolder')} value={g.holder} /> : null}
            {g.account ? (
              <CopyField
                label={t('giftsAccount')}
                value={g.account}
                copyLabel={t('copy')}
                copiedLabel={t('copied')}
              />
            ) : null}
            {g.bankNote ? (
              <p className="text-sm text-[color:var(--color-ink-500)]">{g.bankNote}</p>
            ) : null}
            {g.url ? (
              <a
                href={g.url}
                target="_blank"
                rel="noopener noreferrer"
                className="focus-ring inline-flex items-center justify-center gap-2 rounded-full border border-[color:var(--color-border-strong)] px-5 py-3 text-sm font-medium text-[color:var(--color-ink-900)]"
              >
                {t('giftsLink')}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </a>
            ) : null}
          </section>,
        ];
      }
      case 'faq': {
        const f = sections?.faq;
        if (!f || f.length === 0) return [];
        return [
          <section key={id} className="flex flex-col gap-5">
            <span className={`${EYEBROW} text-center`}>{t('faqEyebrow')}</span>
            <div className="flex flex-col gap-2">
              {f.map((item, i) => (
                <details
                  key={i}
                  className="group rounded-2xl border border-[color:var(--color-border)] bg-white px-5 py-4"
                >
                  <summary className="focus-ring cursor-pointer list-none text-base font-medium text-[color:var(--color-ink-900)]">
                    {item.q}
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-[color:var(--color-ink-700)]">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </section>,
        ];
      }
      case 'contacts': {
        const c = sections?.contacts;
        if (!c || c.length === 0) return [];
        return [
          <section key={id} className="flex flex-col gap-5">
            <span className={`${EYEBROW} text-center`}>{t('contactsEyebrow')}</span>
            <ul className="flex flex-col gap-3">
              {c.map((p, i) => {
                const digits = p.phone.replace(/\D/g, '');
                const wa = p.phone.trim().startsWith('+') ? `https://wa.me/${digits}` : null;
                return (
                  <li
                    key={i}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[color:var(--color-border)] bg-white p-5"
                  >
                    <div className="flex flex-col">
                      <span className="text-base font-medium text-[color:var(--color-ink-900)]">
                        {p.name}
                      </span>
                      {p.role ? (
                        <span className="text-sm text-[color:var(--color-ink-500)]">{p.role}</span>
                      ) : null}
                    </div>
                    <div className="flex gap-2">
                      <a
                        href={`tel:${p.phone.replace(/[^\d+]/g, '')}`}
                        className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-[color:var(--color-border-strong)] px-3.5 py-2 text-sm"
                      >
                        <Phone className="h-3.5 w-3.5" aria-hidden />
                        {t('contactCall')}
                      </a>
                      {wa ? (
                        <a
                          href={wa}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-[color:var(--color-border-strong)] px-3.5 py-2 text-sm"
                        >
                          <MessageCircle className="h-3.5 w-3.5" aria-hidden />
                          WhatsApp
                        </a>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>,
        ];
      }
    }
  });

  if (blocks.length === 0) return null;
  const firstInfo = blocks
    .map((b) => String(b.key))
    .find((k) => k !== 'schedule' && k !== 'gallery');

  return (
    <>
      {blocks.map((block, i) => {
        const id = String(block.key);
        // Ancres de la navigation de la page : programme, photos, puis une seule
        // entrée « Infos » pour toutes les rubriques d'information.
        const label =
          id === 'schedule'
            ? t('navProgramme')
            : id === 'gallery'
              ? t('navPhotos')
              : id === firstInfo
                ? t('navInfos')
                : undefined;
        return (
          <div key={i} id={`wp-${id}`} data-wp-nav={label} className="scroll-mt-20">
            <Reveal>{block}</Reveal>
          </div>
        );
      })}
    </>
  );
}

function CopyFieldHolder({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className={EYEBROW}>{label}</span>
      <span className="text-base text-[color:var(--color-ink-900)]">{value}</span>
    </div>
  );
}
