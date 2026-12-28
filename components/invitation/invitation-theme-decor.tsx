import type { CinematicId } from './cinematics/registry';

/**
 * Décor ambiant de la PAGE d'invitation — prolonge l'ADN de la cinématique
 * choisie une fois celle-ci terminée (fond, motifs, particules discrètes).
 *
 * Couches `position: fixed` sous le contenu (le wrapper de contenu du shell
 * est en z-index 1) ; volontairement AUTONOME côté CSS
 * (`invitation-themes.css`) : le décor doit exister même quand la cinématique
 * ne se rejoue pas (retour de galerie → seen-skip, le composant de thème
 * n'est alors jamais chargé).
 */
export function InvitationThemeDecor({ theme }: { theme: CinematicId }) {
  // Le faire-part : la carte sortie de la boîte repose sur la nappe de lin
  // de la cinématique (sa dernière image, floutée sous un voile ivoire).
  if (theme === 'fairepart') {
    return (
      <div className="invd invd-fairepart" aria-hidden>
        <span className="invd-bg" />
      </div>
    );
  }

  // Le sceau : la carte sortie de l'enveloppe repose sur la nappe de lin
  // de la cinématique (tissage + lumière rasante, sans image).
  if (theme === 'seal') {
    return (
      <div className="invd invd-seal" aria-hidden>
        <span className="invd-bg" />
        <span className="invd-s-light" />
      </div>
    );
  }

  if (theme === 'royal') {
    return (
      <div className="invd invd-royal" aria-hidden>
        <span className="invd-bg" />
        <span className="invd-y-arch" />
        <span className="invd-y-col wl" />
        <span className="invd-y-col wr" />
        <span className="invd-y-candle ka" />
        <span className="invd-y-candle kb" />
        <span className="invd-dust d1" />
        <span className="invd-dust d2" />
        <span className="invd-dust d3" />
      </div>
    );
  }

  if (theme === 'floral') {
    return (
      <div className="invd invd-floral" aria-hidden>
        <span className="invd-bg" />
        <span className="invd-f-corner ca">
          {[0, 1, 2].map((i) => (
            <Bloom key={i} i={i} />
          ))}
        </span>
        <span className="invd-f-corner cb">
          {[0, 1, 2].map((i) => (
            <Bloom key={i} i={i} />
          ))}
        </span>
        <span className="invd-f-meadow" />
        <span className="invd-f-petal p1" />
        <span className="invd-f-petal p2" />
        <span className="invd-dust d1" />
        <span className="invd-dust d2" />
      </div>
    );
  }

  if (theme === 'cake') {
    return (
      <div className="invd invd-cake" aria-hidden>
        <span className="invd-bg" />
        <span className="invd-k-spot" />
        <span className="invd-k-pearls" />
        <span className="invd-dust d1" />
        <span className="invd-dust d2" />
        <span className="invd-dust d3" />
      </div>
    );
  }

  if (theme === 'voyage') {
    return (
      <div className="invd invd-voyage" aria-hidden>
        <span className="invd-bg" />
        <span className="invd-v-route" />
        <span className="invd-v-plane">
          <i className="w1" />
          <i className="w2" />
        </span>
        <span className="invd-v-cloud c1" />
        <span className="invd-v-cloud c2" />
        <span className="invd-v-cloud c3" />
      </div>
    );
  }

  if (theme === 'theatre') {
    return (
      <div className="invd invd-theatre" aria-hidden>
        <span className="invd-bg" />
        <span className="invd-t-moon" />
        {STARS8.map((s, i) => (
          <span
            key={i}
            className="invd-t-star"
            style={{ left: `${s.x}%`, top: `${s.y}%`, animationDelay: `${s.d}s` }}
          />
        ))}
        <span className="invd-t-cone" />
        <span className="invd-t-wing wl" />
        <span className="invd-t-wing wr" />
      </div>
    );
  }

  if (theme === 'etoiles') {
    return (
      <div className="invd invd-etoiles" aria-hidden>
        <span className="invd-bg" />
        <span className="invd-s-milky" />
        {STARS10.map((s, i) => (
          <span
            key={i}
            className="invd-s-star"
            style={{ left: `${s.x}%`, top: `${s.y}%`, animationDelay: `${s.d}s` }}
          />
        ))}
        <span className="invd-s-shoot" />
      </div>
    );
  }

  if (theme === 'lanternes') {
    return (
      <div className="invd invd-lanternes" aria-hidden>
        <span className="invd-bg" />
        {[
          { x: 12, y: 68, d: 0, s: 1 },
          { x: 84, y: 30, d: 3.2, s: 0.8 },
          { x: 68, y: 78, d: 6.1, s: 0.65 },
        ].map((l, i) => (
          <span
            key={i}
            className="invd-l-lant"
            style={
              {
                left: `${l.x}%`,
                top: `${l.y}%`,
                scale: `${l.s}`,
                animationDelay: `${l.d}s`,
              } as React.CSSProperties
            }
          />
        ))}
        <span className="invd-l-fly a" />
        <span className="invd-l-fly b" />
      </div>
    );
  }

  if (theme === 'rivage') {
    return (
      <div className="invd invd-rivage" aria-hidden>
        <span className="invd-bg" />
        <span className="invd-r-sea">
          <i className="foam" />
        </span>
        <span className="invd-r-shell" />
        <span className="invd-r-star" />
      </div>
    );
  }

  if (theme === 'feux') {
    return (
      <div className="invd invd-feux" aria-hidden>
        <span className="invd-bg" />
        <span className="invd-w-trees" />
        <span className="invd-w-far a" />
        <span className="invd-w-far b" />
        <span className="invd-w-ember e1" />
        <span className="invd-w-ember e2" />
      </div>
    );
  }

  if (theme === 'deco') {
    return (
      <div className="invd invd-deco" aria-hidden>
        <span className="invd-bg" />
        <span className="invd-d-frame" />
        <span className="invd-d-fan">
          {[-52, -26, 0, 26, 52].map((a, i) => (
            <i key={i} style={{ rotate: `${a}deg` }} />
          ))}
        </span>
        <span className="invd-d-bub b1" />
        <span className="invd-d-bub b2" />
        <span className="invd-d-bub b3" />
      </div>
    );
  }

  // Le vinyle : la carte repose sur le lin, sous la platine de noyer (dernière
  // image du film, floutée sous un voile ivoire).
  if (theme === 'vinyle') {
    return (
      <div className="invd invd-vinyle" aria-hidden>
        <span className="invd-bg" />
      </div>
    );
  }

  // La flamme : la bougie veille au-dessus de la carte, le crépuscule autour.
  if (theme === 'flamme') {
    return (
      <div className="invd invd-flamme" aria-hidden>
        <span className="invd-bg" />
        <span className="invd-fl-dusk" />
        <span className="invd-fl-glow" />
      </div>
    );
  }

  // Le vitrail : la pierre claire de la chapelle, et les flaques de lumière
  // colorée qui glissent lentement dessus.
  if (theme === 'vitrail') {
    return (
      <div className="invd invd-vitrail" aria-hidden>
        <span className="invd-bg" />
        <span className="invd-vt-pool p1" />
        <span className="invd-vt-pool p2" />
        <span className="invd-vt-pool p3" />
        <span className="invd-vt-pool p4" />
      </div>
    );
  }

  // L'escale : le ciel au-dessus des nuages, de l'horizon doré au bleu pâle.
  if (theme === 'escale') {
    return (
      <div className="invd invd-escale" aria-hidden>
        <span className="invd-bg" />
        <span className="invd-es-sun" />
        <span className="invd-es-bank far" />
        <span className="invd-es-bank near" />
      </div>
    );
  }

  // Le champagne : drapé ivoire, lueur dorée et quelques bulles fines.
  if (theme === 'champagne') {
    return (
      <div className="invd invd-champagne" aria-hidden>
        <span className="invd-bg" />
        <span className="invd-ch-glow" />
        {BUBBLES.map((b, i) => (
          <span
            key={i}
            className="invd-ch-bub"
            style={
              {
                left: `${b.x}%`,
                bottom: `${b.y}%`,
                scale: `${b.s}`,
                animationDelay: `${b.d}s`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    );
  }

  // La riviera : mur chaulé, bande de mer en haut, ombre d'un rameau de citronnier.
  if (theme === 'riviera') {
    return (
      <div className="invd invd-riviera" aria-hidden>
        <span className="invd-bg" />
        <span className="invd-rv-sea" />
        <span className="invd-rv-branch">
          {LEAVES.map((l, i) => (
            <i
              key={i}
              style={{ left: `${l.x}px`, top: `${l.y}px`, rotate: `${l.r}deg`, scale: `${l.s}` }}
            />
          ))}
        </span>
      </div>
    );
  }

  // Le riad : heure bleue du patio, arc outrepassé en filigrane et la lumière
  // ajourée des lanternes de laiton sur les murs.
  if (theme === 'riad') {
    return (
      <div className="invd invd-riad" aria-hidden>
        <span className="invd-bg" />
        <span className="invd-ri-arch" />
        <span className="invd-ri-jamb" />
        <span className="invd-ri-lace la" />
        <span className="invd-ri-lace lb" />
        <span className="invd-dust d1" />
        <span className="invd-dust d3" />
      </div>
    );
  }

  // Le livre : la page repose sur la toile ivoire de la reliure.
  if (theme === 'livre') {
    return (
      <div className="invd invd-livre" aria-hidden>
        <span className="invd-bg" />
      </div>
    );
  }

  // La machine à écrire : la feuille posée sur le bureau de bois.
  if (theme === 'machine') {
    return (
      <div className="invd invd-machine" aria-hidden>
        <span className="invd-bg" />
      </div>
    );
  }

  // La boule à facettes : salle de bal prune, éclats de lumière qui dérivent.
  if (theme === 'disco') {
    return (
      <div className="invd invd-disco" aria-hidden>
        <span className="invd-bg" />
        <span className="invd-dc-beam" />
        {SPECKS.map((k, i) => (
          <span
            key={i}
            className="invd-dc-speck"
            style={
              {
                left: `${k.x}%`,
                top: `${k.y}%`,
                scale: `${k.s}`,
                animationDelay: `${k.d}s`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    );
  }

  // Thèmes sans décor ambiant dédié (ex. jardin-japonais) → pas de couche décor.
  return null;
}

/** Bulles de champagne : fines, près des bords, jamais sous le texte. */
const BUBBLES = [
  { x: 6, y: 8, s: 1, d: 0 },
  { x: 11, y: 30, s: 0.7, d: 3.4 },
  { x: 90, y: 14, s: 0.85, d: 1.8 },
  { x: 94, y: 40, s: 0.6, d: 5.6 },
  { x: 84, y: 2, s: 1.1, d: 7.2 },
];

/** Feuilles du rameau de citronnier (ombre portée, coin haut droit). */
const LEAVES = [
  { x: 0, y: 6, r: -18, s: 1 },
  { x: 34, y: 0, r: 24, s: 0.85 },
  { x: 52, y: 30, r: -42, s: 1.1 },
  { x: 86, y: 18, r: 12, s: 0.9 },
  { x: 104, y: 52, r: -28, s: 1 },
  { x: 22, y: 48, r: 58, s: 0.75 },
];

/** Éclats de la boule à facettes. */
const SPECKS = [
  { x: 9, y: 12, s: 1, d: 0 },
  { x: 27, y: 31, s: 0.6, d: 2.2 },
  { x: 88, y: 9, s: 0.8, d: 4.1 },
  { x: 72, y: 26, s: 1.2, d: 1.2 },
  { x: 93, y: 47, s: 0.7, d: 5.3 },
  { x: 6, y: 58, s: 0.9, d: 3.3 },
  { x: 18, y: 84, s: 0.65, d: 6.4 },
  { x: 81, y: 76, s: 1, d: 0.7 },
  { x: 55, y: 93, s: 0.75, d: 4.8 },
];

const STARS8 = [
  { x: 8, y: 10, d: 0 },
  { x: 22, y: 22, d: 1.4 },
  { x: 38, y: 8, d: 2.6 },
  { x: 58, y: 16, d: 0.8 },
  { x: 76, y: 7, d: 1.9 },
  { x: 90, y: 20, d: 3.1 },
  { x: 14, y: 34, d: 2.2 },
  { x: 84, y: 36, d: 0.4 },
];

const STARS10 = [...STARS8, { x: 46, y: 30, d: 3.7 }, { x: 66, y: 40, d: 1.1 }];

/** Petite fleur de coin (6 pétales + cœur doré). */
function Bloom({ i }: { i: number }) {
  return (
    <span className={`invd-bloom b${i}`}>
      {[0, 1, 2, 3, 4, 5].map((p) => (
        <i key={p} style={{ rotate: `${p * 60}deg` }} />
      ))}
      <em />
    </span>
  );
}
