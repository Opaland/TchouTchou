# Audit « mode adulte » : aiguillages, feux et aimants

Demande du propriétaire du 27/12 : un mode pour les adultes, avec l'aiguillage en Y,
les aiguillages Brio, les aiguillages à feux et les accessoires magnétiques.

## Aujourd'hui

- Aucun mode adulte, aucun réglage de difficulté.
- Les dix niveaux sont fixes. Leurs aiguillages ne sont pas des pièces réelles.
- Le jeu libre reprend un circuit de l'application : une boucle, sans embranchement.
- Catalogue (`src/domaine/pieces.ts`) : les aiguillages gauche et droit comptent comme
  des droites de 144 mm (à confirmer) ; les Y sont rangés en pièces spéciales, sans
  géométrie exploitée ; feux, aimants, grue et capteurs sont absents.
- Moteur du jeu : un nœud porte déjà plusieurs voies et l'on passe de l'une à l'autre.

Pièces signalées à la maison (relevé de la session de coordination) : aiguillages gauche
et droit, Y Ikea, une clochette Brio, des trains à piles. Les 144 mm des aiguillages et des
Y sont lus sur photo (#530), pas mesurés.

Déjà au carnet : issues #12 (aiguillages, réseau, plusieurs trains), #80 et #100 (flèches
en roulant), #102 (que faire des Y), #455 (Y non comptés dans les coffrets) ; lots 66, 68,
155 et 170. La branche `claude/deux-trains` porte un moteur à deux trains non branché.

## Les pièces réelles (recherche du 27/12, à vérifier sur les boîtes)

Les pages officielles Brio ont refusé la lecture directe : ces faits viennent d'extraits
de recherche et de revendeurs.

| Pièce | Ce qu'elle fait | Source |
|---|---|---|
| Aiguillage courbe 33346 | 144 mm, sans commande, tout droit ou courbe (rayon 182 mm) | [guide](https://woodenrailway.info/track/brio-track-guide) |
| Aiguillage mécanique 33344 | 144 mm, levier à pousser | [article](https://woodenrailway.info/blog/track/why-use-mechanical-switches) |
| Signal Station 33674 | un bouton choisit la voie ; les feux ne sont pas confirmés | [officiel](https://www.brio.us/en-US/products/railway-toys/buildings-tunnels-bridges/signal-station-63367400) |
| Feu tricolore 33743 | rouge, jaune, vert au bouton ; n'arrête pas le train | [officiel](https://www.brio.us/en-US/products/railway-toys/accessories/light-signal-63374300) |
| Cloche 33754 | sonne au passage d'une locomotive aimantée | [fiche](https://timelesstoys.com/products/magnetic-bell-signal-33754) |
| Passage à niveau mécanique 33388 | barrières sans aimant | résumé de recherche |
| Aiguillage télécommandé 33220 | infrarouge, ancien (occasion) | résumé de recherche |
| Passage à niveau 33750 | l'aimant du train abaisse les barrières | [revendeur](https://junioredition.com/products/magnetic-action-crossing-by-brio) |
| Grue 33835 | crochet aimanté | [officiel](https://www.brio.us/products/all-products/railway/accessories/light-up-construction-crane) |
| Smart Tech | des tunnels commandent la locomotive à piles (stop, demi-tour) | [officiel](https://www.brio.co.uk/en-GB/products/railway-toys/train-sets/action-tunnel-travel-set-63397200) |

**Inconnu :** les cotes du Y Ikea et de la branche courbe Brio, le comportement en talon,
et les modèles exacts présents à la maison.

## Ce que le moteur devrait apprendre

- Une géométrie de branche pour le Y et les aiguillages Brio. Sans elle, une pièce
  spéciale posée en voie donne un segment plat, sans erreur.
- Des signaux (position, sens, état) devant lesquels un train automatique s'arrête.
  Qu'un feu arrête un train est une règle de jeu : le jouet ne le fait pas.
- Des déclencheurs au passage (cloche, barrière, arrêt, demi-tour), le dételage, la grue.
- Un générateur de réseaux à plusieurs boucles depuis « Mes rails » (lot 68) :
  le solveur actuel ne fait que des boucles simples.

## Trois découpages

- **A. Aiguilleur** : mode adulte et trois trains à croiser ; aiguillage Brio aux vraies
  formes ; poste à feux ; trois voies ; Y une fois mesuré.
- **B. Signaux et aimants** : feux à respecter ; cloche et barrières ; triage de wagons ;
  grue ; horaires.
- **C. Les rails de la maison** : déclarer les accessoires dans « Mes rails » ; les poser
  en jeu libre ; ajouter une voie d'évitement ; réseaux à plusieurs boucles.

**Recommandation :** les deux premiers lots de A, puis C.

## Avant de coder

1. Mesurer à la règle un Y et un aiguillage Brio, et relever les références (sans photo
   dans le dépôt, qui est public).
2. Choisir ce que veut dire « adulte » : casse-tête de manœuvres, gestion du trafic,
   ou exploitation réaliste.
