# Le plan de la pièce, avec les meubles

## Besoin

« Cartographier une pièce entière » pour imaginer les circuits dans sa vraie
pièce. Un site web ne scanne pas une pièce : on la dessine. Avant ce lot, on ne
pouvait indiquer qu'une place libre (largeur × longueur), et rien ne disait
qu'un circuit de 136 × 100 cm ne tient dans 120 × 150 que tourné.

## Modèle (`src/domaine/piece.ts`)

- `Piece = { largeur, profondeur, meubles }`, en millimètres. Origine en haut à
  gauche du plan, y vers le bas, comme à l'écran.
- `Meuble = { id, genre, x, y, largeur, profondeur }` : un rectangle, coin en
  haut à gauche. Genres : canapé, table, lit, meuble, autre.
- Bornes : pièce de 30 cm à 20 m, meuble d'au moins 10 cm, 12 meubles au plus.
  `assainirPiece` valide et borne tout ce qui est relu sur l'appareil.
- L'ancienne donnée `espace` est reprise comme une pièce sans meuble
  (`assainir`). Elle n'est plus écrite.

## Placement (`placer`)

`placer(circuit, cat, piece, largeurVoie)` rend `{ x, y, rotation }` ou `null`.

- Orientations essayées dans l'ordre : 0°, 90°, 180°, 270°, puis 45°, 135°,
  225°, 315°. Un circuit fait de deux moitiés identiques saute les demi-tours.
- Pour chaque orientation : test rapide de la boîte englobante contre les murs,
  puis la position centrée, puis une grille de positions (pas de 5 cm, 41 par
  axe au plus), de la plus proche du centre à la plus éloignée.
- Dans une grande pièce, le pas de la grille dépasse 5 cm (jeu ÷ 40) et
  sauterait par-dessus un passage étroit. On ajoute donc, sur chaque axe, les
  positions où le circuit vient juste contre un meuble. Une position de la
  grille est préférée à une position collée.
- La collision porte sur la voie elle-même : points de l'axe tous les 3 cm
  (les mêmes que `emprise`) et demi-largeur de voie, plus la flèche entre deux
  points. Un circuit peut donc contourner un meuble, ou l'entourer.
- Pour la grille, on raye d'un coup, pour chaque point et chaque meuble, les
  positions qui les feraient se toucher (coins comptés carrés : on écarte un
  peu trop, jamais trop peu). Chaque rectangle rayé ne coûte que quatre cases
  (tableau de différences, sommé une fois) et les bornes se suivent d'un point
  au suivant : 12 meubles coûtent environ 5 fois une recherche sans pièce,
  contre 13 fois avant.
- Limite connue : contre un mur, seuls les points pris tous les 3 cm sont
  testés, sans la marge de flèche gardée pour les meubles. En biais, la voie
  peut mordre le mur d'un demi-millimètre au plus (0,56 mm mesuré à l'audit).
  C'est voulu : à 0° et sans meuble, « tenir » garde le sens d'`emprise`.
- Déterministe : même entrée, même pose.

## Solveur et validation

- `OptionsSolveur.piece` et `OptionsValidation.piece`. Sans pièce, rien ne
  change ; l'ancienne option `espace` garde son sens.
- `proposer` ne tente le placement que sur un circuit déjà valide.
- `diagnostiquer` dit pourquoi rien ne tient : `caisse`, `taille` ou `meubles`.

## Meubles : ce qui ne se rabote pas

- `tournerMeuble` tourne autour du centre et rend `null` si le meuble tourné ne
  tient pas entre les murs : il n'est jamais rétréci pour tenir.
- À l'écran, la taille de la pièce se corrige touche par touche. Une mesure à
  moitié tapée peut être plus petite qu'un meuble : l'écran garde les meubles
  tels qu'on les a posés et les replace à chaque frappe, au lieu de raboter ce
  qui l'a déjà été.
- Un champ ne retient une valeur que si elle est dans ses bornes. Sinon la
  mesure revient à ce qu'elle était en entrant dans le champ, et l'écran le
  dit : le « 4 » de « 41 » n'est pas pris pour la mesure voulue.
- `lireCm` n'accepte que des chiffres, avec une virgule ou un point.
- Effacer la pièce et retirer un meuble se rattrapent (`pieceAvant` dans le
  magasin, « Remettre le meuble » à l'écran).

## Écrans

- **Idées** : bloc « Ma pièce » (vignette, résumé, « Modifier ma pièce ») à la
  place de « Place libre au sol ». Chaque carte montre le circuit posé dans la
  pièce et, s'il a fallu, « Tourné d'un quart de tour pour tenir. ».
- **Ma pièce** : deux mesures, plan SVG à l'échelle (grille de 50 cm), meubles
  ajoutés d'un geste, déplacés en glissant (pointer events), aux flèches (5 cm,
  1 cm avec Maj) ou par leurs champs en cm. Cible d'au moins 44 px.
- **Fiche d'un circuit** : « Dans votre pièce », avec le plan et la phrase.

## Hors périmètre

La pièce dans la vue en relief et dans la vue par la caméra ; meubles non
rectangulaires ou tournés en biais ; portes et fenêtres.
