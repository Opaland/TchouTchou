# Le jeu « Chef de gare »

Décisions prises en autonomie, à la demande du propriétaire.

## L'idée

Le réseau de rails en bois est le plateau. L'enfant est à la fois conducteur et
aiguilleur : il fait rouler ses trains, bascule les aiguillages, s'arrête aux
gares, fait monter les voyageurs et les dépose à **leur** gare (chaque gare a
une couleur et une forme : jamais la couleur seule).

## Les gestes

- **Conduire** : Arrêt, Doucement, Vite, et « Changer de sens » à l'arrêt. Un
  arrêt demandé un peu avant un quai vient s'y ranger tout seul.
- **Aiguiller** : toucher le gros repère rond posé sur l'aiguillage. Il est
  bloqué tant qu'un train est dessus. Arriver par la branche fermée le pousse,
  comme avec les jouets : on ne déraille jamais.
- **Choisir son train** quand on en a plusieurs.
- **Regarder** : d'en haut (on tourne autour), en suivant le train, depuis la
  cabine.

## Les règles

- Deux trains qui se touchent : « Boum ! », ils s'arrêtent net, on repart en
  changeant de sens. On ne perd jamais, on perd seulement une étoile.
- Un wagon seul s'attelle quand on le touche.
- Étoiles : mission accomplie ; sans « Boum ! » ; dans le temps.
- Le niveau suivant s'ouvre quand le précédent est réussi.

## Les niveaux

1. Premier départ 2. Trois gares 3. La colline 4. L'aiguillage
5. Le wagon oublié 6. Les deux boucles 7. Le train pressé 8. Le croisement
9. Deux trains à toi 10. Chef de gare.

**Jeu libre** : n'importe quel circuit fermé de l'application, avec deux gares.

## La technique

- `src/jeu/domaine/` : pur, testé ; réseau, mouvement, partie, niveaux.
- `src/jeu/rendu/` : Babylon.js.
- `src/jeu/vues/` : écrans React, chargés à la demande.
- La progression est gardée à part (`tchoutchou-jeu-v1`).
- Chaque niveau a un test qui le **réussit** en simulation : un niveau
  impossible ne peut pas partir en ligne.

## Pas dans cette version

Mode casque et réalité augmentée dans le jeu, plaque tournante, passage à
niveau animé, éditeur de niveaux, jeu à deux.
