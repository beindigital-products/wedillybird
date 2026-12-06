# Audit commercial Wedillybird et plan de mise sur le marché

Décembre 2026 · état observé le 5 décembre 2026

## Résumé exécutif

Wedillybird est en ligne depuis l'été 2026, le paiement Stripe fonctionne en mode live, les e-mails partent, et aucune vente n'a eu lieu. Le code est solide, le tunnel de paiement est instrumenté et surveillé, la démo publique est bonne. Le blocage se situe avant le produit : presque personne ne le voit, et ceux qui le voient n'ont aucune raison de croire qu'il marche.

Les cinq causes, de la plus lourde à la plus légère :

1. **Personne n'arrive sur le site.** Aucun canal d'acquisition ne tourne : pas d'articles, pas de compte social, pas de partenaire actif, pas de publicité. L'audit de septembre comptait environ 3 sessions réelles par jour, fondateur compris. Sur la requête de marque, Google renvoie surtout WeddyBird, une autre marque. Sur « invitation mariage WhatsApp », la première page est occupée par au moins huit concurrents français.
2. **L'offre vise trop de marchés à la fois.** Deux audiences (couples et agences), sept langues, cinq devises, un document de modèle économique « pensé d'abord pour le marché US/Canada » alors que le site, le support et la TVA sont français. L'effort de vente, déjà mince, est dilué partout et n'atteint de masse critique nulle part.
3. **L'entrée est payante et lente, face à des concurrents gratuits.** Joy, Zola, Mariages.net, WedShoots, QuikRSVP et Oui et Vous laissent commencer gratuitement. Chez Wedillybird, la création est en réalité gratuite (seule la publication est payante), mais le site ne le dit presque pas. Avant de voir son invitation, un couple doit saisir un numéro, valider un code, puis ajouter et valider un second canal.
4. **Plusieurs promesses ne sont pas tenues ou pas vérifiables, ce qui détruit la confiance au moment où elle se forme.** Les modèles WhatsApp d'invitation n'étaient pas encore soumis à Meta d'après le backlog (à confirmer). Le forfait Business porte un badge « Le plus choisi » sans aucun client. Zapier, la reprise HoneyBook et l'API sont vendus dans l'offre Agency mais affichés « Bientôt » dans l'application. Le bandeau dit « Données hébergées en Europe » alors que la politique de confidentialité déclare Convex aux États-Unis. Les mentions légales n'ont ni forme juridique, ni adresse, ni directeur de publication.
5. **Les offres pros attendent qu'on vienne les acheter seul.** Un abonnement à 99, 219 ou 449 € par mois ne se vend pas par une page tarifaire sans essai, sans démo et sans client de référence. Les logiciels français de wedding planners coûtent moins cher (WeddingPlan 74 à 89 €/mois, Mariable dès 16 €/mois) et proposent tous un essai.

Le niveau de prix n'explique pas l'absence de ventes. À 29 €, l'Essentiel est l'invitation numérique payante la moins chère trouvée en France (Invitee 49 €, MyInvit dès 59 €, fairepart.app 89,99 €).

**Recommandation centrale.** Choisir une seule tête de pont pendant 90 jours : les wedding planners et coordinateurs du jour J en France, vendus au mariage (le Pay-as-you-go à 79 €), avec un premier mariage offert pour obtenir des références. Les couples restent servis par le site, mais sans effort dédié tant que les premiers mariages réels n'ont pas produit de témoignages. Geler les autres marchés et les nouvelles fonctions jusqu'à la première dizaine de clients.

## Méthode et limites

Sources utilisées : le code de la branche `main` (commit `14475aa`), `BACKLOG.md`, `CLAUDE.md`, `DESIGN.md`, `docs/landing-audit-2026-09.md`, `docs/business-model.html`, le site de production lu dans un navigateur (lecture seule, aucun formulaire envoyé), des requêtes HTTP sur le domaine, et une recherche web sur les concurrents et le marché (sources en fin de document).

Ce que je n'ai pas pu voir :

- Les chiffres PostHog, Vercel Analytics, Search Console et Stripe. Je n'ai pas ces accès. Les volumes de trafic cités viennent de l'audit de septembre. Les chiffres actuels sont **à confirmer** dans `/admin/acquisition` et PostHog.
- Le fichier `.context/pricing-v2.md`, cité comme source de vérité du prix, n'existe pas dans le dépôt (ni dans ce worktree, ni dans le dépôt principal). La grille utilisée ici est celle de `CLAUDE.md` et du site en ligne, qui concordent.
- L'état des modèles WhatsApp chez Meta, et la région réelle du déploiement Convex de production.

Une campagne de QA complète tourne en parallèle dans une autre session. Cet audit ne refait pas ces tests.

## 1. Constats détaillés

### 1.1 Trafic et acquisition

Le site est indexé, mais rien ne lui amène de visiteurs.

Preuves :

- Audit du 8 septembre 2026 (`docs/landing-audit-2026-09.md`) : 105 rendus de la page d'accueil en 7 jours, bots compris, soit environ 23 sessions navigateur réelles, environ 3 par jour, fondateur compris. Aucun trafic anglophone.
- Une recherche `site:wedillybird.com` du 5 décembre renvoie l'accueil en plusieurs langues, `/demo`, `/guide`, `/templates`, les pages légales et les pages d'inscription. Google connaît donc le site. Mais aucune page ne répond à une intention de recherche précise, faute d'articles. `/blog` renvoie 404.
- Le sitemap compte 84 URL : 12 pages multipliées par 7 langues. Plus de la moitié de ces URL sont des traductions d'un contenu court, ou des pages légales.
- La requête « invitation mariage whatsapp RSVP en ligne » (France) renvoie en première page mariageaudio.fr, Oui et Vous, pinvite.io, QuikRSVP, MyInvit, fairepart.app, Invitee, Weddinvita et Mariages.net. Wedillybird n'y figure pas.
- La requête « wedillybird » renvoie d'abord weddybird.com et deux pages comparatives sur WeddyBird. La seule mention tierce de Wedillybird est l'étude de cas de beindigital.fr.
- Le schéma `Organization` de la page porte `"sameAs": []` : aucun compte social déclaré, et je n'en ai trouvé aucun.
- Le domaine répond en 200 sur `wedillybird.com` et sur `www.wedillybird.com`, sans redirection. La balise canonique pointe vers `www`, ce qui limite le dégât, mais deux hôtes servent le même contenu.

Ce qui fonctionne déjà : Vercel Web Analytics est actif (script et envoi de vue observés en production), PostHog reçoit des événements avec une clé de production, en mode sans cookie avant consentement. La mesure existe. Il reste à la lire chaque semaine.

### 1.2 Positionnement et proposition de valeur

En cinq secondes, on comprend l'offre couple. On ne comprend pas pourquoi choisir Wedillybird plutôt qu'un outil gratuit.

Preuves :

- Titre de l'accueil : « Vos invitations de mariage, envoyées sur WhatsApp. » Sous-titre : « Un lien par invité, RSVP en 30 secondes, check-in le jour J et galerie partagée. » C'est clair, et nettement meilleur que la version de septembre.
- Mais « invitation par WhatsApp avec RSVP » est devenu la promesse standard du marché français : au moins huit concurrents la tiennent en première page de Google. Ce n'est plus un différenciateur.
- Ce qui différencie vraiment Wedillybird est enfoui plus bas, ou réservé au Premium : le check-in par QR code qui marche sans réseau, la galerie où chaque invité retrouve ses photos avec un selfie, le plan de table. Aucun concurrent couple trouvé ne combine invitation, entrée le jour J et galerie.
- Lisibilité : sur la capture d'écran du 5 décembre, le titre et le sous-titre gris clair sur photo sont peu contrastés. Deux bandeaux s'affichent à la première visite (suggestion de langue en anglais, cookies).
- Deux audiences : l'accueil vise les couples et `/pros` vise les agences avec onze modules (CRM, devis, budget, signature, marque blanche, API). La séparation des pages est saine, mais le produit, la roadmap et le temps du fondateur servent deux métiers différents.
- Marchés : sept langues (fr, en, es, it, pt, de, ar), des devises EUR, USD, MAD, TND et XOF, l'envoi par SMS pour l'Amérique du Nord, et un document de modèle économique qui annonce le marché US/Canada en premier. Le lancement US dépend pourtant de Stripe Tax et de Twilio, non activés d'après `BACKLOG.md` (points 9 et 10).

### 1.3 Prix face au marché

Les prix couples sont bas, les prix pros sont hauts pour la France, et l'absence d'entrée gratuite pèse plus que le niveau des prix.

Couples, France :

| Offre | Prix | Entrée gratuite | Source |
|---|---|---|---|
| Wedillybird Essentiel | 29 € (100 invitations) | création gratuite, publication payante | site |
| Wedillybird Premium | 59 € (250 invitations, galerie) | idem | site |
| Invitee | dès 49 € une fois | non | invitee.fr |
| MyInvit | dès 59 € (pack à 189 € mentionné) | non | myinvit.com |
| fairepart.app | dès 89,99 € | non | fairepart.app |
| The Digital Invite | dès 159 € | non | thedigitalinvite.com |
| Oui et Vous | payant au-delà de 20 invités (prix à confirmer) | oui, jusqu'à 20 personnes | ouietvous.com |
| QuikRSVP | offres payantes (prix à confirmer) | oui, 3 événements de 25 réponses | quikrsvp.com |
| Mariages.net, WedShoots | site et album photo gratuits | oui | mariages.net |

Couples, États-Unis : 40 $ et 80 $ se placent sous Greenvelope (99 $ pour 100 invités) et Evite Premium (99,99 $), dans un marché où Joy, Zola et The Knot donnent le site et le RSVP gratuitement.

Pros :

| Offre | Prix | Essai | Source |
|---|---|---|---|
| Wedillybird Starter / Business / Agency | 99 / 219 / 449 €/mois | aucun affiché | site |
| Wedillybird Pay-as-you-go | 79 € par mariage | sans objet | site |
| WeddingPlan.fr | 89 €/mois TTC, 74 € en annuel | 15 jours sans carte | weddingplan.fr |
| Mariable Pro | dès 16 €/mois HT | 1 mois | mariable.fr |
| HoneyBook | 36, 59 ou 129 $/mois | oui | capterra.com |
| The Wedding App | 150 $ par mariage, 100 $/mois en illimité | non | thewedding-app.com |
| Aisle (aisle.wedding) | 19,99 $ par mariage et par mois | 7 jours | aisle.wedding |

Lecture :

- À 29 €, l'Essentiel est le moins cher des acteurs français payants. Baisser le prix n'apporterait rien.
- Depuis le 7 septembre 2026, l'exploitation est assujettie à la TVA et les prix EUR affichés sont TTC. Sur un Premium à 59 €, l'encaissement net est de 49,17 € (`BACKLOG.md`). Les prix n'ont pas été relevés. La marge reste confortable, mais il faut le savoir avant de proposer une remise.
- Presque tous les acteurs qui ont du volume ont une entrée gratuite plafonnée (Paperless Post jusqu'à 50 destinataires, Evite avec publicité, Kululu 100 photos, POV 10 invités, Oui et Vous 20 personnes). Un couple compare d'abord avec « gratuit ». Le remboursement sous 7 jours ne remplace pas un essai.
- Côté pros, le Starter à 99 € coûte plus que les logiciels français dédiés, sans essai ni preuve. Le Pay-as-you-go à 79 € par mariage, lui, correspond à la façon dont le marché facture les outils tournés vers les invités (The Wedding App, Aisle).

### 1.4 Tunnel d'achat

Le paiement fonctionne dans le code, mais il arrive tard, après deux vérifications d'identité et sans que le couple sache que créer ne coûte rien.

Parcours couple relevé dans le code et en production :

1. Accueil, clic « Préparer mon mariage » ou carte de prix (`/sign-up?plan=premium`).
2. Inscription : numéro WhatsApp ou e-mail. Le forfait choisi n'est pas rappelé sur cet écran.
3. Saisie du code reçu.
4. Onboarding, profil.
5. Onboarding, second canal obligatoire : un compte doit avoir à la fois un e-mail et un numéro WhatsApp (`app/[locale]/(app)/onboarding/page.tsx`, « politique d'identité unique »), donc un second code.
6. Onboarding, rôle (couple ou pro).
7. à 9. Assistant de création d'événement, trois étapes (`components/events/event-create-wizard.tsx`).
10. Étape « Choisir votre forfait », puis Stripe Checkout.
11. Retour, publication (bloquée sans paiement, `convex/events.ts`, `decidePublishGate`), import des invités, envoi.

Une dizaine d'écrans et deux codes avant de payer. Le couple ne voit pas sa propre invitation avant l'étape 7 au plus tôt.

Ce qui fonctionne : le paiement unique, l'upsell, les abonnements et le Pay-as-you-go passent par `app/api/checkout`, les webhooks Stripe et un cron de réconciliation toutes les 15 minutes, avec des alertes PostHog en cas d'échec. Le crédit Pay-as-you-go est bien consommé à la publication (le backlog dit le contraire, il est en retard sur le code). La devise suit le pays de facturation. Le portail client Stripe est configuré.

### 1.5 Confiance

La page ne ment plus sur ses chiffres depuis septembre, mais il reste des affirmations fausses ou invérifiables, et aucune preuve positive.

| Affirmation | Où | Problème |
|---|---|---|
| « Le plus choisi » sur Business | `/forfaits-pros` | aucun client, donc aucun forfait choisi |
| Intégrations HoneyBook, Zapier, API dans Agency | `/forfaits-pros`, `/pros` | affichées « Bientôt » dans `/pro/integrations` |
| « Account manager dédié, réponse sous 4 h » | `/forfaits-pros` | engagement difficile à tenir seul, à confirmer |
| « Données hébergées en Europe » | accueil | la politique de confidentialité déclare « Convex (base de données, US) », la FAQ dit « Convex Frankfurt ». Une des deux est fausse |
| « 98 % d'ouverture » | accueil, section canaux | chiffre sans source |
| Mentions légales | `/legal/mentions` | manquent forme juridique, capital, adresse du siège, RCS, directeur de publication, adresse de l'hébergeur (exigées par l'article 6 de la LCEN) |
| E-mail de contact | mentions : `contact@`, backlog : `hello@` | deux adresses différentes, à vérifier que les deux reçoivent |

Absences : aucun avis, aucun témoignage réel, aucun visage du fondateur, aucun compte social. Le concurrent MyInvit affiche 4,6/5 sur Trustpilot.

### 1.6 Distribution

Aucun canal n'est actif, alors que les outils pour en ouvrir deux sont déjà codés.

- Le programme partenaires (affiliation, code promo Stripe qui remise et attribue, espace `/partenaire`, conditions publiques) est livré depuis la PR #68. Aucun trafic référent n'apparaissait en septembre. Nombre de partenaires actifs aujourd'hui : à confirmer.
- La fonction d'admin `grantEventPlan` permet d'offrir un forfait sans passer par Stripe, avec trace d'audit. C'est exactement l'outil d'un programme pilote.
- La boucle virale (chaque invité voit une page Wedillybird) ne démarre qu'avec des mariages réels, et aucun n'a encore été envoyé.
- Aucun mouvement de vente pro : pas de prise de rendez-vous, pas de démo planifiable, pas de liste de prospects. `/contact` promet une réponse sous 24 h ouvrées.

### 1.7 Produit face aux promesses

Le produit couvre l'essentiel de ce qu'il vend, sauf sur deux points qui touchent la promesse principale.

- **Envoi WhatsApp.** L'envoi d'une invitation passe par un modèle Meta pré-approuvé (`convex/invitationActions.ts`). Le backlog liste les cinq modèles `wedding_invitation_*` et les rappels J-7 et J-1 comme « codé, soumission Meta à lancer ». S'ils ne sont pas approuvés en production, l'envoi échoue et la promesse du titre (« envoyées sur WhatsApp ») et celle des rappels automatiques de l'Essentiel ne sont pas tenues. **À vérifier en priorité dans Meta Business Manager.**
- **SMS Amérique du Nord.** Le site promet le SMS aux États-Unis et au Canada. Le code ne l'active que si Twilio est configuré. Stripe Tax n'est pas activé (backlog point 9). Le marché US n'est donc pas prêt, ce qui confirme qu'il ne doit pas recevoir d'effort maintenant.
- Côté pros : sous-domaines, marque blanche, CRM, devis et signature sont codés. Zapier, HoneyBook et l'API publique ne le sont pas.
- Plafonds : le Starter limite à 150 invités par mariage, avec 0,25 € par invité au-delà. Pour un mariage de 300 invités, cela ajoute 37,50 €. Acceptable, mais à afficher clairement aux planners qui gèrent de grands mariages.

### 1.8 Santé technique (ce qui touche au chiffre d'affaires)

L'architecture n'explique pas l'absence de ventes. Next.js 16, Convex, Stripe, AWS, des tests unitaires, d'intégration et de bout en bout, une CI, un audit quotidien des droits sans paiement : le chemin de l'argent est mieux surveillé que dans la plupart des produits à ce stade.

Points à traiter quand même :

- **Clé d'accès AWS exposée** lors du démarrage du projet, rotation listée comme à faire dans `BACKLOG.md`. L'utilisateur IAM a les droits administrateur. À rotater et restreindre avant d'envoyer du trafic payant. État actuel à confirmer.
- **Contournement du code de connexion** (démo vidéo) posé sur le déploiement Convex de développement. Vérifier qu'il n'existe pas en production.
- **Backlog en retard sur le code** (Pay-as-you-go, sortie de sandbox SES) : on planifie autour de problèmes déjà réglés.
- **Périmètre très large pour une seule personne** : onze modules pros, sept langues, cinq devises. Chaque fonction ajoutée coûte en maintenance du temps qui manque à la vente.
- Poids de la page d'accueil : 1,3 Mo de JavaScript mesuré en septembre. Pas bloquant à ce volume de trafic, à revoir avant une campagne payante sur mobile.

## 2. Plan de mise sur le marché

### 2.1 Tête de pont : les wedding planners en France, vendus au mariage

Options comparées :

| Segment | Pour | Contre |
|---|---|---|
| Couples France | 251 000 mariages par an (INSEE, 2025 provisoire), achat simple | marché encombré, ancré sur le gratuit, acquisition par le référencement lente (6 à 12 mois), aucun avis |
| Couples États-Unis | 2,13 millions de mariages par an (CDC, 2024), prix bien placés | SMS et taxe de vente pas prêts, aucune présence, concurrence gratuite très forte |
| Agences, abonnement mensuel | revenu récurrent | moins de 10 % des mariages français passent par un planner (Xerfi), environ 1 430 entreprises (à confirmer), Starter plus cher que les outils français, aucune référence |
| **Planners et coordinateurs jour J, au mariage** | une liste de prospects finie et joignable à la main, un planner amène plusieurs mariages par an, chaque mariage expose 85 à 300 invités à la marque, le jour J est le terrain où HoneyBook et WeddingPlan ne vont pas | volume total limité, vente humaine et lente par prospect |

Choix : **les planners et coordinateurs jour J en Île-de-France d'abord, au Pay-as-you-go (79 € par mariage)**, avec un premier mariage offert.

Pourquoi :

- C'est le seul segment où le fondateur peut obtenir des clients dans les 30 jours sans budget : une centaine de prospects se trouvent à la main, se contactent un par un, et se convainquent en vingt minutes de démo.
- Le planner porte la confiance que la marque n'a pas encore. Le couple accepte l'outil parce que son planner le lui donne.
- Le planner revend ou intègre le coût dans sa prestation (Wedillybird représente 79 € sur un budget moyen de 19 293 € par mariage d'après Mariages.net).
- Chaque mariage envoyé produit ce qui manque partout ailleurs : un cas réel, des photos, un témoignage, et des invités qui découvrent le produit.
- Le Pay-as-you-go évite l'objection « 99 € par mois sans savoir si ça marche ». L'abonnement vient ensuite, pour les planners qui enchaînent les mariages.

Sous-niche à tester par entretiens, pas encore à affirmer : les mariages de plus de 150 invités avec des familles réparties dans plusieurs pays, où WhatsApp est déjà le canal et où le contrôle des entrées pose un vrai problème. Si cinq planners sur dix confirment ce besoin en entretien, en faire l'angle principal.

### 2.2 Positionnement et argumentaire

Positionnement pour les planners :

> Wedillybird gère vos invités, de l'invitation à la sortie de la salle : envoi sur WhatsApp, réponses centralisées, entrée par QR code même sans réseau, plan de table, photos des invités retrouvées par selfie. Vous payez 79 € par mariage, sans abonnement.

Argumentaire en trois phrases, pour un premier message :

> Bonjour [prénom], je développe Wedillybird, un outil qui prend en charge les invités de vos mariages : invitations envoyées sur WhatsApp, réponses centralisées, contrôle des entrées par QR code le jour J, et une galerie où chaque invité retrouve ses photos. Je cherche cinq planners pour l'utiliser sur un mariage réel, offert, en échange d'un retour honnête. Est-ce que je peux vous montrer une invitation en vingt minutes cette semaine ?

Pour les couples, sur le site, garder le titre actuel et ajouter la phrase qui manque : création gratuite, paiement seulement au moment d'envoyer.

### 2.3 Ajustements de prix (propositions, aucun changement fait)

Aucune modification n'a été faite au code, à Stripe ou à la grille. Ce sont des propositions à trancher.

1. **Couples : rendre visible ce qui est déjà gratuit.** Le code laisse créer et prévisualiser sans payer. Écrire « Créez votre invitation gratuitement, payez seulement pour l'envoyer » au-dessus des prix et sur l'écran d'inscription. Coût : du texte.
2. **Couples : tester une entrée gratuite plafonnée** (par exemple envoi réel jusqu'à 15 invités, sans galerie) après les 30 premiers jours, si le taux de passage de l'inscription à la création reste faible. Changement de code, à décider sur données.
3. **Couples : ne pas baisser les prix.** 29 € est déjà le prix le plus bas du marché français payant. Garder la marge pour les remises partenaires.
4. **Pros : premier mariage offert** pour les planners pilotes, via `admin:grantEventPlan` (déjà codé, aucun changement de prix).
5. **Pros : afficher un essai de 14 jours** sur les abonnements, la norme du secteur (WeddingPlan 15 jours, Dubsado 21 jours, Folia 14 jours). Décision fondateur.
6. **Pros : mettre le Pay-as-you-go en avant** sur `/pros` et `/forfaits-pros`, avant les abonnements, avec un exemple chiffré (« 5 mariages cette saison : 395 € »).
7. **Pros : réfléchir à un palier d'entrée** autour de 39 à 49 € par mois pour 2 mariages en parallèle, seulement si les entretiens montrent que les planners solos veulent un abonnement plutôt que le paiement au mariage. À ne pas créer avant.

### 2.4 Canaux d'acquisition et premières actions

Par ordre de priorité :

1. **Prospection directe des planners (fondateur).** Constituer une liste de 100 planners et coordinateurs d'Île-de-France (annuaire pro de Mariages.net, Google Maps, Instagram). Envoyer 10 messages par jour ouvré, en personnalisant la première ligne. Objectif : 10 démos, 5 pilotes. Suivre chaque prospect dans un tableau (contacté, réponse, démo, pilote, payant).
2. **Prescripteurs du jour J.** Photographes, DJ, lieux de réception et traiteurs voient chaque semaine des mariages. Leur proposer le programme partenaires existant (lien suivi, commission). Les photographes sont la meilleure cible : la galerie avec recherche par selfie met leur travail en valeur.
3. **Boucle virale des invités.** À chaque mariage envoyé, vérifier qu'un lien discret « Créer mon invitation » figure sur la page invité et qu'il est mesuré (`invitation_viewed` puis `cta_clicked`).
4. **Contenu qui répond à une intention.** Les requêtes « invitation WhatsApp » sont saturées. Viser celles où Wedillybird a un avantage et peu de concurrents : contrôle des entrées par QR code pour un mariage, galerie photo des invités avec reconnaissance faciale, plan de table en ligne, comparatifs honnêtes (« Wedillybird ou MyInvit »). Six articles en 60 jours, chacun avec une démo intégrée.
5. **Présence de marque minimale.** Un compte Instagram et une page LinkedIn au nom exact, déclarés dans `sameAs`, une fiche Google Business Profile, et une page qui distingue Wedillybird de WeddyBird. Publier les vidéos de la cinématique qui existent déjà dans `public/cinematics`.
6. **Publicité Meta, petit budget, plus tard.** Le pixel est en place. Ne pas dépenser avant d'avoir trois témoignages réels et une page sans affirmation douteuse.

À ne pas faire pendant 90 jours : prospecter aux États-Unis, ouvrir de nouvelles langues ou devises, coder Zapier ou l'API.

### 2.5 Plan à 30, 60 et 90 jours

Les objectifs ci-dessous sont des cibles de pilotage, pas des prévisions. Le trafic de départ (environ 3 sessions par jour en septembre) est à mettre à jour dans PostHog avant de les fixer définitivement.

**Jours 1 à 30 : rendre le produit crédible et obtenir les premiers mariages**

- Modèles WhatsApp approuvés par Meta et envoi réel testé de bout en bout sur un mariage fictif.
- Toutes les affirmations du tableau 1.5 corrigées, mentions légales complètes.
- 100 planners listés, 60 contactés, 10 démos, 3 pilotes avec un mariage créé.
- Tableau de bord du tunnel lu chaque lundi (section 2.7).
- Résultat attendu : au moins 1 paiement réel (couple ou planner).

**Jours 31 à 60 : prouver**

- 6 mariages réels envoyés, dont au moins 3 avec un planner.
- 3 témoignages écrits avec accord signé (nom, photo, citation), publiés sur l'accueil et sur `/pros`.
- 2 planners payants au Pay-as-you-go.
- 4 articles publiés, 5 partenaires prescripteurs inscrits.
- Trafic : 150 visites par semaine.

**Jours 61 à 90 : répéter**

- 15 mariages envoyés au total, 5 planners payants, dont 1 en abonnement.
- Chiffre d'affaires cumulé cible : 1 500 € (à recalibrer au jour 30).
- Coût et taux de conversion connus pour chaque canal.
- Décision écrite : garder ou couper l'abonnement Agency, ouvrir ou non une entrée gratuite pour les couples, rouvrir ou non le marché US.

### 2.6 Gains rapides de la semaine

Chacun prend moins d'une journée. Les deux premiers conditionnent tout le reste.

1. Vérifier dans Meta Business Manager l'état des modèles `wedding_invitation_*`, `rsvp_reminder_d7`, `rsvp_reminder_d1`. Soumettre ceux qui manquent (`scripts/submit-whatsapp-templates.ts`).
2. Envoyer une vraie invitation à son propre numéro depuis la production, avec un mariage de test, et noter chaque blocage.
3. Retirer « Le plus choisi » et marquer HoneyBook, Zapier et l'API comme « à venir » sur `/pros` et `/forfaits-pros`, ou les retirer de l'offre.
4. Vérifier la région du déploiement Convex de production, puis aligner l'accueil, la FAQ et la politique de confidentialité sur la réalité.
5. Compléter les mentions légales (SIRET, forme juridique, capital, siège, RCS, directeur de publication, adresse de l'hébergeur). Les champs manquants sont listés par `pendingLegalFields()` dans `lib/legal/entity.ts`.
6. Ajouter « Création gratuite, vous payez seulement pour envoyer » près des prix et sur `/sign-up`, et rappeler le forfait choisi sur `/sign-up?plan=`.
7. Rediriger `wedillybird.com` vers `www.wedillybird.com` en 308 (ou l'inverse, en accord avec la balise canonique).
8. Ouvrir `/admin/acquisition` et PostHog, noter les chiffres des 30 derniers jours : visites, inscriptions, événements créés, passages au paiement.
9. Créer le compte Instagram et la page LinkedIn, remplir `sameAs`.
10. Lister 30 planners et envoyer les 10 premiers messages.

### 2.7 Ce qu'il faut mesurer

Événements déjà émis : `cta_clicked`, `signup_started`, `signup_completed`, `onboarding_completed`, `checkout_started`, `purchase_completed`, `demo_rsvp_submitted`, `invitation_viewed`, `rsvp_submitted`, `gallery_photo_uploaded`, et les alertes du chemin de paiement.

Événements à ajouter pour voir où les gens s'arrêtent entre l'inscription et le paiement :

| Événement | Moment | Utilité |
|---|---|---|
| `event_created` | fin de l'assistant de création | la création gratuite est-elle utilisée ? |
| `invitation_previewed` | ouverture de l'aperçu par le couple | le moment où la valeur apparaît |
| `plan_step_viewed` | affichage de l'étape forfait | taux de passage vers Stripe |
| `guests_imported` (avec nombre, sans données personnelles) | import manuel ou CSV | taille réelle des mariages |
| `event_published` | publication | activation payée |
| `invitations_sent` (canal, nombre) | envoi | la promesse principale est-elle tenue ? |
| `invitation_send_failed` (canal, code d'erreur) | échec d'envoi | détecter un modèle Meta refusé |
| `pro_demo_requested` | formulaire ou lien de rendez-vous | entonnoir pro |
| `partner_link_visited` | arrivée par un lien partenaire | rendement du programme partenaires |

Tableau de bord hebdomadaire, une ligne par semaine : visites, inscriptions, événements créés, aperçus, passages à l'étape forfait, paiements, mariages envoyés, et côté pros : contactés, démos, pilotes, payants. Ajouter des paramètres UTM à tous les liens envoyés en prospection et aux liens partenaires.

## 3. Liste d'actions priorisée

| # | Action | Responsable | Effort | Impact | Quand |
|---|---|---|---|---|---|
| 1 | Vérifier et faire approuver les modèles WhatsApp, tester un envoi réel | fondateur | 1 h, puis 24 à 48 h d'attente Meta | bloquant | semaine 1 |
| 2 | Corriger les affirmations fausses (badge, intégrations, hébergement, 98 %) | code | 2 h | confiance | semaine 1 |
| 3 | Compléter les mentions légales | fondateur | 1 h | légal et confiance | semaine 1 |
| 4 | Annoncer la création gratuite, rappeler le forfait à l'inscription | code | 2 h | conversion | semaine 1 |
| 5 | Relever les chiffres de référence (PostHog, Vercel, Stripe) | fondateur | 1 h | pilotage | semaine 1 |
| 6 | Liste de 100 planners, 10 messages par jour | fondateur | continu | premiers clients | semaine 1 à 4 |
| 7 | Programme pilote : premier mariage offert via `grantEventPlan` | fondateur | 30 min par pilote | références | semaine 2 |
| 8 | Ajouter les événements de mesure du tableau 2.7 | code | 1 jour | pilotage | semaine 2 |
| 9 | Redirection 308 entre les deux hôtes, comptes sociaux, `sameAs` | code et fondateur | 2 h | référencement | semaine 2 |
| 10 | Rotation de la clé AWS et restriction des droits IAM | fondateur | 2 h | sécurité | semaine 2 |
| 11 | Recruter 5 prescripteurs (photographes, DJ, lieux) dans le programme partenaires | fondateur | continu | distribution | semaine 3 à 8 |
| 12 | Six articles sur les requêtes peu disputées | contenu | 3 jours | trafic | semaine 3 à 8 |
| 13 | Témoignages réels avec accord écrit, publiés | fondateur | continu | conversion | semaine 5 à 8 |
| 14 | Décider de l'essai de 14 jours pour les abonnements pros | fondateur | décision | conversion pro | jour 30 |
| 15 | Décider d'une entrée gratuite plafonnée pour les couples, sur données | fondateur | décision, puis code | conversion couple | jour 30 à 60 |
| 16 | Alléger le JavaScript de l'accueil avant toute publicité | code | 1 jour | coût par clic | avant la publicité |
| 17 | Mettre `BACKLOG.md` à jour sur l'état réel | code | 1 h | clarté | semaine 2 |
| 18 | Geler US, nouvelles langues, Zapier et API pendant 90 jours | fondateur | décision | focus | maintenant |

## 4. Hypothèses et points à confirmer

- Volumes de trafic actuels : seuls les chiffres de septembre sont connus.
- État d'approbation des modèles WhatsApp chez Meta.
- Région réelle du déploiement Convex de production (Europe ou États-Unis).
- Rotation effective de la clé AWS.
- Nombre de partenaires affiliés actifs.
- Nombre d'entreprises de wedding planning en France (environ 1 430, chiffre tiré d'un document du CNIS citant une organisation professionnelle).
- Prix exacts de MyInvit, Oui et Vous au-delà de 20 invités, QuikRSVP payant, Mariages.net Premium.
- Le besoin propre aux grands mariages internationaux : hypothèse à tester en entretien, non démontrée.
- Le fichier `.context/pricing-v2.md` est absent du dépôt. La grille vient de `CLAUDE.md` et du site.

## Sources

Marché :

- INSEE, mariages en France 2024 et 2025 provisoire : insee.fr/fr/statistiques/8719824
- CDC, mariages aux États-Unis 2024 : cdc.gov/nchs/data/dvs/marriage-divorce/national-marriage-divorce-rates-00-24.pdf
- The Knot, coût moyen d'un mariage américain en 2025 (communiqué du 18 février 2026) : theknot.com/content/average-wedding-cost
- Mariages.net, budget moyen d'un mariage en France en 2025 : mariages.net/articles/quel-budget-pour-mon-mariage--c6243
- Xerfi, part des mariages organisés avec un wedding planner : xerfi.com (blog, wedding planners)
- The Knot Real Weddings 2025, rapport prestataires : pros.weddingpro.com/report/the-knot-real-weddings-2025-vendor-report

Concurrents couples :

- invitee.fr, myinvit.com, myinvit.com/wp/myinvit-faire-part-themes, fairepart.app, thedigitalinvite.com/fr, invitationdigitale.fr
- ouietvous.com/invitation-mariage-en-ligne, quikrsvp.com/fr, mariages.net/site-web-mariage, m.wedshoots.com/fr
- zola.com/wedding-planning/website, withjoy.com/pricing, theknot.com/gs/wedding-websites, paperlesspost.com/pricing
- greenvelope.com/resources/how-much-does-greenvelope-cost, support.evite.com (premium pricing), rileygrey.com/pricing, kululu.com/pricing

Concurrents pros :

- weddingplan.fr/fr/tarifs/wedding-planner, mariable.fr
- capterra.com/p/162588/HoneyBook/pricing, g2.com/products/planning-pod/pricing
- thewedding-app.com/pricing, aisle.wedding/for-wedding-planners, rsvpify.com/pricing/personal-events

Pages consultées le 5 décembre 2026. Les prix tirés de pages tierces sont à revérifier sur le site de l'éditeur avant toute communication.
