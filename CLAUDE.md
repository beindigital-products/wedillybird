@AGENTS.md

# Wedillybird — Règles projet

## Pricing — source de vérité (v3, validée par le fondateur le 2026-12-11)

La grille v3 vient du doc « Wedillybird — Script marketing et tarification 2027 » (options B couples et pros). Le **code** est la source de vérité : `lib/payments/plans.ts` (couples), `lib/payments/subscriptions.ts` (pros), miroirs Convex `convex/lib/guestCap.ts`, `convex/lib/entitlements.ts`, `convex/lib/eventPlan.ts`, `convex/lib/creditPacks.ts`. `.context/pricing-v2.md` n'existe pas et la grille v2 est caduque.

- **Cible première : wedding planners** (B2B2C). Couples en second sur le même site.
- **Pas de tier gratuit.** Création gratuite, paiement à l'envoi des invitations.
- **Couples (one-shot, prix TTC)** :
  - Essentiel **49 € / $59** — 120 invités — univers Sceau, WhatsApp, RSVP, rappels, QR, check-in — sans galerie
  - Signature **89 € / $99** (recommandé) — 250 invités — tous les univers, musique et photo, plan de table, questions RSVP
  - Prestige **149 € / $169** (id technique `premium`) — 400 invités — galerie partagée 12 mois, recherche par visage, ZIP des originaux
  - Complément après le mariage **+29 € / +$35** (Prestige) — galerie 5 ans + archive HD
- **Pros (prix affichés HT, TVA 20 % ajoutée au paiement en EUR via `proChargeMinor`)** :
  - Crédits mariage : 1 mariage **79 € / $89**, pack 5 **349 € / $389**, pack 12 **749 € / $829** (marque blanche 24 mois)
  - Studio annuel **1 190 € / $1 329** par an, usage raisonnable 30 mariages (tier technique `agency`, annuel seulement)
  - 200 invités par mariage pro, dépassement **0,20 € HT / invité**
  - Starter / Business / Agency mensuels ne sont plus vendus (types gardés pour les abonnés existants)
  - Programme « planners fondateurs » **retiré** (décision 2026-12-11) : ne pas le mentionner.
- **Stripe** : l'app lit uniquement les Prices versionnés `STRIPE_PRICE_V3_*` (créés par `scripts/sync-stripe-prices.ts`, contrôlés par `scripts/verify-stripe-prices.ts`). Sans eux, le checkout facture le montant du catalogue via `price_data`. Ne jamais lancer ces scripts en live sans le fondateur.
- **Règles transverses** : remboursement 100 % sous 7 j si l'event n'est pas envoyé, report gratuit en cas d'annulation.
- **Règle devise (impérative)** : la devise suit le **pays de facturation** (géoIP, cookie `wbb_ccy` via `proxy.ts` → `currencyForCountry`), **jamais la langue d'UI**. L'USD est posé en valeur marché, **toujours ≥ l'équivalent EUR converti**. Prix US affichés HT (`Plans.usTaxNote`).

## Direction de design (V2)

**Source de vérité** : le code — `app/globals.css` (design tokens OKLCH, thèmes) et `app/[locale]/layout.tsx` (polices) — distillé dans **`DESIGN.md`** (design system complet, à fournir aux outils de design). `.context/redesign-direction.md` est **historique/périmé** : en cas de conflit, le code et `DESIGN.md` priment.

Direction « Wedillybird Bloom », **deux univers visuels stricts** :

- **Light « mariage éditorial »** → couple, invité, public, auth, **page d'invitation publique (= 50 % du WoW, Motion + GSAP)**, portail couple marque blanche. Palette claire blush / champagne / ivoire, accents gold ; ambiance papeterie premium (Aesop / Vogue Italia).
- **Dark « Linear-grade »** → back-office agence (dashboard pro, CRM, budget, prestataires, etc.), activé via `data-theme="dark"`. Dense, rigoureux ; charbon brun-violet + accents blush/gold conservés.

Typo : **Fraunces droite, axe SOFT 100** (display, h1-h3, jamais italique ; décision fondateur 2026-12-13 : les titres Bodoni italique étaient parfois illisibles ; emphase par la couleur) + **Bodoni Moda Italic** réservée à la papeterie d'invitation (`--font-stationery`, remappée sur `--font-display` dans `[data-inv-theme]`, `.inv-gate`, `.stationery-scope`) + **Geist Sans** (UI) + **Geist Mono** (QR, IDs, IBAN). Palette **OKLCH** Blush/Champagne/Ivory/Sage/Ink (les alias `terracotta` sont legacy, en cours de suppression — **ne pas** décrire la marque comme « terracotta »). Multi-tenant : override `--brand-500`, luminance contrainte 35-65 % (AA). `prefers-reduced-motion` respecté.

Toute proposition de modification UI doit respecter cette direction ou rouvrir le brainstorming.

## Conventions — rappel rapide

- **Commits Conventional Commits** stricts. Jamais de mention Claude/AI dans les commits, PRs, ou code.
- **Deux langues seulement : FR (défaut) + EN** (next-intl, décision fondateur 2026-12-09). Toute string UI existe dans `messages/fr.json` et `messages/en.json` ; ne pas réintroduire d'autre locale.
- **Convex en dev** : `unset CONVEX_DEPLOYMENT CONVEX_URL CONVEX_SITE_URL && export CONVEX_DEPLOYMENT="dev:capable-crocodile-720" && pnpx convex dev --once`. Ne jamais `pnpx convex deploy` (= prod).
- **Tests vitest** dans `tests/unit/...` (unitaires) et `tests/integration/...` (exécutent les vraies fonctions Convex en mémoire via `convex-test`). Tout commit doit garder la suite verte.
- **typedRoutes Next 16** actif : pour redirect vers URL externe utiliser `redirect(url as never)` ou wrapper.
- **Pas de Context React** : Zustand pour state global.
- **tsconfig root** exclut `convex/` et `infra/` (chacun a son propre tsconfig).

## État livré (avril 2026)

Sprints 1-11 livrés (auth WhatsApp, invités, RSVP, check-in offline, galerie, paiements one-shot, dashboard pro, AWS S3+CloudFront+SES+Rekognition+Sharp variants, Stripe Subscriptions, branding org, wildcard subdomain, WhatsApp invite). Voir PRs #12-#16 sur GitHub.

Bloqueurs prod externes (`BACKLOG.md`) : IAM scope-down, DNS wildcard Vercel, Meta template `team_invitation`, création des Stripe Prices v3 (`scripts/sync-stripe-prices.ts`, à lancer par le fondateur).

**Levés** (ne plus les traiter comme des blocages) : sortie de sandbox SES ✅ 2026-06-06 — accès production, on peut donc écrire à n'importe quelle adresse — et configuration du Stripe Customer Portal ✅, les deux vérifiés le 2026-06-12.

## Skill `caveman` — mandatory invocation

Invoke `caveman` immediately at the start of every turn, before any other tool.

- First tool call of the turn = `Skill` with `skill: caveman`. No file read, search, Bash, or exploration before it.
- Then apply caveman rules to every response in the turn (terse replies, technical substance intact).
- Only the user's "stop caveman" or "normal mode" disables the style.
- Code, commits, PR text, docs and issues stay in normal prose.

## Compte GitHub — uniquement `doums85`

Toujours le même utilisateur GitHub, `doums85` (Mamadou Faye Seck), pour chaque commit, chaque push et chaque pull request, y compris dans les sessions cloud de Claude. Vercel refuse les déploiements dont l'auteur n'a pas accès à l'équipe Vercel.

- Ne jamais commiter ni pousser sous une autre identité (`claude`, `noreply@anthropic.com`, un utilisateur créé par l'environnement, un auteur par défaut ou inconnu).
- Avant le premier commit d'une session, poser l'identité dans le dépôt : `git config user.name "Mamadou Faye Seck"` et `git config user.email "72397342+doums85@users.noreply.github.com"`.
- Après chaque commit, vérifier avec `git log -1 --format='%an <%ae>'`. Si l'auteur est autre, corriger avec `git commit --amend --reset-author` tant que le commit n'est pas poussé, sinon prévenir l'utilisateur.
- La ligne `Co-Authored-By: Claude …` reste permise (c'est un trailer, pas l'auteur). L'auteur et le committer restent `doums85`.
- Ne jamais créer de compte, d'utilisateur, de jeton ou de clé de déploiement GitHub ou Vercel. Si l'accès manque, le dire à l'utilisateur.

## Compte GitHub — uniquement `doums85`

Toujours le même utilisateur GitHub, `doums85` (Mamadou Faye Seck), pour chaque commit, chaque push et chaque pull request, y compris dans les sessions cloud de Claude. Vercel refuse les déploiements dont l'auteur n'a pas accès à l'équipe Vercel.

- Ne jamais commiter ni pousser sous une autre identité (`claude`, `noreply@anthropic.com`, un utilisateur créé par l'environnement, un auteur par défaut ou inconnu).
- Avant le premier commit d'une session, poser l'identité dans le dépôt : `git config user.name "Mamadou Faye Seck"` et `git config user.email "72397342+doums85@users.noreply.github.com"`.
- Après chaque commit, vérifier avec `git log -1 --format='%an <%ae>'`. Si l'auteur est autre, corriger avec `git commit --amend --reset-author` tant que le commit n'est pas poussé, sinon prévenir l'utilisateur.
- La ligne `Co-Authored-By: Claude …` reste permise (c'est un trailer, pas l'auteur). L'auteur et le committer restent `doums85`.
- Ne jamais créer de compte, d'utilisateur, de jeton ou de clé de déploiement GitHub ou Vercel. Si l'accès manque, le dire à l'utilisateur.
