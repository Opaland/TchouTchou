# TchouTchou

Des idées de circuits pour les rails de train en bois Ikea (Lillabo).

On dit ce qu'il y a dans la caisse, l'application propose des circuits qui se
ferment vraiment avec ces pièces, et on les regarde de dessus, en relief ou
depuis la locomotive. Elle s'utilise sur téléphone (iPhone, Android) et sur
ordinateur, s'installe sur l'écran d'accueil et fonctionne sans réseau.

## Ce qui est fait (lot 1)

- **Mes rails** : coffrets Lillabo en un geste, puis quantités pièce par pièce.
- **Idées** : au moins trois circuits différents (petit tour, grand voyage,
  huit, pont, serpent, compact), limités si besoin à la place libre au sol.
- **Plan** vu de dessus, avec un code couleur des hauteurs et sa légende.
- **En relief** : vue 3D que l'on fait tourner, avec le train qui roule.
- **Dans la locomotive** : la caméra embarquée parcourt le circuit.
- **Favoris**, liste des pièces à sortir, pièces qui restent, pièces manquantes.
- **Réglages** : trois mesures à la règle pour caler l'application sur vos rails.

Les compositions de coffrets et les dimensions de départ sont des estimations :
Ikea ne les publie pas. On les corrige dans l'application.

## À venir

2. Atelier de construction manuelle, décors, plan de la pièce, guide de
   montage pas à pas, partage et impression.
3. Circuit posé dans la pièce à travers la caméra, mode casque carton.
4. Vérification du circuit monté : liste à cocher, puis photo.

La conception complète est dans `docs/superpowers/specs/`.

## Développer

```bash
npm install
npm run dev      # serveur de développement
npm run porte    # lint, types, tests unitaires, construction
npm run e2e      # parcours complets sur téléphone et ordinateur
```

- `src/domaine/` : géométrie, validation et solveur, sans interface, testés.
- `src/trois/` : scène three.js.
- `src/vues/` : écrans React.
- `src/etat/` : données gardées sur l'appareil.

## Vie privée

La caisse, les mesures et les favoris restent sur l'appareil. Aucune donnée
n'est envoyée, aucun traceur.
