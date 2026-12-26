# TchouTchou

Des idées de circuits pour les rails de train en bois Ikea (Lillabo).

On dit ce qu'il y a dans la caisse, l'application propose des circuits qui se
ferment vraiment avec ces pièces, et on les regarde de dessus, en relief ou
depuis la locomotive. Elle s'utilise sur téléphone (iPhone, Android) et sur
ordinateur, s'installe sur l'écran d'accueil et fonctionne sans réseau.

## Ce qui est fait

- **Mes rails** : coffrets Lillabo en un geste, puis quantités pièce par pièce.
- **Idées** : au moins trois circuits différents (petit tour, grand voyage,
  huit, pont, serpent, compact), limités si besoin à la place libre au sol.
- **Plan** vu de dessus, avec un code couleur des hauteurs et sa légende.
- **En relief** : vue 3D que l'on fait tourner, avec le train qui roule dans
  un petit pays (gare, ferme, moulin, étang, montagnes), de jour ou de nuit.
- **Dans la locomotive** : la caméra embarquée parcourt le circuit, avec un
  **mode casque** (deux images côte à côte pour un casque en carton).
- **Conduire le train** dans ces deux vues : arrêt, doucement, vite ;
  avertisseur ; quatre locomotives au choix (à piles, vapeur, diesel, rapide) ;
  bruits fabriqués par l'appareil dès l'ouverture, que le bouton « Son »
  coupe ; plein écran.
- **Voir dans ma pièce** : le circuit posé au sol à taille réelle à travers la
  caméra. Android (Chrome) : train animé. iPhone : modèle fixe.
- **Monter ce circuit** : guide pièce par pièce, qui relève les pièces
  introuvables et les récapitule à la fin.
- **Envoyer ce circuit** sur un autre appareil par lien ou QR code.
- **Mes circuits** (les circuits gardés), impression du plan, liste des pièces
  à sortir, pièces qui restent, pièces manquantes.
- **Réglages** : trois mesures à la règle pour caler l'application sur vos rails.

Les compositions de coffrets et les dimensions de départ sont des estimations :
Ikea ne les publie pas. On les corrige dans l'application.

La vue dans la pièce est vérifiée par des tests automatiques (production du
modèle 3D, affichage du bouton), mais pas encore essayée sur un vrai téléphone.
Le train que l'on conduit, son décor, la nuit, la fumée, le capot vu de la
cabine et le plein écran sont vérifiés par des captures d'écran automatiques ;
les roues qui tournent et la caisse qui penche le sont sur les mesures de la
scène, pas sur l'image. Rien de cela n'a encore été essayé sur un vrai
téléphone, et la fluidité n'y a pas été mesurée. Les bruits du train sont
mesurés (le train s'entend dès l'ouverture, les quatre locomotives à des
niveaux voisins, le moteur monte avec la vitesse) mais n'ont été écoutés par
personne : on ne sait pas encore s'ils sont agréables.

Le détail de chaque version est dans `CHANGELOG.md`, la suite prévue dans
`docs/LOTS.md` (187 lots).

## À venir

- Comptage de la caisse par photo.

- Atelier de construction manuelle et placement des décors.
- Plan de la pièce avec les meubles.
- Vérification du circuit monté à partir d'une photo.

La conception complète est dans `docs/superpowers/specs/`.

## Développer

```bash
npm install
npm run dev      # serveur de développement
npm run porte    # lint, types, tests unitaires, construction
npm run e2e      # parcours complets sur téléphone et ordinateur
```

Les règles de travail sont dans `AGENTS.md`, les personas dans
`docs/PERSONAS.md`.

- `src/domaine/` : géométrie, validation et solveur, sans interface, testés.
- `src/trois/` : scène three.js.
- `src/vues/` : écrans React.
- `src/etat/` : données gardées sur l'appareil.

## Vie privée

La caisse, les mesures et les circuits gardés restent sur l'appareil. Aucune donnée
n'est envoyée, aucun traceur.
