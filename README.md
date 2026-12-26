# TchouTchou

Des idées de circuits pour les rails de train en bois Ikea (Lillabo).

On dit ce qu'il y a dans la caisse, l'application propose des circuits qui se
ferment vraiment avec ces pièces, et on les regarde de dessus, en relief ou
depuis la locomotive. Elle s'utilise sur téléphone (iPhone, Android) et sur
ordinateur, s'installe sur l'écran d'accueil et fonctionne sans réseau.

## Ce qui est fait

- **Mes rails** : coffrets Lillabo en un geste, puis quantités pièce par pièce.
- **Idées** : six circuits par lot, le plus grand d'abord (les trois quarts de
  la caisse quand une forme y arrive), un petit tour facile, un huit ou une
  colline à pont, et des formes qu'un enfant peut nommer (le U, le T, le
  colimaçon, l'escargot…), limités si besoin à la place libre au sol.
  « D'autres idées » ne remontre pas ce qui a déjà été vu, même après un
  rechargement ou un coffret ajouté, ni un circuit déjà monté tant qu'il reste
  autre chose à montrer. Quand une petite caisse a tout montré, l'écran le dit
  et le bouton devient « Revoir les idées ».
- **On l'a monté !** : un bouton sur la fiche et à la fin du guide, avec une
  petite fête (drapeau, train, confettis). Le circuit est gardé, daté et
  compté ; « Mes circuits » sépare « À monter » et « Déjà montés ».
- **Plan** vu de dessus, avec un code couleur des hauteurs et sa légende.
- **En relief** : vue 3D que l'on fait tourner, avec le train qui roule.
- **Dans la locomotive** : la caméra embarquée parcourt le circuit, avec un
  **mode casque** (deux images côte à côte pour un casque en carton).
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

Pas encore essayés non plus sur un vrai téléphone, seulement dans le navigateur
de test (écran de 390 sur 844 et ordinateur) : « On l'a monté ! » et sa fête
sous le doigt d'un enfant, le cadrage de la vue en relief pour un grand
circuit, et la vitesse des idées (mesurée sur ordinateur seulement).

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
