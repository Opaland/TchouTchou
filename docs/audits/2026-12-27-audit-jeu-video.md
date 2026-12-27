# Audit : faire de TchouTchou un jeu vidéo de train en bois

Demande du propriétaire (27/12/2026) : piloter le train et les aiguillages,
aller chercher des voyageurs, plusieurs gares, plusieurs trains, des niveaux à
débloquer, un autre moteur graphique et une refonte du rendu. Tout tourne
autour des rails en bois.

## Ce que l'application sait déjà faire

| Sujet | Aujourd'hui | Réutilisable pour le jeu |
|---|---|---|
| Géométrie des rails | `circuit.ts` : droites, courbes, rampes, cotes Lillabo | oui, tel quel |
| Physique du train | `conduite.ts` : crans, élan, pente, courbes | oui, tel quel |
| Voyageurs | `gare.ts` : un quai, des montées, un compte | l'idée, pas le code (pas de destination) |
| Sons | `son.ts` : vapeur, diesel, avertisseur, carillon | oui, indépendant de three.js |
| Rendu | `trois/` (three.js) : relief, locomotive, casque, réalité augmentée | non : c'est ce qu'on remplace |
| Circuits de l'enfant | idées, atelier, « Mes circuits » | oui, en « jeu libre » |

## Ce qui manque pour un jeu

1. **Pas d'embranchement.** Un circuit est une liste de pièces en boucle ; un
   aiguillage se traverse tout droit. Il faut un réseau : des nœuds, des
   segments, des aiguillages à deux voies, des voies en cul-de-sac.
2. **Un seul train**, qui suit toujours le même tour. Il faut plusieurs trains,
   la marche arrière, le choc et l'attelage des wagons.
3. **Aucun but.** Ni mission, ni étoiles, ni niveaux à débloquer.
4. **Le rendu montre, il ne fait pas jouer.** On ne touche que la gare et trois
   animaux ; rien à toucher sur la voie.

## Le choix du moteur

| Moteur | Pour | Contre |
|---|---|---|
| **Babylon.js** (retenu) | vrai moteur de jeu web : caméras, sélection au doigt, ombres, particules ; TypeScript ; Apache 2.0 ; marche dans l'application installée et hors ligne | plus lourd que three.js seul : chargé seulement à l'ouverture du jeu |
| PlayCanvas | léger, MIT | pensé autour d'un éditeur en ligne |
| Godot (export web) | éditeur complet | tout réécrire hors de React, plusieurs dizaines de Mo à télécharger |
| Phaser | très simple | 2D seulement : plus de vue depuis la locomotive |

## Ce qu'on garde de l'ancien rendu, et pourquoi

Les vues « En relief » et « Dans la locomotive » restent en place dans cette
première version : elles portent le mode casque, « Voir dans ma pièce » et les
clochettes, que le jeu n'a pas encore. Le jeu s'ajoute à côté. Les retirer
quand le jeu aura tout repris est une décision à prendre après un essai.

## Risques

- **Poids et batterie** sur un vieux téléphone : moteur chargé à la demande,
  densité de pixels plafonnée, boucle arrêtée quand l'onglet est caché.
- **Trop difficile pour un enfant de 4 ans** : premiers niveaux à un seul
  bouton utile, aucun échec définitif, un choc coûte seulement une étoile.
- **Pas d'essai sur un vrai appareil** : la fluidité et le toucher restent à
  vérifier sur un téléphone.
- **Plusieurs sessions sur le même dépôt** : le jeu vit dans `src/jeu/` et ne
  touche l'existant que par deux boutons d'entrée.
