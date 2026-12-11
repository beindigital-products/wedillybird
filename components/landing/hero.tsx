import { HeroStage } from './hero-stage';

/**
 * Landing — Hero V7 (refonte déc. 2026) : une page, deux portes.
 *
 * Cible première : les wedding planners (décision fondateur du 2026-12-10,
 * doc « Script marketing et tarification 2027 », §4.6). Le hero porte un
 * sélecteur d'audience à la place du surtitre :
 *
 *  - « J'organise des mariages » (défaut, rendu serveur) : la promesse du
 *    script, le prix « 79 € HT par mariage, sans abonnement », une démo de
 *    15 minutes et l'invitation de démonstration, un tableau du jour J.
 *  - « Je me marie » : titre couple, téléphone qui rejoue la plaque du Sceau.
 *
 * Contrainte d'audit (sept. 2026) : le CTA principal reste visible SANS
 * scroller à 1440×900 et 390×844, bannière cookies comprise. Le sélecteur
 * remplace le surtitre, il n'ajoute pas de hauteur.
 *
 * Le contenu « planner » est celui du premier rendu : le titre est visible sans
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
