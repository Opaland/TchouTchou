# Longueur, durée du tour et notes d'un circuit

Tout est calculé dans `src/domaine/notes.ts`, à partir des mesures de la
famille (Réglages). Rien n'est mesuré sur le vrai circuit : c'est une déduction.

## Longueur de voie

La somme des rails, posés bout à bout, au milieu de la voie. Une courbe compte
pour son arc, une rampe pour sa longueur au sol. Au centimètre.

## Durée du tour

Le temps que met le train de la vue en relief à l'allure « Doucement », une fois
lancé : 150 mm par seconde sur le plat, moins en courbe et en montée, un peu plus
en descente (`src/domaine/conduite.ts`). Le calcul fait rouler ce train-là, avec
les mêmes règles ; il ne divise pas simplement la longueur par la vitesse. Il est
dit aux cinq secondes près.

- Un arrêt en gare n'est pas compté.
- Le petit train du plan, lui, ne ralentit pas en courbe et presse le pas sur un
  très grand circuit : son tour peut être plus court.
- Une vraie locomotive à piles va à sa propre vitesse.

## Les trois notes, de un à trois

| Note | Ce qu'on compte | Un | Deux | Trois |
|---|---|---|---|---|
| Amusant | les surprises : chaque sorte de pièce à part (rampes, petit pont, grand pont, aiguillage, Y, passage à niveau, clochette, plaque), une fois chacune, et une de plus si la voie tourne des deux côtés | aucune | une ou deux | trois ou plus |
| Rapide | la part de la voie en ligne droite, rampes non comprises | moins de 30 % | de 30 à 50 % | la moitié ou plus |
| Tournis | le plus long enchaînement de courbes sans une droite ni une rampe entre elles | moins de 135° | de 135 à moins de 270° | 270° ou plus |

Aucune note n'est un jugement : un rond donne le tournis, et c'est très bien.

## Ranger les idées

« Le plus long » et « Le plus court » suivent la longueur de voie. « Le plus
calme » met d'abord le circuit qui enchaîne le moins de courbes ; à égalité, le
plus court.
