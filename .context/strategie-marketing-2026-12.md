# Stratégie marketing Wedillybird : sortir de l'attente

Décembre 2026 · état observé le 5 décembre 2026 · document de travail, aucun message n'a été envoyé ni aucun compte créé

## En bref

Le produit fonctionne et les prix sont dans le marché. Wedillybird n'a pas de clients parce que personne ne le voit, et ceux qui le voient n'ont aucune preuve qu'il marche. Le marché français de l'invitation numérique est déjà occupé par des outils gratuits ou peu chers qui produisent du contenu à la chaîne. Le fondateur, seul et sans budget, ne gagnera pas cette course-là en 90 jours.

La décision proposée tient en cinq points :

1. **Une seule cible pendant 90 jours** : les wedding planners et coordinateurs du jour J indépendants d'Île-de-France.
2. **Une catégorie où Wedillybird est seul** : la gestion des invités d'un mariage, de l'invitation jusqu'à l'entrée de la salle, plutôt que « l'invitation WhatsApp », où au moins huit concurrents occupent la première page de Google.
3. **Une offre simple** : 79 € par mariage, sans abonnement. Le premier mariage est offert aux cinq premiers planners partenaires, contre un retour d'expérience et, s'ils sont satisfaits, un témoignage signé.
4. **Trois canaux, dans cet ordre** : la prospection directe par le fondateur, les prestataires du jour J qui recommandent (photographes, DJ, lieux), puis trois pages web taillées pour les planners, sur le modèle de ce que font Oui et Vous et WeddingPlan.
5. **Pas d'entrée gratuite pour les couples pour l'instant.** On rend visible ce qui est déjà gratuit (la création) et on tranche au jour 45 sur les chiffres.

Un point de calendrier change la lecture des objectifs : la plupart des mariages ont lieu entre mai et septembre (à confirmer sur les données INSEE). Un planner signé en décembre enverra ses invitations entre février et avril et vivra son jour J après la fenêtre de 90 jours. Les objectifs de ce plan comptent donc des invitations envoyées et des réponses reçues, pas des jours J.

Préalable : la deuxième campagne de tests conclut « NO-GO, mais proche du GO » avec trois bugs majeurs ouverts (PR [#122](https://github.com/beindigital-products/wedillybird/pull/122), non fusionnée au 5 décembre). La prospection et les démos peuvent commencer tout de suite sur `/demo`. Aucun mariage réel ne doit être envoyé avant la fusion de ces correctifs et un envoi WhatsApp testé en production.

## Méthode et limites

Entrées utilisées :

- l'audit commercial du 5 décembre (`.context/audit-commercial-2026-12.md`, worktree `audit-gtm-c2aec7`), qui fixe la tête de pont, les prix et les questions ouvertes ;
- les notes des autres sessions (rapports de tests n° 1 et 2, note sur la sécurité) ;
- une collecte automatique sur sept concurrents avec l'outil Reverse Engineer Marketing (site, balises de suivi, plan du site, historique Wayback, fiches d'application), le 5 décembre ;
- une lecture manuelle de la Bibliothèque publicitaire Meta, pays France, publicités actives, le 5 décembre ;
- quelques pages concurrentes lues directement (tarifs, pages pros) ;
- un conseil marketing simulé (section 3).

Ce que je n'ai pas pu voir :

- Les statistiques des comptes Instagram, TikTok, LinkedIn et YouTube des concurrents (abonnés, rythme de publication) : la clé de l'API sociale n'est pas configurée. Tous les liens de vérification sont en fin de document.
- La Bibliothèque Google Ads (Ads Transparency Center) : non consultée. Une balise de conversion Google Ads prouve une intention ou un usage passé, pas une campagne en cours.
- Les chiffres PostHog, Vercel et Stripe de Wedillybird : je n'y ai pas accès. Le trafic de départ cité (environ 3 sessions par jour) date de septembre.
- La recherche par mot-clé de la Bibliothèque Meta trouve le texte des publicités, pas toujours le nom de l'annonceur. « Aucune publicité trouvée » veut dire « aucune publicité active contenant ce mot en France le 5 décembre », rien de plus.

## 1. Comment les concurrents trouvent leurs clients

Sept acteurs analysés : quatre français tournés vers les couples (Oui et Vous, QuikRSVP, MyInvit, Mariages.net), un logiciel français pour les prestataires (WeddingPlan), un acteur multilingue présent en France (Pinvite), et Joy comme point de repère américain. Un huitième, Revelia Studio, est apparu dans la Bibliothèque Meta et mérite une ligne.

### Vue d'ensemble

| Acteur | Moteur principal observé | Entrée | Publicité Meta active en France (5 déc.) | Pertinence pour Wedillybird |
|---|---|---|---|---|
| Oui et Vous | pages SEO par métier et par occasion | gratuit jusqu'à 20 personnes, options ponctuelles | aucune trouvée | forte : vise déjà les planners |
| QuikRSVP | contenu SEO en 7 langues, pages « alternative à » | gratuit sans inscription, puis paiement par événement | aucune trouvée, pixel Meta installé | moyenne : même promesse WhatsApp + QR |
| MyInvit | avis Trustpilot, service accompagné | payant | aucune trouvée | moyenne : preuve sociale |
| Mariages.net | annuaire de prestataires, appli, publicité | gratuit pour les couples, payant pour les pros | oui, 86 résultats | forte : où les planners cherchent des clients |
| WeddingPlan | publicité Meta par métier, essai gratuit | essai de 15 jours sans carte | oui, 5 publicités | forte : concurrent direct côté pros |
| Pinvite | pages programmatiques, outils IA gratuits | essai gratuit, offre à vie | aucune trouvée | faible : pas de planners, mais méthode SEO |
| Joy (États-Unis) | SEO massif, appli, affiliation | gratuit | non vérifié | repère seulement |

### Oui et Vous (ouietvous.com)

Le concurrent le plus proche de la tête de pont, et le plus instructif.

- **Positionnement.** Titre de l'accueil : « Logiciel RSVP : invitations, formulaire et confirmations en ligne ». Le site se présente comme un logiciel, pas comme un faire-part. [REM, ouietvous.com]
- **Prix.** Gratuit jusqu'à 20 personnes, sans carte bancaire. Au-delà, options payées une fois. Jamais d'abonnement, et la page le répète. [ouietvous.com/tarifs]
- **Référencement : le vrai moteur.** 548 pages dans le plan du site. Environ 135 pages hors blog, dont une page par métier du mariage (`/wedding-planner-gestion-rsvp`, `/photographe-mariage-gestion-rsvp`, `/traiteur-mariage-gestion-effectifs-rsvp`, `/dj-mariage-gestion-rsvp`, `/lieu-reception-gestion-invitations-rsvp`…), une page par occasion (`/rsvp-bapteme`, `/rsvp-evjf`, `/rsvp-henne`…), une page comparative (`/meilleurs-logiciels-rsvp-mariage`) et une page par sujet précis (`/invitation-mariage-whatsapp`, `/invitation-mariage-qr-code`). [sitemap ouietvous.com]
- **Blog.** 412 adresses, mais une seule mise à jour en 90 jours. L'effort de contenu est passé ; les pages restent. [REM]
- **Pros.** Un espace professionnel (`/espace-professionnel`) et des « packs crédits adaptés aux planners ». La page planner parle de listes qui bougent jusqu'au dernier moment et de la pression de la saison. [ouietvous.com/wedding-planner-gestion-rsvp]
- **Recherche par IA.** Un fichier `llms.txt` publié, aucun robot d'IA bloqué. [REM]
- **Âge.** Première archive Wayback en juillet 2025 : un acteur jeune, qui a construit sa présence en moins de 18 mois par le référencement. [REM]
- Comptes Instagram (`ouietvous_officiel`) et X liés depuis le site ; statistiques non vérifiées.

Ce qu'il faut en retenir : une page par métier, rédigée avec les mots de ce métier, suffit à capter des recherches que personne d'autre ne vise.

### QuikRSVP (quikrsvp.com)

- **Positionnement.** Titre : « Free Wedding & Event RSVPs in 70+ Languages ». Description : RSVP gratuit « no sign-up to start », envoi par WhatsApp, e-mail et SMS, contrôle des entrées par QR. C'est la promesse de Wedillybird, gratuite à l'entrée. [REM, quikrsvp.com]
- **Prix.** Gratuit pour commencer, puis 35 $ une fois par événement d'après leurs propres pages comparatives. Intertitre de l'accueil : « Free to begin. Pay only when it matters. » [quikrsvp.com/fr/resources]
- **Référencement.** 291 adresses, dont 177 pages `/resources` mises à jour en 90 jours, en sept langues dont le français. 19 pages comparatives et 16 pages « alternative à » : `/fr/zola-alternative`, `/fr/resources/paperless-post-alternatives`. [REM, recherche site:quikrsvp.com/fr]
- **Preuve.** Note de 4,7 sur 114 avis déclarée dans les données structurées de la page. [REM]
- **Publicité.** Pixel Meta installé, aucune publicité active trouvée en France le 5 décembre.
- **Âge.** Première archive en avril 2026. Huit mois d'existence, déjà présent en première page sur « invitation mariage WhatsApp » d'après l'audit.

Ce qu'il faut en retenir : le contenu traduit en masse fait monter vite un nouveau venu. Wedillybird ne peut pas suivre ce rythme seul, et n'a pas à le faire sur la cible planner.

### MyInvit (myinvit.com)

- **Positionnement.** Titre : « Toutes les réponses de vos invités, enfin au même endroit. » [REM]
- **Preuve sociale.** Le site affiche « 4,6/5 sur Trustpilot ». La page Trustpilot indique 4,5 sur 22 avis. [trustpilot.com/review/myinvit.com]
- **Service.** Le compte Instagram (`myinvit_fairepart`) se présente ainsi : « on crée votre faire-part de mariage animé et on vous accompagne ». Le modèle est en partie fait pour le client. [instagram.com/myinvit_fairepart]
- **Acquisition.** Balise de conversion Google Ads installée. Site WordPress de 58 pages, aucune mise à jour en 90 jours. Aucun réseau social lié depuis le site. Présent depuis 2013. [REM]

Ce qu'il faut en retenir : 22 avis suffisent à porter la confiance sur toute la page, et Wedillybird n'en a aucun.

### Mariages.net

- **Modèle.** Gratuit pour les couples, payé par les prestataires. Titre : « Tout pour organiser votre mariage ». [REM]
- **Publicité Meta, active en France le 5 décembre** (86 résultats pour « mariages.net ») :
  - publicités d'installation de l'application : « Votre mariage dans la poche ! L'app de Mariages.net, c'est... Plus de 73 000 prestataires… Gratuite. Simple. Pour vous. » (lancées le 6 novembre 2026) ;
  - publicités par catégorie de prestataire (lieux, traiteurs, tenues) qui renvoient vers l'annuaire ;
  - une publicité destinée aux prestataires eux-mêmes : « Environ 80 % des réponses des couples vont aux partenaires Premium. N'attendez plus, passez du contact au contrat. » (lancée le 20 novembre 2026). [Bibliothèque Meta]
- **Suivi.** Google Ads, Microsoft Ads et AppsFlyer installés : campagnes d'installation probables. [REM]
- **Récompenses.** Les « Wedding Awards » classent chaque année les prestataires les mieux notés par région, Île-de-France comprise. [mariages.net/wedding-awards]

Ce qu'il faut en retenir : les planners paient déjà pour trouver des couples. Ce qui les intéresse d'abord, ce sont les clients, puis le temps gagné. Le pitch de Wedillybird doit parler de l'image que le planner donne à ses couples, pas seulement d'efficacité. L'annuaire et les Wedding Awards d'Île-de-France sont aussi la meilleure source pour construire la liste de prospects.

### WeddingPlan (weddingplan.fr)

Le concurrent direct côté pros, et le seul qui fait de la publicité vers eux.

- **Positionnement.** « Plateforme pour les prestataires du mariage. Gagnez 10 h par semaine, quel que soit votre métier. » L'accueil a une section par métier : wedding planner, lieu, fleuriste, traiteur, photographe, DJ… [REM]
- **Prix.** 89 €/mois, 74 €/mois en annuel (890 €/an), ou **à partir de 150 € par événement**. Essai de 15 jours sans carte bancaire. [weddingplan.fr/fr/tarifs/wedding-planner]
- **Publicité Meta active en France** (5 publicités) :
  - vidéos par métier, lancées le 1er octobre 2026 : « L'outil tout-en-un pour les DJs de mariage : plus de musique, moins d'administratif. » et, pour les fleuristes, « Optimise ta rentabilité sans sacrifier ta créativité. » ;
  - ligne de preuve sous chaque publicité : « +1 000 utilisateurs actifs | ⭐️ 5/5 sur Google » ;
  - campagne lancée le 3 décembre 2026 : « Gagne plus de 4h par jour avec WeddingPlan… Teste gratuitement toutes les fonctionnalités de la plateforme pendant 15 jours ! » [Bibliothèque Meta]
- **Référencement.** 96 pages, aucune nouvelle en 90 jours. Mais 40 pages « alternative à » croisées par métier : `/alternative-excel/wedding-planner`, `/alternative-notion/…`, `/alternative-trello/…`, `/alternative-canva/…`, `/alternative-typeform/…`, `/alternative-airtable/…`, `/alternative-google-agenda-gmail/…`. [sitemap weddingplan.fr]
- **Ton.** Tutoiement dans les publicités. Chat Intercom sur le site. Application mobile peu utilisée (50 téléchargements et plus sur Google Play). [REM]

Ce qu'il faut en retenir :
- le vrai concurrent du planner, c'est Excel et Google Forms, et WeddingPlan le dit dans ses adresses de pages ;
- l'essai gratuit est la norme côté pros ;
- **à 79 € par mariage, Wedillybird coûte environ moitié moins que l'offre à l'événement de WeddingPlan (dès 150 €)**, un argument à mettre en avant sans attaquer personne.

### Pinvite (pinvite.io)

- **Référencement programmatique.** 1 256 pages en six langues dont le français : `/digital-invitations/{type d'événement}`, `/guides/wedding-gift-calculator`, `/ai/text-invitation-generator`, `/texts/…`, `/templates/…`, `/integrations/guides/canva`. 133 pages mises à jour en 90 jours. [REM]
- **Outils gratuits.** Générateur de texte d'invitation par IA, générateur de discours, calculateur de cadeau. Ce sont des aimants à recherche. [llms.txt pinvite.io]
- **Démo publique.** Un tableau de bord de démonstration ouvert, `/demo/pinvite/statistics`, avec un seul bouton : « Start for free ». [REM]
- **Prix.** Essai gratuit et offre à vie. Aucune balise publicitaire détectée, aucune publicité Meta trouvée.

Ce qu'il faut en retenir : montrer le tableau de bord rempli, pas seulement l'invitation. Wedillybird a déjà `/demo` ; un planner doit pouvoir y voir la vue « liste d'invités le jour J ».

### Joy (withjoy.com), repère américain

- Gratuit (0 $). 47 220 pages, dont 378 pages de glossaire et 270 pages de styles d'invitation. Application à 8 744 notes, moyenne 4,8. Programme d'affiliation via impact.com. Tous les liens de l'accueil portent des paramètres UTM (`utm_source=marcom`). [REM]

Ce qu'il faut en retenir : à court terme, seule la discipline des UTM sur chaque lien est à copier.

### Revelia Studio, trouvé dans la Bibliothèque Meta

Un studio d'invitations digitales qui fait de la publicité en France depuis le **24 juin 2026**, toujours active le 5 décembre, soit plus de 160 jours. Un annonceur qui maintient une publicité cinq mois la juge probablement rentable (déduction : aucun chiffre de résultat n'est public). Les accroches :

- « Chaque mariage commence par une invitation. »
- « Touchez pour entrer. Le reste vous appartient. »
- « L'enveloppe s'ouvre, la musique commence, et votre histoire se dévoile. »

Deux fabricants de faire-part papier (Monfairepart depuis le 27 février 2026, Maison June) poussent la même mécanique d'entrée : « 2 échantillons gratuits ». [Bibliothèque Meta]

Ce qu'il faut en retenir : ce qui se vend auprès des couples, c'est l'émotion de l'ouverture. Wedillybird a déjà des invitations cinématiques (`public/cinematics`, thèmes floral et jardin japonais). Elles doivent être au centre de toute démo et de tout contenu.

## 2. Ce que Wedillybird peut copier

Filtre : budget proche de zéro, un fondateur seul, cible planners d'Île-de-France. Chaque ligne renvoie au concurrent qui le fait déjà.

| # | Tactique | Copiée de | Effort | Pour la tête de pont ? |
|---|---|---|---|---|
| 1 | **Une page par métier**, dans les mots du métier. Commencer par une seule : « Wedding planner : gérez les invités de vos mariages, de l'invitation à l'entrée » | Oui et Vous, WeddingPlan | 1 jour | oui |
| 2 | **Pages « alternative à »** contre le vrai concurrent : « Gérer la liste d'invités sans Excel », « Remplacer Google Forms pour les RSVP de mariage » | WeddingPlan, QuikRSVP | 1 jour chacune | oui |
| 3 | **Le prix au mariage mis en avant, chiffré** : « 79 € par mariage, sans abonnement ». Comparer à « un abonnement mensuel » sans nommer de concurrent | WeddingPlan (offre à l'événement), Oui et Vous (« jamais d'abonnement ») | texte | oui |
| 4 | **Une démo qu'on peut ouvrir seul** : un tableau de bord rempli d'un faux mariage, avec la vue jour J | Pinvite | existe déjà (`/demo`) : à vérifier et à compléter | oui |
| 5 | **Une ligne de preuve courte sous chaque appel à l'action**, dès qu'il y a de vrais chiffres (« 3 mariages, 412 invités, 0 file d'attente à l'entrée ») | WeddingPlan (« +1 000 utilisateurs actifs ») | texte, après les pilotes | oui, à partir du jour 60 |
| 6 | **Avis vérifiables** : une page Trustpilot ou Google Business, alimentée par chaque pilote | MyInvit (22 avis suffisent) | 1 h, puis une demande par mariage | oui |
| 7 | **L'ouverture de l'invitation comme accroche** : vidéo verticale de 10 à 15 secondes de l'enveloppe qui s'ouvre, réutilisable en démo, sur Instagram et dans les messages | Revelia Studio | une demi-journée | oui (sert aussi les couples) |
| 8 | **Message par métier pour les prescripteurs** : un texte pour les photographes, un pour les DJ, un pour les lieux | WeddingPlan (publicités par métier) | 2 h | oui |
| 9 | **Fichier `llms.txt`** décrivant Wedillybird, ses prix et ses pages | Oui et Vous, QuikRSVP, Pinvite | 1 h | utile, faible priorité |
| 10 | **UTM sur chaque lien envoyé** (prospection, partenaires, Instagram) | Joy | 30 min | oui |

À ne pas copier maintenant :

- **la production de contenu en masse dans sept langues** (QuikRSVP, Pinvite) : un fondateur seul n'a pas ce temps, et la cible planner tient en quelques centaines de noms ;
- **la publicité payante** (WeddingPlan, Mariages.net) : pas avant trois témoignages réels ;
- **l'entrée gratuite pour les couples** (Oui et Vous, QuikRSVP) : à décider sur les chiffres, voir section 3 ;
- **l'essai gratuit de 15 jours sur l'abonnement** (WeddingPlan) : inutile tant que l'offre mise en avant est le paiement au mariage, avec le premier offert.

## 3. Conseil marketing simulé

> Conseil simulé : chaque avis est construit à partir des cadres et des positions publiés par chaque expert, pas d'une relecture réelle. Aucun d'eux n'a donné d'avis sur Wedillybird.

### La question posée

Avec zéro vente, environ 3 visites par jour, un fondateur seul et aucun budget : faut-il confirmer la tête de pont « planners d'Île-de-France à 79 € par mariage », avec quel positionnement, quels premiers canaux, faut-il offrir le premier mariage, et faut-il une entrée gratuite pour les couples ?

### Experts réunis

April Dunford (positionnement), Alex Hormozi (offre), Gary Halbert (marché et liste), Seth Godin (plus petite audience viable) et Byron Sharp, désigné contradicteur parce que ses travaux contestent le ciblage étroit et la différenciation.

### April Dunford : se placer là où l'on gagne

Sa première question serait : que fait un planner si Wedillybird n'existe pas ? D'après ce qu'on voit chez les concurrents, il utilise un tableur, Google Forms, des groupes WhatsApp et une liste papier à l'entrée. WeddingPlan l'a compris : ses pages sont titrées « alternative à Excel », « alternative à Typeform ». Le vrai concurrent est le statu quo, pas Oui et Vous.

Les attributs que les alternatives n'ont pas : l'entrée par QR code qui marche sans réseau, la galerie où chaque invité retrouve ses photos avec un selfie, et le tout dans un seul outil, de l'invitation à la sortie. Dans la catégorie « invitation numérique », ces atouts disparaissent derrière huit concurrents. Dans une catégorie plus étroite, « gestion des invités du mariage, jusqu'à l'entrée », Wedillybird est seul. C'est son style « gros poisson dans une petite mare ».

Elle insisterait sur le pitch : partir d'une observation du marché (le jour J, la liste d'invités est le seul document que personne ne contrôle vraiment), passer honnêtement en revue les alternatives, puis montrer le produit, la preuve, l'offre.

**En une phrase :** sortir de « l'invitation WhatsApp », vendre la maîtrise des invités jusqu'à l'entrée de la salle.

### Alex Hormozi : l'offre avant le message

Il passerait l'offre à travers son équation de valeur. Le résultat rêvé du planner : un jour J sans file d'attente ni invité oublié, et des couples qui le recommandent. La probabilité perçue est aujourd'hui faible : aucun client, aucun avis. Le délai est long : on ne voit le résultat qu'au mariage. L'effort, lui, est faible si le fondateur prépare le premier mariage avec le planner.

Le premier mariage offert ne le gênerait pas, à condition qu'il ne soit pas une remise : un pilote structuré, avec des contreparties écrites (un appel de retour, un témoignage si satisfait, l'engagement de faire le mariage suivant au tarif normal). Il refuserait de baisser le prix : 79 € sur un mariage qui coûte en moyenne près de 19 300 € (Mariages.net, cité par l'audit) n'est pas un frein. Il ajouterait une garantie pour faire monter la probabilité perçue.

Son diagnostic par défaut : pas assez de volume. Sa règle des « 100 actions par jour pendant 100 jours » est irréaliste pour un fondateur seul qui doit aussi faire tourner le produit. Ramenée à son esprit : un quota quotidien fixe, compté chaque jour.

**En une phrase :** premier mariage offert mais encadré par écrit, prix inchangé, garantie claire, et un quota quotidien de prises de contact.

### Gary Halbert : trouver la foule affamée

Sa question : qui a déjà payé pour ce genre de chose ? Les planners qui ont un compte Premium sur Mariages.net, ceux qui utilisent un logiciel comme WeddingPlan, ceux qui exposent dans les salons du mariage. Ils ont prouvé qu'ils paient pour des clients et pour du temps gagné. C'est la liste à construire en premier, avant d'écrire une ligne.

Il dirait que le premier message doit arriver dans la « pile A » : un message personnel, court, sur le canal où le planner répond vraiment (Instagram, WhatsApp professionnel, e-mail nominatif), pas une plaquette. Et il voudrait un « accroche-regard » : par exemple, une vraie invitation Wedillybird au nom de l'agence du planner, préparée pour lui et envoyée avec le premier message.

Enfin : tout ce qui n'amène pas d'argent cette semaine attend. Plus de nouvelles fonctions, plus de nouvelles langues.

**En une phrase :** la liste avant le texte, un message personnel avec une invitation faite pour le planner, et le fondateur qui vend au lieu de coder.

### Seth Godin : la plus petite audience qui compte

Sa question : pour qui, et pour quoi ? La plus petite audience viable, c'est une vingtaine de planners d'Île-de-France qui vendent à leurs couples « un jour J sans stress ». Si cinq d'entre eux sont ravis, ils en parleront à d'autres, parce que les planners se connaissent et se recommandent des prestataires.

Le produit doit donner quelque chose à raconter : l'invité qui entre en dix secondes avec son QR code, celui qui retrouve ses photos le lendemain avec un selfie. Une réponse à une invitation, elle, ne se raconte pas.

Il mettrait en garde contre la prospection de masse : un message sur mesure à vingt personnes vaut mieux qu'un message générique à deux cents. Et il conseillerait de publier régulièrement, même peu, pour montrer le travail en cours.

**En une phrase :** ravir vingt planners plutôt que convaincre deux cents, et faire du jour J la chose dont on parle.

### Byron Sharp : le contradicteur

Il contesterait le principe même : les marques grandissent en touchant davantage d'acheteurs, pas en ciblant étroitement. Les planners pèsent moins de 10 % des mariages français (Xerfi, cité par l'audit). Une stratégie qui n'existe qu'à travers eux plafonne vite. Les couples, eux, cherchent tous à un moment « comment envoyer les invitations » ou « comment gérer les réponses ». Si Wedillybird n'est présent dans aucune de ces situations d'achat, il n'existe pas pour eux.

Il pousserait deux choses : une entrée gratuite pour les couples, puisque les concurrents qui ont du volume en ont tous une, et des signes distinctifs constants (couleurs, ouverture de l'invitation, nom) répétés partout, plutôt qu'une différenciation que peu d'acheteurs perçoivent.

Il reconnaîtrait qu'à disponibilité quasi nulle, ses lois aident peu à trouver les premiers clients. Son avertissement porte sur la suite : ne pas confondre une tête de pont avec une stratégie de croissance.

**En une phrase :** la cible planner peut lancer, mais elle ne fera pas grandir ; préparer dès maintenant la présence auprès des couples.

### Où le conseil n'est pas d'accord

1. **Cible étroite ou présence large.** Godin, Halbert et Dunford veulent concentrer l'effort sur une vingtaine de planners. Sharp rappelle que cette cible plafonne vite. L'arbitrage réel : trouver les dix premiers clients, ou devenir visible pour le marché entier. Ce qui tranche : le taux de réponse et de démo des planners sur 30 jours. Au-dessus de 15 % de réponses et 3 pilotes signés, on garde le cap ; en dessous, on rééquilibre vers les couples.
2. **Offrir le premier mariage, avec ou sans conditions.** Hormozi veut un pilote encadré par écrit, avec une suite payante prévue. L'approche de Godin pousse vers la générosité sans contrepartie, pour gagner la confiance. L'arbitrage : vitesse de conversion contre qualité de la relation. Ce qui tranche : la part des pilotes qui font un deuxième mariage payant. Proposition : conditions légères (appel de retour, témoignage si satisfait), pas d'engagement d'achat imposé.
3. **Entrée gratuite pour les couples.** Sharp la veut, pour exister là où les couples comparent. Hormozi et Dunford disent de ne pas se battre contre le gratuit sur un marché saturé, et de ne pas détourner l'effort de la tête de pont. Ce qui tranche : les chiffres PostHog d'inscription, de création et de paiement des couples au jour 45. Si les couples qui créent un événement ne passent pas au paiement, une entrée gratuite plafonnée devient le test suivant.
4. **Différencier ou se rendre reconnaissable.** Dunford construit tout sur des atouts uniques ; Sharp doute que les acheteurs les perçoivent et préfère des signes distinctifs répétés. Les deux tiennent ensemble : la différence porte le pitch fait aux planners en face à face, les signes distinctifs portent tout ce que voient les couples et les invités.

### Synthèse du président de séance

La tête de pont est confirmée : planners et coordinateurs du jour J indépendants d'Île-de-France, au paiement par mariage. Au stade actuel (aucune preuve, aucun trafic), c'est le seul segment où un fondateur seul peut obtenir un client en 30 jours. Le positionnement de Dunford porte le pitch, l'offre encadrée de Hormozi porte la conversion, la liste de Halbert porte la prospection.

- **À faire :** construire la liste des 100 planners avant d'écrire les messages ; lancer l'offre « planners fondateurs » (cinq places) ; préparer une invitation Wedillybird au nom de chaque prospect prioritaire ; compter les prises de contact chaque jour.
- **Seuil d'alerte (Sharp) :** si au jour 30 il y a moins de 3 pilotes signés malgré 60 prises de contact, la cible ne répond pas. On rééquilibre alors vers les couples : entrée gratuite plafonnée et pages sur les moments où les couples cherchent.
- **Ce qu'on ne fait pas :** baisser le prix, lancer la publicité, ouvrir un autre marché.

## 4. La stratégie

### 4.1 Positionnement

**Pour qui.** Les wedding planners et coordinateurs du jour J indépendants d'Île-de-France, qui organisent de 5 à 30 mariages par an (fourchette à confirmer en entretien) et gèrent aujourd'hui leurs invités avec un tableur, Google Forms et WhatsApp.

**Contre quoi.** Le tableur et les relances à la main, sans nommer de concurrent.

**Catégorie.** La gestion des invités du mariage, de l'invitation à l'entrée de la salle.

**Ce que Wedillybird fait et que les alternatives ne font pas ensemble :**

- invitations envoyées sur WhatsApp, un lien par invité, réponses centralisées dans un seul tableau ;
- entrée par QR code le jour J, qui marche même sans réseau dans la salle ;
- plan de table relié aux réponses ;
- galerie où chaque invité retrouve ses photos avec un selfie (forfait Premium) ;
- une invitation qui s'ouvre comme une vraie enveloppe, en musique.

**Phrase de positionnement à utiliser en démo :**

> Wedillybird gère les invités de vos mariages, de l'invitation jusqu'à l'entrée de la salle. Vos couples envoient leurs invitations sur WhatsApp, vous voyez toutes les réponses au même endroit, et le jour J les invités entrent avec leur QR code, même sans réseau. 79 € par mariage, sans abonnement.

**Observation de départ pour le pitch** (à valider en entretien, ne pas l'affirmer comme un fait avant) :

> Le jour J, tout est calé au quart d'heure, sauf la liste d'invités. Elle a bougé jusqu'à la veille, elle existe en trois versions, et c'est souvent un témoin qui la tient à l'entrée.

**Pour les couples**, sans effort dédié pendant 90 jours : garder le titre actuel et ajouter partout « Créez votre invitation gratuitement, vous payez seulement pour l'envoyer ».

### 4.2 L'offre « planners fondateurs »

| Ce que Wedillybird donne | Ce que le planner donne |
|---|---|
| Un mariage réel complet offert, au niveau du forfait pro au mariage (150 invités inclus) | Un mariage réel dans les 6 mois, avec l'accord du couple |
| Une mise en place faite avec lui : import des invités, réglage de l'invitation, test d'envoi | Un appel de retour de 20 minutes après l'envoi des invitations, puis un autre après le jour J |
| Un accès direct au fondateur par WhatsApp pendant le mariage | Un témoignage écrit, nom et photo, avec accord signé, **seulement s'il est satisfait** |
| Le tarif de 79 € par mariage garanti pendant 12 mois ensuite (à valider : aucun changement de prix n'est fait ici) | Le droit de citer son agence comme utilisatrice, s'il l'accepte |

Mise en œuvre : le forfait offert passe par la fonction d'administration `grantEventPlan`, déjà codée et tracée. Aucun changement de prix, de Stripe ni de code n'est nécessaire.

Les cinq places sont réelles. Si plus de cinq planners acceptent, les suivants passent au tarif normal, avec la même mise en place offerte.

Option pour les planners qui ne veulent rien payer : recommander Wedillybird à leurs couples, qui achètent eux-mêmes l'Essentiel ou le Premium. Le programme partenaires existant leur verse 20 % du montant hors taxes, soit 9,83 € sur un Premium à 59 € (conditions publiques, article 5). Ce n'est pas l'offre principale : le couple paie et le planner perd la main sur l'outil. Mais elle évite un « non » sec.

### 4.3 Les trois canaux à lancer, dans l'ordre

#### Canal 1 : prospection directe par le fondateur (semaines 1 à 12)

C'est le canal principal : les deux autres s'appuient sur les contacts qu'il ouvre.

Premières actions :

1. **Construire la liste (semaine 1, 2 jours).** 100 planners et coordinateurs d'Île-de-France, dans un tableur : nom, agence, ville, Instagram, e-mail, téléphone pro, nombre d'avis, source, statut. Sources, par ordre de qualité :
   - annuaire Mariages.net, catégorie wedding planner, Île-de-France, en notant ceux qui ont le badge Wedding Awards ou beaucoup d'avis (ils paient et travaillent) ;
   - planners.fr, région Île-de-France ;
   - Instagram, recherche par mots-clés (« wedding planner Paris », « coordinatrice jour J ») ;
   - Google Maps, « wedding planner » sur Paris et la petite couronne.
   Ordre de grandeur : un agrégateur tiers recense 89 entreprises de planning de mariage à Paris et 597 en France (RevenueBase, novembre 2026, à confirmer). 100 noms en Île-de-France est atteignable.
2. **Classer en trois niveaux.** A : planners actifs sur Instagram avec des mariages de plus de 100 invités ; B : coordinateurs jour J ; C : le reste. Commencer par A.
3. **Préparer l'accroche.** Pour les 20 premiers prospects A : une invitation de démonstration au nom de leur agence (couple fictif, leurs couleurs si possible), à partir de `/demo`. Une demi-heure chacune. C'est l'« accroche-regard » de Halbert.
4. **Cadence.** 10 premiers messages par jour ouvré, plus les relances. Message personnalisé à la première ligne (un mariage récent vu sur leur Instagram). Relance à J+4, puis à J+10, puis on arrête.
5. **Démo de 20 minutes**, en visio ou sur place. Déroulé en section 5.5.
6. **Suivi** dans le tableur : contacté, répondu, démo, pilote, mariage créé, invitations envoyées, payant. Chaque lien envoyé porte des UTM (`utm_source=outreach&utm_medium=dm&utm_campaign=planners-idf`).

Repère d'effort : environ 1 h 30 par jour.

#### Canal 2 : prescripteurs du jour J (semaines 3 à 12)

Photographes, vidéastes, DJ et lieux de réception voient chaque semaine des mariages et connaissent les planners. Le programme partenaires est déjà en ligne (lien suivi, code promo, 20 % de commission sur les forfaits couple, espace `/partenaire`).

Premières actions :

1. Lister 30 photographes et vidéastes d'Île-de-France qui travaillent avec les planners de la liste (ils sont souvent tagués dans les publications des planners).
2. Leur parler de la galerie avec recherche par selfie, qui met leur travail sous les yeux de chaque invité.
3. Leur proposer deux choses : recommander Wedillybird aux couples avec leur code, et présenter Wedillybird aux planners avec qui ils travaillent.
4. Un message par métier (photographe, DJ, lieu), sur le modèle des publicités par métier de WeddingPlan.

Ne pas confondre : la commission du programme ne porte que sur les forfaits couple, pas sur l'offre pro (conditions publiques, article 3).

#### Canal 3 : trois pages pour les planners, puis la preuve (semaines 2 à 12)

Aucun blog généraliste : trois pages, chacune prévue pour un usage précis.

1. **`/pros/wedding-planner`** (ou section de `/pros`) : la page vers laquelle pointent tous les messages. Le prix au mariage en haut, la démo, la vidéo d'ouverture, le formulaire de rendez-vous (`/contact?subject=demo-pro`, déjà en place sur la branche `audit-gtm`). Modèle : `ouietvous.com/wedding-planner-gestion-rsvp`.
2. **« Gérer la liste d'invités d'un mariage sans Excel »** : page « alternative à », sur le modèle des 40 pages de WeddingPlan. Elle sert aussi à répondre à l'objection « j'ai déjà mon tableur ».
3. **« Contrôle des entrées par QR code pour un mariage »** : la requête où Wedillybird a un vrai avantage et peu de concurrents d'après l'audit.

Ensuite, à partir des premiers pilotes : une page de cas réel par mariage (avec accord), et la demande d'avis Google ou Trustpilot après chaque mariage.

Présence de marque minimale, en parallèle : un compte Instagram au nom exact, une page LinkedIn, une fiche Google Business Profile, déclarés dans `sameAs`. Une publication par semaine sur Instagram suffit : la vidéo d'ouverture, une coulisse de mise en place avec un planner, un chiffre réel. Le but : qu'un planner qui vérifie le compte après avoir reçu un message trouve un compte actif.

### 4.4 Plan à 30, 60 et 90 jours

Point de départ : le 8 décembre 2026. Les cibles sont des cibles de pilotage, pas des prévisions. Elles sont à recalibrer au jour 30 avec les vrais chiffres.

**Jours 1 à 30 (jusqu'au 7 janvier) : liste, démos, premiers pilotes**

Une réserve sur ce mois : il couvre les fêtes de fin d'année, où la plupart des planners ralentissent (à confirmer). Concentrer les envois sur les deux premières semaines de décembre et la première de janvier.

| Cible | Valeur |
|---|---|
| Planners listés et classés | 100 |
| Planners contactés | 60 |
| Taux de réponse | 15 % ou plus |
| Démos faites | 10 |
| Pilotes « planners fondateurs » signés | 3 |
| Mariages pilotes créés dans Wedillybird | 2 |
| Pages publiées | `/pros/wedding-planner` |
| Préalables produit levés | correctifs de la PR #122 fusionnés, modèles WhatsApp approuvés par Meta, envoi réel testé |

**Jours 31 à 60 (jusqu'au 6 février) : premières invitations réelles**

| Cible | Valeur |
|---|---|
| Planners contactés (cumul) | 100 |
| Démos (cumul) | 18 |
| Pilotes signés (cumul) | 5 |
| Mariages pilotes avec invitations envoyées | 2 |
| Taux de réponse des invités (RSVP reçus / invitations envoyées) | mesuré et noté |
| Premier mariage payé à 79 € (planner hors pilote, ou deuxième mariage d'un pilote) | 1 |
| Prescripteurs inscrits au programme partenaires | 5 |
| Pages publiées (cumul) | 3 |
| Premier témoignage écrit sur la phase invitations | 1 |

**Jours 61 à 90 (jusqu'au 8 mars) : preuve et répétition**

| Cible | Valeur |
|---|---|
| Mariages avec invitations envoyées (cumul) | 6 |
| Mariages payés à 79 € (cumul) | 3 |
| Planners payants distincts | 2 |
| Témoignages signés publiés | 3 |
| Avis publics (Google ou Trustpilot) | 5 |
| Mariages créés par des couples venus d'un lien partenaire ou d'une page invité | 2 |
| Décisions écrites | entrée gratuite couples oui ou non, abonnement pro gardé ou non, suite du plan |

Chiffre d'affaires réaliste au jour 90 : quelques centaines d'euros (3 mariages à 79 € = 237 €, plus d'éventuels forfaits couple). L'enjeu des 90 jours, ce sont les preuves (mariages réels, témoignages, taux de réponse des invités) qui rendront les canaux suivants rentables. Les premiers jours J des pilotes auront sans doute lieu au printemps et à l'été 2027.

### 4.5 Les chiffres à lire chaque lundi

Une ligne par semaine, dans un tableur. Trente minutes le lundi matin.

**Prospection (tableur de suivi, hors PostHog)**

| Indicateur | Source |
|---|---|
| Prises de contact de la semaine | tableur |
| Réponses, taux de réponse | tableur |
| Démos faites | tableur |
| Pilotes signés, payants | tableur, admin |

**Site et produit (PostHog, Vercel Analytics)**

| Indicateur | Événement ou source | Existe déjà ? |
|---|---|---|
| Visites, par source (UTM `outreach`, `partner`, `instagram`) | Vercel Analytics, PostHog | oui |
| Visites de `/pros` et de `/pros/wedding-planner` | PostHog | oui (pages vues) |
| Demandes de démo | `pro_demo_requested` | non, à ajouter (liste de l'audit) |
| Arrivées par lien partenaire | `partner_link_visited` | non, à ajouter |
| Inscriptions, rôle pro ou couple | `signup_completed`, `onboarding_completed` | oui |
| Événements créés | `event_created` | non, à ajouter |
| Aperçus d'invitation | `invitation_previewed` | non, à ajouter |
| Invitations envoyées, échecs d'envoi | `invitations_sent`, `invitation_send_failed` | non, à ajouter |
| Invitations vues par les invités | `invitation_viewed` | oui |
| RSVP reçus | `rsvp_submitted` | oui |
| Clics « Créer mon invitation » depuis une page invité | `cta_clicked` sur la page invité | oui, à vérifier |
| Passages au paiement, paiements | `checkout_started`, `purchase_completed` | oui |

Les quatre chiffres qui comptent vraiment, à suivre en premier : prises de contact, démos, mariages avec invitations envoyées, mariages payés.

### 4.6 Ce qu'on arrête pendant 90 jours

- **Le marché américain** : aucune prospection, aucun contenu, aucune publicité. Le SMS et la taxe de vente ne sont pas prêts.
- **Les nouvelles langues et devises.** On garde les sept langues existantes, on n'en ajoute aucune, on n'y investit pas de temps.
- **Les nouvelles fonctions**, en particulier Zapier, la reprise HoneyBook et l'API. Seuls les correctifs et ce que les pilotes demandent pour tenir leur mariage passent.
- **La mise en avant des abonnements pros** (99, 219, 449 € par mois). Ils restent en ligne, mais le paiement au mariage passe devant partout.
- **Les affirmations invérifiables** listées dans l'audit (« Le plus choisi », intégrations non livrées, « 98 % d'ouverture », hébergement en Europe à vérifier).
- **La publicité payante**, tant qu'il n'y a pas trois témoignages réels.
- **Les articles de blog généralistes.** Seules les trois pages prévues au canal 3.

## 5. Modèles de messages (brouillons, rien n'a été envoyé)

Tous les crochets sont à remplir. Chaque message est à relire et à adapter avant envoi. Le vouvoiement est la règle par défaut ; passer au tutoiement si le planner tutoie sur son Instagram.

### 5.1 Premier message Instagram à un planner

> Bonjour [prénom], j'ai vu le mariage de [couple ou lieu] que vous avez organisé, [détail précis et sincère].
>
> Je développe Wedillybird, un outil qui gère les invités d'un mariage de l'invitation jusqu'à l'entrée : envoi sur WhatsApp, réponses au même endroit, QR code à l'entrée le jour J, même sans réseau.
>
> Je vous ai préparé une invitation d'exemple au nom de [agence] : [lien avec UTM]
>
> Je cherche cinq planners en Île-de-France pour l'utiliser sur un vrai mariage, offert. Vingt minutes cette semaine pour vous montrer ?

### 5.2 Premier e-mail à un planner

Objet : Une invitation au nom de [agence]

> Bonjour [prénom],
>
> Je m'appelle [prénom du fondateur], je développe Wedillybird à [ville].
>
> Une question que je pose à tous les planners que je rencontre : le jour J, qui tient la liste d'invités à l'entrée, et dans quelle version ?
>
> Wedillybird prend en charge les invités d'un mariage du début à la fin. Les couples envoient leurs invitations sur WhatsApp, un lien par invité. Vous voyez toutes les réponses au même endroit, avec les régimes alimentaires. Le jour J, chaque invité entre avec son QR code, même sans réseau dans la salle. Après la fête, chacun retrouve ses photos dans la galerie avec un selfie.
>
> J'ai préparé une invitation d'exemple au nom de [agence] pour que vous voyiez ce que reçoivent les invités : [lien avec UTM]
>
> Le tarif est de 79 € par mariage, sans abonnement. Pour lancer l'outil, j'offre un mariage complet à cinq planners d'Île-de-France, avec la mise en place faite ensemble. En échange, je vous demande deux appels de retour, et un témoignage seulement si vous êtes satisfait.
>
> Est-ce que vingt minutes [jour] ou [jour] vous conviendraient ?
>
> [prénom du fondateur]
> [téléphone]

### 5.3 Relance à J+4

> Bonjour [prénom], je me permets de remonter mon message. L'invitation au nom de [agence] est toujours en ligne : [lien]. Si le moment n'est pas le bon, dites-le moi simplement, je ne relancerai pas.

### 5.4 Message à un photographe ou vidéaste

> Bonjour [prénom], je suis vos photos de mariage depuis [mariage, lieu ou détail].
>
> Je développe Wedillybird, un outil d'invitations et de gestion des invités. Il a une galerie où chaque invité retrouve ses photos en prenant un selfie : vos photos arrivent directement sous les yeux de chaque invité, avec votre nom.
>
> Je cherche quelques photographes d'Île-de-France pour le recommander aux couples et aux planners avec qui ils travaillent. Le programme partenaires vous verse 20 % sur chaque forfait couple vendu avec votre code.
>
> Je peux vous montrer la galerie en dix minutes ?

### 5.5 Déroulé de la démo (20 minutes)

1. **Deux minutes : comprendre.** Combien de mariages par an, quelle taille, comment ils gèrent les invités aujourd'hui, ce qui coince le jour J.
2. **Deux minutes : l'observation de départ.** La liste qui bouge jusqu'à la veille, les trois versions, le témoin à l'entrée. Vérifier que ça leur parle. Si non, noter pourquoi.
3. **Huit minutes : le produit, dans l'ordre du mariage.** Ouverture de l'invitation (la vidéo), réponse d'un invité en 30 secondes, tableau des réponses, plan de table, scan d'un QR code en mode avion, galerie et recherche par selfie.
4. **Trois minutes : l'offre.** 79 € par mariage, sans abonnement. 150 invités inclus, 0,25 € par invité au-delà (soit 37,50 € pour un mariage de 300 invités). Premier mariage offert pour les cinq planners fondateurs, conditions en une page.
5. **Cinq minutes : objections et suite.** Fixer la date de mise en place du premier mariage avant de raccrocher.

Questions à poser à chaque démo, pour vérifier les hypothèses (noter les réponses) :

- Combien d'invités en moyenne, et combien de mariages avec des familles dans plusieurs pays ?
- Vos couples utilisent-ils déjà WhatsApp pour leurs invités ?
- Préférez-vous payer par mariage ou par mois ?
- Refacturez-vous ce type d'outil à vos couples ?

### 5.6 Demande de témoignage après le mariage

> Bonjour [prénom], merci encore pour [mariage]. Est-ce que vous accepteriez d'écrire deux ou trois phrases sur ce que Wedillybird a changé pour vous, ou pour vos invités ? Je vous enverrai le texte final pour accord avant toute publication, avec votre nom et une photo de votre choix. Si vous préférez ne pas le faire, aucun souci.

## 6. Préalables avant le premier mariage réel

Ces points conditionnent l'envoi du premier mariage pilote, pas le début de la prospection.

1. **Correctifs de la campagne de tests.** La PR #122 est ouverte au 5 décembre. Le rapport n° 2 laisse trois bugs majeurs : droits de facturation d'une agence trop larges, plafond de 100 invitations de l'Essentiel contournable, déconnexion de l'admin. Le premier concerne directement les agences que l'on veut recruter.
2. **Modèles WhatsApp approuvés par Meta** (`wedding_invitation_*`, relances J-7 et J-1), puis un envoi réel testé de bout en bout en production. Sans cela, la promesse principale du pitch n'est pas tenue. État à confirmer dans Meta Business Manager.
3. **Affirmations corrigées sur `/pros` et `/forfaits-pros`** : badge « Le plus choisi », intégrations affichées « Bientôt » dans l'application, marque blanche promise au Starter mais refusée dans la facturation (constat INT2-007 du rapport n° 2).
4. **Mentions légales complètes.** Un planner qui vérifie le site avant de confier ses couples regardera qui est derrière.
5. **La démo `/demo`** montre-t-elle la vue planner (tableau des réponses, entrée par QR) ? À vérifier avant la première démo.

## 7. Hypothèses et points à confirmer

- Saisonnalité des mariages en France (part des mariages entre mai et septembre) : à confirmer sur INSEE.
- Délai habituel entre l'envoi des invitations et le mariage en France : supposé de 2 à 4 mois, à confirmer en entretien.
- Nombre de planners indépendants en Île-de-France : 89 entreprises à Paris selon RevenueBase, chiffre tiers non vérifié.
- Nombre de mariages par an et par planner : à mesurer en entretien.
- Statistiques des comptes sociaux des concurrents : non collectées (clé d'API absente).
- Publicités Google des concurrents : non vérifiées.
- Taux de réponse de 15 % sur la prospection : cible de pilotage, pas un chiffre de marché.
- Le tarif de 79 € « garanti 12 mois » pour les planners fondateurs : proposition, à valider par le fondateur.
- Ralentissement des planners pendant les fêtes de fin d'année : supposé.

## Sources

Collecte automatique (Reverse Engineer Marketing, 5 décembre 2026), runs :
`ouietvous.com-202612051744`, `quikrsvp.com-202612051744`, `myinvit.com-202612051744`, `weddingplan.fr-202612051744`, `pinvite.io-202612051744`, `mariages.net-202612051744`, `withjoy.com-202612051744` (dossiers dans `~/.cache/reverse-engineer-marketing/runs/`).

Bibliothèque publicitaire Meta, France, publicités actives, consultée le 5 décembre 2026 :

- recherche « invitation mariage » : facebook.com/ads/library/?active_status=active&ad_type=all&country=FR&q=invitation%20mariage
- recherches « mariages.net », « weddingplan », « reveliastudio », « invitation digitale mariage », « pinvite », « myinvit », « quikrsvp », « Oui et Vous »

Pages lues :

- ouietvous.com/tarifs, ouietvous.com/wedding-planner-gestion-rsvp, ouietvous.com/sitemap.xml
- weddingplan.fr/fr/tarifs/wedding-planner, weddingplan.fr/sitemap.xml
- quikrsvp.com/fr/zola-alternative, quikrsvp.com/fr/resources/paperless-post-alternatives
- trustpilot.com/review/myinvit.com, instagram.com/myinvit_fairepart
- pinvite.io/llms.txt, pinvite.io/sitemap.xml
- mariages.net/wedding-awards/ile-de-france
- revenuebase.ai/companies/wedding-planning-and-coordination-companies/france/paris
- planners.fr/wedding-planners/ile-de-france

Documents internes : `.context/audit-commercial-2026-12.md` (worktree `audit-gtm-c2aec7`), rapports de tests n° 1 et 2 (notes de session), conditions du programme partenaires (`messages/fr.json`, articles 3 et 5).

Liens de vérification manuelle pour ce qui n'a pas pu être collecté :

- Google Ads : adstransparency.google.com/?region=anywhere&domain=ouietvous.com (remplacer le domaine pour chaque concurrent)
- Instagram : instagram.com/ouietvous_officiel, instagram.com/quikrsvp, instagram.com/weddingplan_france, instagram.com/mariagesnet
- TikTok (bibliothèque UE) : library.tiktok.com/ads
- LinkedIn : linkedin.com/ad-library/search?accountOwner=WeddingPlan
