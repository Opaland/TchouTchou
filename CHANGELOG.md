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

- **Le train se conduit.** Dans les vues « En relief » et « Dans la
  locomotive », trois gros boutons à dessin : arrêt, doucement, vite. Le train
  démarre et freine en douceur, et ralentit un peu tout seul dans les montées
  et les virages. Aucun score, aucun chrono : c'est un jouet.
- **Quatre locomotives au choix**, par un dessin : la locomotive à piles
  (turquoise), la vapeur avec sa fumée (verte), la diesel (jaune) et le train
  rapide (blanc). Chacune a sa forme, ses wagons, son bruit de moteur et son
  avertisseur (klaxon, sifflet, corne, deux tons). Le choix est gardé sur
  l'appareil. Aucune ne reprend le rouge, l'orange ou le bleu de la voie : sur
  les rails, ces couleurs disent la hauteur et rien d'autre.
- **Du son**, fabriqué par l'appareil lui-même : le roulement sur les rails,
  qui suit la vitesse du train, le moteur et l'avertisseur. Le train s'entend
  dès qu'on ouvre la vue ; le bouton « Son » le coupe, et ce réglage est gardé.
  Le son s'arrête quand on quitte la vue ou qu'on change d'application. Les
  quatre locomotives s'entendent à peu près aussi fort l'une que l'autre.
- **Un pays autour de la voie** : une gare et son quai, des maisons, une ferme
  et ses bêtes, un moulin qui tourne, un étang et ses canards, des fleurs, des
  collines et des montagnes enneigées, des nuages, un ballon et un avion ; et
  un tunnel de verdure quand le circuit a une ligne droite dégagée au sol. Un
  bouton fait tomber **la nuit** : étoiles, lune, fenêtres et phares allumés.
- **La locomotive est vivante** : les roues tournent, elle penche dans les
  virages, les wagons suivent la voie un par un. Depuis la cabine, on voit le
  capot, et des traits sur la voie font sentir la vitesse. Le capot ne prend
  jamais plus du tiers de l'image, même en montée ou téléphone tenu debout.
- **Plein écran** : un bouton agrandit la vue 3D à tout l'écran, commandes
  comprises. On en sort par le même bouton, par la touche Échap ou par le
  geste retour du téléphone.
- **La vue en relief s'ouvre plus près** : la voie remplit l'image et le train
  s'y voit mieux ; le pays déborde du cadre. La vue 3D est aussi plus haute,
  et prend presque tout l'écran sur un téléphone couché ou une page agrandie.
- En relief, les rails ont exactement les couleurs de la légende ; ils étaient
  délavés. Rampes et pont portent un garde-corps : de la cabine, le passage
  sous le pont se lit comme un pont.
- Si l'appareil est réglé pour limiter les animations, le décor ne bouge pas,
  la locomotive ne tangue pas et ne fume pas, et le train attend à l'arrêt :
  il roule dès qu'on le lui demande.
- Au clavier, la touche Échap referme le choix de locomotive, et après un
  choix on reste sur le bouton qui l'avait ouvert.

#### Préparations

- Si un écran plante malgré tout, l'application le dit et propose de repartir.

#### Corrections

- Ouvrir beaucoup de circuits en relief à la suite finissait par afficher une
  vue vide : la vue 3D rend maintenant ce qu'elle a pris à l'appareil.
- Quitter le plein écran par le geste retour laissait le mode casque à moitié
  actif.
- En mode casque, il ne reste à l'écran qu'un bouton pour en sortir, au
  milieu : rien n'est plus posé devant un seul œil.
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

#### Préparations techniques

- La vue 3D dessine six fois moins d'objets à chaque image : rails, décor et
  wagons sont réunis en quelques gros morceaux. Un test surveille ce coût.
- Les tests du train regardent maintenant ce qui est peint (fumée, capot,
  fenêtres allumées, pays autour de la voie) et écoutent ce qui sonne (niveau
  de chaque locomotive, moteur qui monte avec la vitesse). Ils attendent un
  état plutôt qu'une durée : ils ne dépendent plus de la vitesse de la machine.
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

#### Corrections

- Avec certaines mesures de rails, « Le huit » posait le pilier du pont en
  plein sur la voie du dessous : ces circuits ne sont plus proposés.
- Les circuits gardés en double, vides ou démesurés dans les données de
  l'appareil sont écartés à la lecture.

#### Préparations techniques

- Le placement de la gare et du tunnel, et la mesure des virages et des
  pentes, ont de nouveaux tests : on a vérifié, en abîmant le code exprès, que
  douze protections sur douze font échouer un test quand on les retire.

### Connu, pas encore fait

- Le son du train n'a été écouté par personne : les niveaux sont réglés à la
  mesure, pas à l'oreille. Reste à l'écouter pour dire s'il est agréable.
- Le train vivant, le décor, le plein écran et le son n'ont pas encore été
  essayés sur un vrai téléphone.
- En plein écran, on ne peut pas passer de « En relief » à « Dans la
  locomotive » : il faut d'abord en sortir.
- La gare est un décor : le train ne s'y arrête pas tout seul.
- La fluidité n'est mesurée que dans le navigateur de test, sans carte
  graphique. Elle reste à mesurer sur un vrai téléphone.
- En relief, le train reste petit sur un téléphone tenu debout : la voie y
  est bornée par la largeur de l'écran. Un plan rapproché sur la locomotive
  à l'ouverture reste à faire.
- La vue 3D pèse lourd à télécharger la première fois (environ 650 ko).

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
