import { HeroStage } from './hero-stage';

/**
 * Landing — Hero V7 (refonte déc. 2026) : une page, deux portes.
 *
 * La stratégie de lancement vise d'abord les wedding planners indépendants
 * (`.context/strategie-marketing-2026-12.md`, §4.1) sans abandonner les
 * couples. Le hero porte donc un sélecteur d'audience à la place du surtitre :
 *
 *  - « Je me marie » (défaut, rendu serveur) : titre historique conservé,
 *    téléphone qui rejoue la plaque filmée du Sceau, tirages inclinés.
 *  - « J'organise des mariages » : la catégorie où Wedillybird est seul — les
 *    invités, de l'invitation à l'entrée de la salle — le prix au mariage, et
 *    un tableau du jour J à la place du téléphone.
 *
 * Contrainte d'audit (sept. 2026) : le CTA principal reste visible SANS
 * scroller à 1440×900 et 390×844, bannière cookies comprise. Le sélecteur
 * remplace le surtitre, il n'ajoute pas de hauteur.
 *
 * Le contenu « couple » est celui du premier rendu : le titre est visible sans
 * attendre l'hydratation (PERF-001).
 */
export function LandingHero() {
  return (
    <section className="relative isolate overflow-hidden">
      {/* Lavis blush + champagne sur l'ivoire, grain papier */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10"
        style={{
          background: [
            'radial-gradient(42% 55% at 78% 42%, oklch(93% 0.04 22 / 85%) 0%, transparent 70%)',
            'radial-gradient(30% 40% at 96% 92%, oklch(93% 0.04 80 / 70%) 0%, transparent 70%)',
            'radial-gradient(35% 45% at 0% 0%, oklch(96% 0.02 85) 0%, transparent 70%)',
            'var(--color-ivory-50)',
          ].join(', '),
        }}
      />
      <div aria-hidden className="paper-grain pointer-events-none absolute inset-0 -z-10" />
      <HeroStage />
    </section>
  );
}
