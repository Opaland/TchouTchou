# Journal des changements

Ce qui change pour les personnes qui utilisent TchouTchou, du plus récent au
plus ancien. Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/).

## Non publié

### Corrigé

- Dans le guide de montage, un appui dans la toute première demi-seconde après
  l'ouverture de la page était ignoré.

### Corrigé

- Avec certaines mesures de rails, « Le huit » posait le pilier du pont en
  plein sur la voie du dessous : ces circuits ne sont plus proposés.
- Un lien dont le nom contenait beaucoup d'émojis ouvrait une page blanche.
  Et si un écran plante malgré tout, l'application le dit et propose de repartir.
- Un circuit reçu par lien qui ne se monte pas (voies qui se chevauchent,
  pente sans fin) est signalé comme tel, avec la raison.
- Un second lien ouvert alors que l'application tourne déjà s'affiche bien.
- La place libre à moitié effacée limitait encore les circuits alors que
  l'écran disait le contraire.
- Le message « pas assez de courbes » était faux pour certaines caisses.
- Dans le guide de montage, le dessin d'une courbe se lit maintenant comme le
  train avance : une courbe à gauche part à gauche.
- Un lien de circuit abîmé le dit, au lieu d'ouvrir l'application sans un mot.
- Un circuit qui ne se monte pas ne propose plus « Monter ce circuit ».
- La fiche compte les rails et les piliers séparément, comme le guide.
- La mise en ligne attend désormais que tous les tests passent.

## 0.1.0 — 26 décembre 2026

Première mise en ligne.

### Ajouté

- **Mes rails** : la caisse se remplit par coffrets Ikea Lillabo, puis pièce
  par pièce. La clochette Brio a sa ligne. Un coffret ajouté par erreur ou une
  caisse vidée se rattrape avec « Annuler ce changement ».
- **Idées** : six circuits différents qui se ferment avec les pièces de la
  caisse (petit tour, grand voyage, huit, pont, serpent, compact), et
  « D'autres idées » pour en recevoir de nouveaux. On peut indiquer la place
  libre au sol.
- **Plan** vu de dessus. Les hauteurs se lisent par la couleur et par un
  dessin : flèches sur les rampes, trait blanc sur le pont, point bleu pour
  chaque pilier.
- **En relief** : le circuit en 3D, que l'on fait tourner, avec le train qui
  roule entre les arbres.
- **Dans la locomotive** : la caméra embarquée, et un **mode casque** en deux
  images pour un casque en carton.
- **Voir dans ma pièce** : le circuit posé au sol à taille réelle à travers la
  caméra du téléphone. Train animé sur Android, modèle fixe sur iPhone.
- **Monter ce circuit** : une pièce à la fois, vue de près, avec le sens de
  marche du train. « Je ne la trouve pas » note la pièce ; le bilan dit ce qui
  manque et l'entoure sur le plan.
- **Mes circuits** : les circuits gardés, conservés sur l'appareil.
- **Envoyer ce circuit** sur un autre appareil par lien ou QR code, et
  **imprimer** le plan avec la liste des pièces.
- **Réglages** : trois mesures à la règle pour caler l'application sur ses
  rails ; une mesure fausse est désignée par son nom.
- L'application s'installe sur l'écran d'accueil et fonctionne sans réseau.

### Corrigé avant la mise en ligne (audit multi-persona)

- Le menu du bas recouvrait les commandes du train et, frôlé pendant un
  montage, en effaçait la progression : il se range quand un circuit est ouvert.
- Les boutons n'avaient que du texte : chacun porte maintenant un dessin.
- Deux appuis rapides sur « Pièce posée » sautaient une pièce.
- Un circuit ouvert depuis le bas de la liste s'affichait par le milieu.
- Le champ « place libre au sol » refusait la saisie chiffre par chiffre.
- Un lien reçu sur un appareil sans caisse annonçait à tort des pièces
  manquantes.
- L'impression depuis la vue en relief sortait un cadre vide.
- Les couleurs de la vue en relief étaient plus sombres que la légende.
- Au clavier, le bouton actif pouvait se trouver caché sous le menu.

### Connu, pas encore fait

- La vue dans la pièce n'a pas été essayée sur un vrai téléphone.
- Le contenu des coffrets et les dimensions de départ sont des estimations.
- La vue en relief ne se tourne pas au clavier.
- Rien n'indique qu'un circuit doit être tourné d'un quart de tour pour tenir
  dans la place indiquée.
- À venir : comptage de la caisse par photo, atelier pour construire à la
  main, aiguillages et décors, plan de la pièce avec les meubles, vérification
  du circuit monté par photo.
