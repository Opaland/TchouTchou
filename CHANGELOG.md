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
  pour de vrai. Pour fêter ça, un drapeau se plante, un train de trois voitures
  arrive et quelques confettis tombent ; si l'appareil est réglé pour limiter
  les animations, tout est là, posé. « Annuler » rattrape un appui par erreur.
  Le circuit est gardé au passage.
- Retaper sur ce bouton, vite ou lentement, n'enlève jamais rien : il reste
  enfoncé. À la visite suivante il devient « Monté encore une fois » et compte
  les fois ; « Enlever le drapeau » est un petit lien à part, qui s'annule aussi.
- Au bout du guide, le bouton prend toute la largeur et « Retour au circuit »
  se tient à l'écart : un doigt qui tape un peu à côté ne quitte plus le guide.
  La fête prend la place du bilan, et la page se cale pour que la fête, le
  bouton et « Retour au circuit » tiennent ensemble sur l'écran d'un téléphone.
  Si la page a dû défiler, ce qui arrive sous le doigt n'obéit pas pendant une
  demi-seconde : un doigt qui tape deux fois ne quitte pas le guide. S'il
  manquait une pièce, la fête le rappelle en une ligne au lieu de laisser un
  cadre rouge sous le bravo.
- **« Mes circuits »** sépare ce qui reste « À monter (4) » de ce qui est « Déjà
  montés (5) », compte les circuits montés (« 5 circuits montés sur 9 ») et dit
  quand : « Monté hier », « Monté 3 fois, le 26 décembre ». Chaque carte donne
  la taille au sol, pour distinguer deux circuits du même nom.
- « Ne plus garder » se rattrape : la carte reste à sa place avec un bouton
  « Garder », qui rend le circuit avec ses dates et son nombre de fois, tant
  qu'on ne change pas d'onglet. Après plusieurs retraits, dans n'importe quel
  ordre, chaque circuit revient à sa place.
- **« D'autres idées » propose vraiment d'autres circuits** : ce qui a déjà été
  montré ne revient pas, ni son presque jumeau à une droite près. Quand une
  petite caisse n'a presque plus rien de neuf, l'écran le dit et les circuits
  qui reviennent sont marqués « Déjà vu », les plus anciens d'abord. Quand elle
  a vraiment tout montré, le bouton devient « Revoir les idées » : il ne promet
  plus ce qu'il ne peut pas donner.
- Chaque lot s'ouvre par son plus grand circuit, celui qui donne envie de
  sortir toute la caisse.
- Un circuit déjà monté n'est plus proposé tant qu'il reste autre chose à
  montrer, même quand la caisse a changé entre-temps. S'il revient, ou s'il est
  encore à l'écran, il porte un drapeau « Déjà monté » et passe après les
  circuits qui restent à découvrir. Un circuit reçu par lien y est reconnu
  aussi : son cœur est déjà enfoncé, il ne se garde pas deux fois.
- L'application se souvient, d'une visite à l'autre, des circuits déjà
  montrés : rouvrir la page ne rejoue plus la même suite d'idées. Ajouter un
  coffret, corriger un nombre, annuler, ou taper un chiffre dans la place libre
  puis l'effacer ne fait pas oublier ce qui a été montré ; seules d'autres
  mesures de rails ou une autre place libre font repartir de zéro. Elle retient les 1 200 derniers circuits montrés.
- Boîte pleine (200 circuits gardés) : « Garder » sur une idée le dit sur la
  carte touchée, au lieu de ne rien faire.
- Chaque carte d'idée dit combien de rails elle emploie (« 330 rails sur
  480 »), et l'en-tête ne laisse plus croire que chaque circuit emploie toute
  la caisse. Avec une place libre indiquée, les mesures se lisent dans le même
  sens que la place saisie.
- Sur les cartes, le plan d'un très grand circuit garde un trait lisible, dans
  les idées comme dans « Mes circuits », et les circuits sont dessinés d'aplomb
  plutôt que penchés.
- En relief, un grand circuit remplit l'image dès l'ouverture au lieu de
  flotter, tout petit, au milieu.
- Les idées arrivent plus vite : environ un dixième de seconde par appui pour
  500 rails dans le navigateur de test, sur un ordinateur au calme (jusqu'à une
  seconde quand la machine est très occupée), le calcul restant prêt d'un appui
  au suivant. Pas encore mesuré sur un vrai téléphone.

#### Préparations

- Si un écran plante malgré tout, l'application le dit et propose de repartir.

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
- Dans le menu du bas, le nom d'un onglet sur deux lignes (« Mes circuits »)
  ne passe plus sous les roues du wagon.
- Un « ! », un « cm » ou un guillemet ne se retrouvent plus seuls en début ou
  en fin de ligne.
- À la fin du guide, l'application dit « tu » à l'enfant qui vient de monter
  (« Fais rouler le train », comme « Bravo, tu l'as monté ! ») et garde le
  « vous » pour le parent qui range la caisse et la boîte.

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
- Chaque règle du choix des idées a son test, vu échouer quand on retire la
  règle. Les tests lents ont une minute au lieu de cinq secondes, pour ne plus
  échouer sur une machine chargée.

### Le moteur

#### Nouveautés

- Des formes qu'un enfant peut nommer : le stade, le carré, le grand rectangle,
  le L, le U, le T, la croix, le H, l'escalier, le zigzag, le mille-pattes, le colimaçon,
  l'escargot et son long pont qui enjambe chaque tour, le haricot, le trèfle,
  la fleur, l'étoile, le diamant, la boucle, le double huit, le triple huit et
  la chenille. Un lot évite de montrer deux fois la même forme tant que la
  caisse le permet, et jamais plus d'un galet, d'un serpent ou d'une colline,
  sauf quand la caisse n'a vraiment rien d'autre pour remplir le lot. Une forme
  montrée attend plusieurs lots avant de revenir.
- Le coffret de base (20 pièces) a lui aussi son circuit à pont dès le premier
  lot : « La colline », douze rails et un pilier.
- Avec 500 rails, dix appuis sur « D'autres idées » donnent soixante circuits
  tous différents. Un lot ne montre jamais deux fois le même circuit, quitte à
  compter moins de six cartes.
- Un circuit et sa copie avec une simple bosse ne comptent plus pour deux
  idées. Le circuit à bosse s'appelle désormais « La colline » : « Le pont »
  laissait attendre une voie qui passe dessous.
- Les grandes caisses servent enfin : sans limite de place, chaque lot contient
  un circuit qui emploie au moins les trois quarts des rails quand une forme y
  arrive (c'est le cas d'un coffret de 45 ou de 50 pièces, ou de trois
  coffrets), sinon plus de la moitié (avec 480 rails, sur quarante lots
  essayés, de 241 à 352 rails) ; un autre environ le quart, et toujours un
  petit circuit facile. Un circuit ne dépasse pas 400 rails : au-delà de 800
  rails dans la caisse, le plus grand n'en emploie donc plus la moitié.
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

- Un circuit qui se referme avec exactement 8 mm de jeu, ce que le bois
  tolère, était refusé à un cheveu près. C'est le cas du U et du T avec les
  rails mesurés : ils sont proposés.
- Avec certaines mesures de rails, « Le huit » posait le pilier du pont en
  plein sur la voie du dessous : ces circuits ne sont plus proposés.
- Les circuits gardés en double, vides ou démesurés dans les données de
  l'appareil sont écartés à la lecture.

### Connu, pas encore fait

- Avec 480 rails, le plus grand circuit emploie entre la moitié et les trois
  quarts de la caisse (de 241 à 352 rails sur quarante lots essayés), jamais
  les trois quarts (360 rails).
- Avec une toute petite caisse, l'écran peut dire « Pas d'idée nouvelle pour
  l'instant » puis montrer, au lot suivant, un circuit jamais vu qui ressemble
  beaucoup à un circuit déjà montré.
- La vitesse des idées n'a été mesurée que sur ordinateur, pas sur un vrai
  téléphone.
- « On l’a monté ! », sa fête et la vue en relief recadrée n'ont pas été
  essayés par un enfant sur un vrai téléphone : la taille des boutons, les
  doubles appuis, la place de la fête à l'écran et le cadrage ont été vérifiés
  dans le navigateur de test.
- Au bout du guide, après « Annuler », la liste des pièces manquantes ne
  revient pas en entier : il en reste le rappel d'une ligne.
- Sur un téléphone tenu couché, le cadre « Place libre au sol » prend presque
  tout l'écran avant la première idée.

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
