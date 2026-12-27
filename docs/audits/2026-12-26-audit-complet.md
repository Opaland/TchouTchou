# Audit complet du 26 décembre 2026 : design, UI/UX, et cap du produit

Neuf regards ont mené leur tâche sur l'application construite (version de
`main` au 26/12, commit `fdea7e3`), chacun avec captures et mesures :

- cinq regards de métier : Inès (design d'interface), Victor (UX adultes et
  accessibilité), Lou (UX enfants), Zoé (direction artistique jeunesse),
  Armand (direction artistique adultes et impression) ;
- quatre personas de `docs/PERSONAS.md` : Léo (4 ans), Camille (parent
  pressé), Thomas (modéliste), Élodie (tante de passage).

Tout a été jugé dans Chromium piloté par Playwright, en 390 × 844,
1024 × 768 et 1280 × 800, plus 320 px, zoom 200 % et téléphone couché.
**Rien n'a été essayé sur un vrai appareil, avec un vrai enfant, un lecteur
d'écran, une imprimante ou du son** : ce qui en dépend est à confirmer.

## 1. Le verdict en une phrase

**L'application ne doit pas tout changer : elle est rangée à l'envers.** Ce
qu'elle a de meilleur (le train qui roule dans son paysage, le guide de
montage, l'atelier) est solide et mesuré bon ; mais elle s'ouvrait sur un
formulaire d'inventaire, et le train n'arrivait qu'au quatrième geste, après
160 mots à lire. Cinq des neuf regards l'ont dit sans se concerter.

## 2. Ce qui tient, à ne pas casser

- Le monde en 3D : 17 choses à nommer sur un tour du « huit » (gare, moulin,
  étang, montgolfière…), la nuit, quatre locomotives (Zoé).
- Le guide de montage : une décision par écran, consignes de 4 à 10 mots (Lou).
- L'atelier : tuiles de 78 × 103 px lisibles sans lire, tout tient à l'écran.
- Le socle mesurable : aucune cible d'enfant sous 44 px, aucun texte actif
  sous 4,5:1, focus visible partout, aucun débordement à 390 et 1280 (Inès,
  Victor).
- Le moteur : cotes justes au centimètre contre le plan, 139 ms pour six
  idées avec 126 rails, 92 % de la caisse employée dès le troisième lot (Thomas).
- Les rattrapages : caisse, meuble, pièce, atelier, drapeau, favori s'annulent.
- Une seule fonte, un rythme vertical régulier (18 et 27 px), une palette
  tenue (Armand).

## 3. Les constats, par gravité

### Hauts

| # | Constat | Preuve | Qui | État |
|---|---|---|---|---|
| H1 | Aucun train ni mouvement au lancement ; le train est à 4 appuis et 1 défilement, 158 mots | 0 animation, 0 canevas sur le premier écran ; « Chercher des circuits » à y = 1455 sur 844 | Lou, Zoé, Léo, Inès, Camille | **corrigé** (accueil) |
| H2 | Le bouton retour du navigateur fait sortir de l'application, à toutes les étapes | `history.length` reste à 2 ; `goBack()` mène à `about:blank` | Élodie, Victor | **corrigé** |
| H3 | Le guide de montage repart à la pièce 1 après « Quitter », un rechargement ou un retour | pièce 10 sur 23 → « Pièce 1 sur 23 » | Élodie, Victor, Lou | **corrigé** |
| H4 | Sur la fiche, « Monter ce circuit » est à 1,8 écran ; dans la locomotive, vitesses et klaxon sont coupés par le bas de l'écran (hors écran à 664 px de haut) | y = 1489 à 1706 ; levier à y = 784-848 sur 844 | Inès, Armand, Lou, Léo, Victor | corrigé |
| H5 | La scène 3D bloque le défilement : depuis la locomotive, le guide de montage est introuvable | 3 glissés dans la scène, `scrollY` reste 0 | Léo | corrigé |
| H6 | Aucune sauvegarde ni transfert de la caisse et des circuits gardés | une seule clé `localStorage`, pas d'export | Victor | à faire (lots 97, 115) |
| H7 | Toute fiche imprimée sort sur deux feuilles, sans nom d'application ni QR | 6 PDF sur 6 font 2 pages | Armand | corrigé |
| H8 | Les Réglages (clé d'un service payant, liens sortants, remise à zéro des mesures) sont dans le menu de l'enfant, sans garde | 4ᵉ wagon, 1 appui, 388 mots | Lou | à faire (lot 114) |
| H9 | Marteler « Ajouter Lillabo » fausse la caisse ; l'annulation ne défait que le dernier appui | 5 appuis : 76 → 266 pièces | Lou | **corrigé** |
| H10 | Six idées tiennent sur 3,6 écrans de téléphone, une carte par écran utile | page de 3066 px | Inès, Zoé | corrigé |
| H11 | La marque n'est écrite sur aucun écran ; l'icône n'existe qu'en SVG, `favicon.ico` répond 404 | manifeste : une icône `any maskable` | Armand | nom : **corrigé** ; icônes : à faire (lot 96) |

### Moyens

- **Guide de montage** : « Pièce posée » saute de 29 px entre une droite et
  une courbe, et n'est qu'à 13,5 px de « Je ne la trouve pas » : un doigt
  laissé en place déclare 3 pièces manquantes sur 8 (Léo). Pas de barre de
  progression sur 66 pièces (Inès). « Je ne la trouve pas » n'offre ni aide
  ni échange (Élodie, lot 102).
- **Bilan avec pièce manquante** : cadre rouge de 51 mots au moment de la
  fête, qui renvoie corriger la caisse sans bouton pour le faire (Lou, Victor).
  *Pour qui a reçu le circuit par lien et n'a pas de caisse, la phrase est
  retirée : corrigé.*
- **Tutoiement et vouvoiement** se télescopent dans le même cadre (quatre
  regards). À trancher : « tu » sur fiche, montage, atelier, Mes circuits.
- **Idées** : ni filtre (avec pont, facile, tient dans ma pièce), ni retour
  au lot d'avant ; un circuit non gardé est perdu au lot suivant (Victor,
  Thomas). Les lots de 34 rails finissent par se répéter sans le dire.
- **Garder** : le retour est le libellé négatif « Ne plus garder », sans
  annonce (Inès, Victor).
- **Le rouge porte cinq sens** : action principale, alerte, « tout en haut »,
  wagon actif, « Arrêt » enfoncé ; trois codes pour « choisi » (Zoé, Inès).
- **Système visuel** : 12 corps de police dont plusieurs à moins d'un pixel
  l'un de l'autre, 9 rayons, 13 hauteurs de bouton, 16 familles de bouton,
  aucune échelle nommée (Inès, Armand).
- **Réglages** : 64 % des mots pour la clé Anthropic ; l'avertissement le
  plus lourd (« écrite en clair ») est dans la plus petite taille (Armand).
- **Ordinateur** : fiche, Réglages et Ma pièce sont un téléphone étiré ; les
  noms de pièces se coupent en plein mot à 1280 (« Clochett / e Brio »).
- **Accessibilité** : le focus retombe sur `body` à chaque changement
  d'écran sauf trois ; 36 tabulations avant le menu, pas de lien d'évitement ;
  le menu fixe prend 23 % d'un écran zoomé à 200 % et 43 % à 400 % (Victor).
- **Relief** : un glissé vertical ou trois écartements de doigts font perdre
  le circuit de vue, sans « recentrer » ; le klaxon n'a aucun retour visible ;
  le mode casque piège un petit (Lou, Léo).
- **Héros** : la locomotive fait 16 × 12 px en relief sur téléphone, trois
  dessins de train qui ne se ressemblent pas, aucun visage (Zoé).
  *Un premier visage est posé sur l'enseigne de la feuille imprimée.*
- **Chiffres qui ne se recoupent pas** : « Lillabo 45 pièces » ajoute 36
  pièces sans dire pourquoi ; « 22 cm » dans Mes rails, 21,6 dans Réglages.
- **Ma pièce** : la saisie « 1,20 » (en mètres) est refusée sans dire
  pourquoi ; un circuit est proposé avec zéro centimètre de jeu contre les
  murs (Camille). La barre collée recouvre le plan : traité par la PR 333.
- **Débordement à 320 px** : + 4 px sur Idées et Mes circuits (`minmax(17rem)`).

### Bas

Relevés dans les rapports, à ouvrir en issues `bas` : liens au bleu du
navigateur, trait d'union insécable absent de la fonte, états inactifs à
1,7:1, aucun `:hover`, titre d'onglet faux dans Ma pièce et le comptage,
QR sans nom accessible, palette de locomotives à 7 px d'écart, légende
illisible en noir et blanc, `background_color` beige du manifeste.

## 4. Le cap : faut-il un virage ?

**Oui, un virage d'ordre, pas de nature.** Quatre décisions.

### 4.1 Le train d'abord (livré par la PR 372 d'une autre session : l'application s'ouvre sur « Idées », un train roule sur le premier circuit)

L'application est un jouet avant d'être un outil. Restent à faire, dans cet
ordre :

1. La fiche d'un circuit s'ouvre en relief, train en marche (Lou H2).
2. À la relance, on retombe sur son dernier circuit, pas sur l'inventaire.
3. La boucle fermée dans l'atelier fait partir un train, pas un champ de nom.
4. Une mascotte : la locomotive à piles avec deux yeux, le même dessin en
   tête du menu, dans les états vides, la fête et l'icône (Zoé).

### 4.2 Tenir un vrai montage sur le tapis

C'est là que l'application est seule à savoir faire quelque chose. Le retour
arrière et la reprise sont faits. Ensuite : « Je ne l'ai pas » avec l'échange
exact (lot 102), l'écran qui reste allumé (lot 101), boutons du guide en
pleine largeur à position fixe, barre de progression, bilan en une phrase.

### 4.3 Lever le plafond du moteur

Pour Thomas, le plafond est net : **sans aiguillage, tout circuit est une
seule boucle repliée**. Sur 126 propositions avec 102 rails : 0 grand circuit
avec pont, 5 seulement entre 50 et 75 % de la caisse, 38 de 14 à 18 rails,
25 noms dont « Le galet » 15 fois. Trois chantiers, du moins cher au plus cher :

1. Des critères de recherche : « avec un pont », « au moins tant de rails »,
   « tient dans … » (lots 29, 188), qui rendent visible ce que le moteur sait
   déjà faire.
2. Un grand circuit avec pont, et un milieu de gamme (50 à 75 % de la caisse).
3. Les aiguillages et les circuits à plusieurs boucles (lot 68) : le vrai
   saut, à concevoir à part.

### 4.4 Ranger ce qui n'est pas pour l'enfant

- Le comptage par photo, payant et à clé, n'est plus le premier bouton de
  l'application : il passe après les coffrets et la saisie (fait).
- Réglages, impression et envoi derrière la garde d'adulte qui existe déjà
  pour l'envoi des photos (lot 114).
- Sauvegarde et transfert de toute la caisse (lots 97, 115, 164) : sans
  cela, un changement de téléphone efface tout.

### 4.5 Ce que je déconseille

- **Tout refaire** : aucun regard ne le demande, et le socle mesuré est bon.
- **Ajouter des jeux** (sections 9, 13, 19 de la feuille de route) avant que
  le chemin « ouvrir → voir le train → monter » soit sans accroc.
- **Lancer les 189 lots dans l'ordre** : la feuille de route est large ; les
  constats ci-dessus désignent une douzaine de lots qui passent devant
  (91, 71 et 101 faits par la PR 359 ; puis 100, 114, 97/115, 102, 96, 29/188, 68, 79).

## 5. Ce que la branche de cet audit livre

Voir `CHANGELOG.md`, section « Non publié ». Chaque correction a son test,
vu rouge sur la version d'avant.

### Trois sessions sur les mêmes écrans

Pendant cet audit, deux autres sessions ont livré de leur côté une partie de
ce que cette branche portait :

- le bouton retour, la reprise du montage et l'écran qui reste allumé (lots
  91, 71 et 101, PR 359) : la mécanique de cette branche a été retirée, et le
  reste rebâti par-dessus l'autre ;
- le premier écran (PR 372) : l'application s'ouvre sur « Idées », avec un
  train qui roule sur le premier circuit. L'écran d'accueil de cette branche
  (le nom, une phrase, un train de démonstration en 3D) faisait double
  emploi : il a été retiré.

Cette branche ne livre donc plus que la fiche, la mise en page du guide, les
idées par deux, la feuille imprimée et le rangement de « Mes rails ». Reste à
faire après la PR 372 : le nom de l'application et sa phrase n'apparaissent
toujours nulle part à l'ouverture.

### Relecture adverse de cette branche

Avant de pousser, le diff a été relu par `relecteur-adverse` : rien de haut.
Les constats moyens qui touchent ce que la branche garde ont été corrigés, avec
un test vu rouge sans le correctif :

- La feuille imprimée repassait à deux pages avec une pièce de la maison dessinée.
- Sur téléphone court (390 × 664, 360 × 640), « Je ne la trouve pas » sortait de
  l'écran ; sur ordinateur, « Pièce posée » s'étirait sur 1080 px.

Restent, classés bas :

- À 320 × 568, le guide de montage demande encore de défiler pour atteindre
  « Je ne la trouve pas » (issue 339).
- Au premier coffret ajouté, le bandeau « Annuler ce changement » s'insère
  au-dessus des coffrets : le navigateur compense le plus souvent, pas toujours
  (29 px mesurés sur ordinateur). Ce comportement existait avant cette branche
  (issue 341).

## 6. Ce qui n'a pas pu être vérifié

Vrai téléphone et vraie tablette (doigts, encoche, clavier qui recouvre),
Safari et Firefox, application installée et hors réseau, son, lecteur
d'écran, impression sur papier, vue dans la pièce (WebXR, AR Quick Look),
mode casque dans un casque, comptage par photo au-delà de l'écran sans clé.
Les personas sont inventées : elles ne remplacent pas une séance avec de
vrais enfants.
