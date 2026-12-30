# Croiser deux trains avec les Y

Demande du propriétaire (29/12/2026), avec cinq photos (non versées : dépôt public).

## Ce que montrent les photos et les mots du propriétaire

- Deux Y emboîtés par leur bout **étroit** ; de chaque côté, deux voies côte à côte.
- « Dans le Y, le train ne va pas droit » : il passe de droite à gauche, ou de
  gauche à droite. Les deux trains changent donc forcément de voie.
- Un Y seul réunit aussi deux voies en une, qui passe sous un pont.

## Ce que l'application savait faire

Les deux Y ne se posaient que bouts **larges** l'un contre l'autre, et comptaient
comme une droite. Un `Circuit` est une suite de pièces parcourues une fois
chacune : il ne sait pas dire qu'un train repasse sur le même Y. Le moteur
`deux-trains.ts`, sans écran, refuse toute voie qui se croise à plat.

## Déduit, à vérifier avec de vrais rails

- L'écart entre les deux voies d'un Y (41 mm) et sa longueur (144 mm) viennent de photos.
- Un Y finit par deux creux ou par deux boutons. Une boucle de rails ordinaires a
  un bouton et un creux : il lui faut une mini-droite, et une seule. Le coffret de
  50 rails a les deux sortes.

## Approches pesées

1. **Un montage à part, avec son écran** (retenue) : la géométrie, la réserve des
   Y et le dessin sont neufs, rien d'existant ne change.
2. Faire du `Circuit` un réseau : la bonne cible pour la fiche, le guide et le
   relief, mais elle touche la validation, le partage, les signatures et la 3D.
3. Une paire de Y de plus dans `equivalences.ts` : impossible, le train n'y va pas droit.

## Le montage

Chaque boucle : voie du haut, cinq grandes courbes, droites en biais, une grande
courbe dans l'autre sens, voie du bas (14 cm au moins, pour qu'un train attende).
On cherche les droites qui referment à 8 mm près, en manquant le moins de pièces.

Les trains roulent dans le même sens sur la seule voie que cela forme, et
arrivent en face l'un de l'autre aux Y. Le premier à moins de 25 cm passe, l'autre s'arrête.

## Parmi les idées (lot 255)

Le croisement est un `Circuit` comme les autres, donc il se garde, se partage, s'imprime
et se monte sans format nouveau. Son chemin repasse sur les deux Y :

- Un Y pris en biais porte un `sens` (vers la gauche ou la droite). Sans `sens`, c'est le
  Y tout droit d'avant : les anciens circuits et liens ne changent pas. Lettres `X x W w`.
- Le second passage (`dejaPoses`) n'est ni compté, ni dessiné, ni demandé par le guide.
- `yBienPoses` refuse deux Y qui ne se retrouvent pas l'un sur l'autre.
- Jamais montré, il prend la dernière carte du lot d'idées ; déjà montré, il ne revient que
  s'il reste de la place ; écarté, il ne revient pas.
- L'atelier et les deux trains de la vue en relief ne le prennent pas : ils ne savent pas
  repasser sur un Y, ni faire attendre un train.

## Pas dans ces lots

Le Y qui réunit deux voies sous un pont (lot 256).
