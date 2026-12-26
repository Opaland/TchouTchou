# Journal des changements

Ce qui change dans TchouTchou, du plus récent au plus ancien, en phrases qu'un
parent comprend.

Chaque version a deux parties :

- **L'application** : ce qu'on voit et ce qu'on touche (écrans, 3D, sons,
  textes, impression, partage). Code : `src/vues`, `src/trois`, `src/etat`, `src/ia`.
- **Le moteur** : ce qui calcule (pièces et mesures, géométrie, recherche et
  validation des circuits, données gardées). Code : `src/domaine`.

Et dans chaque partie, quatre rubriques, dans cet ordre, les vides omises :

- **Nouveautés** : une fonction de plus pour la famille.
- **Préparations** : ce qui ne change presque rien à l'écran aujourd'hui mais
  rend possible une nouveauté à venir (une donnée de plus, une règle de plus).
- **Corrections** : un défaut réparé.
- **Préparations techniques** : outillage, tests, mise en ligne, feuille de
  route. Invisible à l'usage.

## Non publié

### L'application

#### Nouveautés

- **« On l’a monté ! »** : un gros bouton sur chaque circuit, et à la fin du
  guide de montage (même s'il manquait une pièce), pour dire qu'on l'a monté
  pour de vrai. Un petit train passe pour fêter ça, et « Annuler » rattrape un
  appui par erreur. Le circuit est gardé au passage.
- Retaper sur ce bouton, vite ou lentement, n'enlève jamais rien : il reste
  enfoncé. À la visite suivante il devient « Monté encore une fois » et compte
  les fois ; « Enlever le drapeau » est un petit lien à part, qui s'annule aussi.
- Au bout du guide, le bouton prend toute la largeur, la fête s'affiche juste
  au-dessus, à l'écran, et « Retour au circuit » se tient à l'écart : un doigt
  qui tape un peu à côté ne quitte plus le guide.
- **« Mes circuits »** sépare ce qui reste « À monter (4) » de ce qui est « Déjà
  montés (5) », compte les circuits montés (« 5 circuits montés sur 9 ») et dit
  quand : « Monté hier », « Monté 3 fois, le 26 décembre ». Chaque carte donne
  la taille au sol, pour distinguer deux circuits du même nom.
- « Ne plus garder » se rattrape : la carte reste à sa place avec un bouton
  « Garder », qui rend le circuit avec ses dates et son nombre de fois, tant
  qu'on ne change pas d'onglet.
- **« D'autres idées » propose vraiment d'autres circuits** : ce qui a déjà été
  montré ne revient pas, ni son presque jumeau à une droite près. Quand une
  petite caisse a tout montré, l'écran le dit et reprend par les plus anciens,
  marqués « Déjà vu ».
- Un circuit déjà monté n'est plus proposé tant qu'il reste autre chose à
  montrer, même quand la caisse a changé entre-temps. S'il revient, ou s'il est
  encore à l'écran, il porte un drapeau « Déjà monté » et passe après les
  circuits qui restent à découvrir. Un circuit reçu par lien y est reconnu
  aussi : son cœur est déjà enfoncé, il ne se garde pas deux fois.
- L'application se souvient, d'une visite à l'autre, des circuits déjà
  montrés : rouvrir la page ne rejoue plus la même suite d'idées.
- Chaque carte d'idée dit combien de rails elle emploie (« 330 rails sur
  480 »), et l'en-tête ne laisse plus croire que chaque circuit emploie toute
  la caisse. Avec une place libre indiquée, les mesures se lisent dans le même
  sens que la place saisie.
- Sur les cartes, le plan d'un très grand circuit garde un trait lisible, et
  les circuits sont dessinés d'aplomb plutôt que penchés.
- Les idées arrivent plus vite : environ un tiers de seconde pour 500 rails
  dans le navigateur de test sur ordinateur, le calcul restant prêt d'un appui
  au suivant. Pas encore mesuré sur un vrai téléphone.

#### Corrections

- Dans le guide de montage, un appui dans la toute première demi-seconde après
  l'ouverture de la page était ignoré.
- Un lien dont le nom contenait beaucoup d'émojis ouvrait une page blanche.
- Un circuit reçu par lien qui ne se monte pas (voies qui se chevauchent,
  pente sans fin) est signalé comme tel, avec la raison, et ne propose plus
  « Monter ce circuit ».
- Un second lien ouvert alors que l'application tourne déjà s'affiche bien.
- Un lien de circuit abîmé le dit, au lieu d'ouvrir l'application sans un mot.
- La place libre à moitié effacée limitait encore les circuits alors que
  l'écran disait le contraire.
- Le message « pas assez de courbes » était faux pour certaines caisses.
- Dans le guide de montage, le dessin d'une courbe se lit maintenant comme le
  train avance : une courbe à gauche part à gauche.
- La fiche compte les rails et les piliers séparément, comme le guide.

#### Préparations

- Si un écran plante malgré tout, l'application le dit et propose de repartir.

#### Préparations techniques

- La mise en ligne attend désormais que tous les tests passent.
- Les tests ont été durcis : on a vérifié, en abîmant le code exprès, que
  chacun échoue bien quand il le faut.
- La feuille de route en petits lots (`docs/LOTS.md`) et quatre regards de
  métier de plus pour les audits (direction artistique et expérience, pour
  les enfants et pour les adultes).
- La feuille de route range désormais les idées de la veille : chaque idée
  rejoint un lot existant ou devient un lot nouveau, à partir du lot 101.
- Chaque lot passe désormais trois revues avant d'être mis en ligne (le lot,
  le code, le design) : les défauts sérieux sont corrigés tout de suite, les
  petits sont notés pour plus tard.

### Le moteur

#### Nouveautés

- Des formes qu'un enfant peut nommer : le stade, le carré, le grand rectangle,
  le L, la croix, le H, l'escalier, le zigzag, le mille-pattes, le colimaçon,
  l'escargot et son long pont qui enjambe chaque tour, le haricot, le trèfle,
  la fleur, l'étoile, le diamant, la boucle, le double huit, le triple huit et
  la chenille. Un lot évite de montrer deux fois la même forme tant que la
  caisse le permet, et jamais plus d'un galet, d'un serpent ou d'une colline :
  quand il ne reste que ces circuits tirés au hasard, l'écran dit que le tour
  est fait. Une forme montrée attend plusieurs lots avant de revenir.
- Avec 500 rails, dix appuis sur « D'autres idées » donnent soixante circuits
  tous différents. Un lot ne montre jamais deux fois le même circuit, quitte à
  compter moins de six cartes.
- Un circuit et sa copie avec une simple bosse ne comptent plus pour deux
  idées. Le circuit à bosse s'appelle désormais « La colline » : « Le pont »
  laissait attendre une voie qui passe dessous.
- Les grandes caisses servent enfin : sans limite de place, chaque lot contient
  un circuit qui emploie plus de la moitié des rails, un autre environ le quart,
  et toujours un petit circuit facile. Un circuit ne dépasse pas 400 rails :
  au-delà de 800 rails dans la caisse, le plus grand n'en emploie donc plus la
  moitié.
- Avec une place libre indiquée, les circuits la remplissent au mieux (le plus
  grand est alors bien plus petit que la caisse).

#### Préparations

- La date du dernier montage et le nombre de fois sont rangés avec le circuit
  gardé : une seule liste sur l'appareil, pas de liste à part pour les circuits
  montés. Un même circuit est reconnu à sa forme, d'où qu'il vienne.
- La boîte garde 200 circuits. Pleine, elle le dit au lieu de fêter un circuit
  qu'elle ne pourrait pas garder.
- Les circuits gardés avant cette nouveauté restent là, simplement « À monter ».

#### Corrections

- Avec certaines mesures de rails, « Le huit » posait le pilier du pont en
  plein sur la voie du dessous : ces circuits ne sont plus proposés.
- Les circuits gardés en double, vides ou démesurés dans les données de
  l'appareil sont écartés à la lecture.

### Connu, pas encore fait

- La vitesse des idées n'a été mesurée que sur ordinateur, pas sur un vrai
  téléphone.
- « On l’a monté ! » n'a pas été essayé par un enfant sur un vrai téléphone :
  la taille des boutons et les doubles appuis ont été vérifiés dans le
  navigateur de test.

## 0.1.0 — 26 décembre 2026

Première mise en ligne.

### L'application et le moteur

#### Nouveautés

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

#### Corrections avant la mise en ligne (audit multi-persona)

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
