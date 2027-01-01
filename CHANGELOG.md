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

## 1.23.0 — 1er janvier 2027

Construire avec ses vrais rails : un casse-tête, des gares, une droite qu’on remplace.

### L’application

#### Nouveautés

- **Casse-tête** (dans « Les défis ») : un circuit est posé à moitié, vous avez juste les rails qu’il
  faut pour fermer la boucle, avec un indice à la demande (issue 70, première version).
- **Gares et horaire** : posez deux à quatre gares numérotées sur un circuit, suivez le train de l’une
  à l’autre et imprimez la fiche en images (issue 60).
- Dans l’atelier, « Remplacer par… » change une droite pour un pont ou d’autres droites sans rouvrir
  la boucle (issue 67, en partie).
- Au bout du guide, un signe à côté de « Et maintenant ? » annonce la suite (issue 1039).
- La feuille des cartes d’action explique les cinq gestes (issue 1114).

#### Corrections

- Montage à deux : à grand texte et sur petit écran, les rôles restent côte à côte et les longs
  prénoms restent lisibles (issues 1091 en partie, 1118).
- « Transforme-le » repris vérifie que le circuit tient toujours dans « Ma pièce » (issue 1106).
- Deux idées du même nom se distinguent aussi par leur pont ou leurs courbes (issue 1058).
- En très grand texte : « Annuler » ne cache plus le drapeau de la fête couché, « C’est parti » reste
  à l’écran (issues 1116, 1099 en partie).
- « On arrête » a son propre dessin (issue 1115).
- Réglages : case du plateau plus grande, raccourci vers « Revenir au circuit en bois » (issues 1117,
  1093).
- Sur ordinateur, les circuits de rêve ont de plus grandes images (issue 1119).

## 1.22.0 — 1er janvier 2027

Jouer autour des vrais rails : des cartes d’action, des animaux qui répondent, de grands rêves.

### L’application

#### Nouveautés

- **Cartes d’action** à imprimer depuis une fiche : arrêt, sifflet, demi-tour, doucement, attends 3,
  à poser le long des rails. Chacune a sa forme et son dessin (issue 75, en partie).
- Dans « Chef de gare », la vache, le mouton, les canards et le moulin qu’on touche se font
  entendre (issue 833).
- Trois grands circuits de rêve, de 68 à 104 rails, pour les grandes caisses (issue 802).
- Réglages : les parents peuvent couper « Prépare ton plateau » (issue 1095).
- « On arrête » est aussi là quand le circuit est vu en relief (issue 1096, en partie).

#### Corrections

- « On arrête » : le train finit son tour depuis l’endroit où il roulait (issue 1097).
- Une transformation commencée propose « Reprendre » (issue 1098).
- Montage à deux : un long prénom tient sur une ligne (issue 1101).
- En très grand texte, le bravo de fin de montage se lit en entier sur petit téléphone (issue 1102).
- Profils : un circuit que tous retirent revient au profil recréé qui le gardait, et chaque onglet
  garde sa locomotive (issues 1105 et 1107).
- La copie de secours emporte « Commencer par mon circuit préféré » (issue 1108).
- Chef de gare : les commandes sont plus grosses au téléphone tenu debout (issue 1055).
- Petit téléphone : « Idées de circuits » tient sur une ligne à côté de la pastille (issue 1111).

### Le moteur

#### Nouveautés

- Trois tracés de rêve de plus, vérifiés par le calcul, jamais montés en vrai (issue 802).

## 1.21.0 — 1er janvier 2027

Chacun son train : des profils sans prénom ni photo, une séance qui se déroule toujours pareil.

### L’application

#### Nouveautés

- **Des frères et sœurs ?** Dans les Réglages, donnez à chacun une locomotive de couleur : dans
  « Mes circuits », il la touche et retrouve les circuits qu’il garde, et le train prend sa
  couleur. Une pastille dit qui joue. Les circuits d’avant restent à tout le monde (issue 17).
- **Sortir, construire, rouler, ranger** : quatre dessins montrent toujours au même endroit où l’on
  en est, du plateau au rangement (issue 86, en partie).
- Réglages des parents : l’application peut s’ouvrir sur le circuit monté le plus souvent
  (issue 86).
- **Portiques numérotés** à imprimer, plier et poser sur les rails (issue 53, en partie). Ils n’ont
  pas encore été essayés en papier.

#### Corrections

- « Transforme-le » garde mieux les rails posés et va plus vite (issue 1085), tient compte de « Ma
  pièce » (issue 1082) et montre le nouveau circuit dans le sens du tapis (issue 1081).
- « Gare » appuyé à quai annonce « On y va ! » et non « Un tour ! » (issue 1056).
- Sur un grand circuit à étages, le nombre de piliers à empiler se lit sur le plan (issue 1061).
- « Au calme » : régler un volume n’annule plus celui réglé dans un autre onglet (issue 794, en
  partie).
- Avec un lecteur d’écran, « Ne plus garder » n’est plus annoncé comme un bouton enfoncé
  (issue 476).
- À texte très agrandi, la fin du guide ne défile plus de côté à cause du bouton du train.

### Le moteur

#### Nouveautés

- L’application sait à quel enfant est chaque circuit gardé, et la copie de secours s’en souvient
  (issue 17).
- Il choisit où poser les portiques : au sol, jamais sous le pont (issue 53).

## 1.20.0 — 1er janvier 2027

Autour du tapis : préparer son plateau, finir la séance en douceur, garer des wagons.

### L’application

#### Nouveautés

- **« Prépare ton plateau »** : avant de monter, seules les pièces à sortir sont montrées ; à la
  fin, « Regarde ton plateau : il doit être vide. » (issue 63).
- **La silhouette du circuit à taille réelle**, sans les joints, à imprimer et assembler, dans
  « Image » (issue 63).
- **« On arrête »** : le petit train finit son tour et rentre au dépôt, sans rien relancer. On peut
  noter au début ce qu’on fera après (issue 38).
- **Voie de garage** : avec un aiguillage, une rampe, une droite et un pilier ou un tunnel,
  l’application dit quels rails poser pour y ranger les wagons (issue 84, en partie).
- À deux ou à trois, la voix du guide dit à chacun son rôle (issue 1088).
- Les réglages disent tout ce que coupe le réglage des voix (issue 1077).

#### Corrections

- Téléphone couché, « Pièce posée » reste à l’écran pendant le montage (issue 1092).
- « Transforme-le » ne compte plus comme posé un rail introuvable au montage (issue 1079), reprend
  au même geste après avoir quitté la page (issue 1080), montre « C’est parti » dès l’ouverture
  sur petit téléphone (issue 1083) et note le circuit transformé comme monté (issue 1084).
- Des prénoms effacés dans un onglet ne sont plus réécrits par un autre (issue 1090), et « Tout
  remettre à neuf » les efface aussi (issue 1089).
- Relief ou « Chef de gare » en pause : les réglages et les nouveautés n’en parlent plus
  (issue 1087).
- « On l’a monté ! » ne bouge plus pendant le chargement du relief (issue 1076).
- Application ouverte dans deux onglets : un changement fait dans l’un juste après l’autre n’est
  plus annulé (issue 984).
- Sur la fiche à texte agrandi et petit écran, le miroir reste lisible.

#### Préparations techniques

- Un seul code garde l’écran allumé (issue 1086).

### Le moteur

#### Nouveautés

- Il calcule le plateau et la silhouette d’un circuit (issue 63).
- Il pose une voie de garage depuis un aiguillage au sol, entre les murs et les meubles de « Ma
  pièce » (issue 84).

## 1.19.0 — 1er janvier 2027

Revenir au circuit en bois : les parents peuvent mettre la 3D en pause, monter à deux, et
transformer un circuit sans tout démonter.

### L’application

#### Nouveautés

- **Réglages des parents : mettre en pause les vues en relief (3D) et « Chef de gare »**, pour
  revenir au circuit en bois. Rien n’est effacé (issue 1078).
- **Guide de montage à deux ou à trois** : chacun son prénom et son rôle, qui change toutes les
  trois pièces. Les prénoms restent sur l’appareil (issue 87).
- **Transforme-le** : votre circuit est monté ? L’application en propose un autre et montre, rail
  par rail, ce qu’on enlève et ce qu’on pose (issue 82).

#### Corrections

- « Transforme-le » : le rail à bouger et « C’est fait » se voient ensemble sur un petit écran,
  même couché ; sur un pont reçu par lien, c’est bien le tunnel posé qu’on enlève.
- À deux ou à trois, « Pièce posée » reste à l’écran, et le changement de rôle est annoncé.
- Relief en pause : plus aucun texte ne l’annonce dans les idées ni dans « Mes rails ».
- Le premier du mois s’écrit « 1er » dans le mini journal de la version.
- La feuille du circuit s’imprime debout, même si l’imprimante est réglée en paysage (issue 920).
- Au bout du guide, l’encadré montre le tunnel qui reste à poser (issue 1059). Quand le guide
  demande de reprendre le rail d’avant, il l’entoure sur le plan (issue 1057).
- Sur le plan, le train du 1er étage passe sous la voie du 2e (issue 1062).
- En Métro et dans l’Espace, le bouton du temps n’annonce plus une pluie ou une neige
  invisibles (issue 1065). Son annonce ne cache plus les compteurs (issue 1068).
- Au petit téléphone, Son et Nuit gardent leur taille pour les doigts d’enfant (issue 1069).
- La pluie et les feuilles se voient sur les appareils modestes (issue 1070).
- La locomotive des petites cartes se voit mieux, et le lecteur d’écran dit qu’elles montrent
  le relief (issue 1075).
- Un air dessiné dans un autre onglet n’est plus effacé (issue 794, en partie).

#### Préparations techniques

- Un essai vérifie le volume des voix (issue 717, en partie).

### Le moteur

#### Nouveautés

- Il trouve, parmi les circuits possibles, celui qui laisse le plus de rails en place (issue 82).
- Il répartit les rôles entre deux ou trois monteurs (issue 87).

#### Préparations techniques

- Le trajet du train dit à quel étage il roule (issue 1062).

## 1.18.0 — 31 décembre 2026

Des montées à trois étages, des décors à choisir dans « Chef de gare », et une nouvelle vue
en relief qui vit : temps qu’il fait, nature et poste de conduite.

### L’application

#### Nouveautés

- **Atelier : le train monte deux ou trois étages de suite**, puis redescend. Le plan, le
  relief et le guide montrent chaque étage et combien de piliers empiler (issue 242). Les
  piliers empilés et la montée de la locomotive sont à essayer avec de vrais rails.
- **Chef de gare : le décor se choisit** : campagne, ville, métro, Far West ou espace
  (issue 445).
- **Nouvelle vue en essai : le temps qu’il fait** : beau, pluie, neige, brouillard ou vent
  (issue 653). Le vent rejoint aussi les temps de « Chef de gare ».
- **Nouvelle vue en essai : on monte dans la locomotive** : cabine en bois, cadran de
  vitesse, et un coup d’œil vers le quai. Le train ressemble davantage à un jouet en bois
  (issue 641).

#### Préparations

- **Nouvelle vue en essai : la nature vit** : herbe et fleurs au vent, eau ridée, papillons,
  oiseaux, lac, sapins et collines au loin (issue 652). Elle se choisit dans les Réglages.

#### Corrections

- **« Chef de gare » est plus fluide sur les ordinateurs portables.** Depuis que des bêtes, des canards et des moulins
  bougent autour des gares, certaines cartes graphiques attendaient à chaque image. Elles n'attendent plus, et rien ne
  change à l'écran.
- **Dernier niveau sur petit téléphone** : les boutons d’aiguillage et de commande ont la
  taille d’un petit doigt, sur une rangée chacun, et la table gagne encore de la place
  (issues 774 et 780).
- **Dernier niveau, téléphone couché** : le train bleu n’est plus caché sous les commandes.
- **Idées : chaque circuit a son petit train**, et le toucher l’ouvre en relief. Le bouton
  « Plan » reste là (issue 361).
- **« Enregistrer » ne se coupe plus** sur la carte d’un circuit, et « Annuler » ne se cache
  plus sous le menu en très gros caractères (issues 1049 et 1050).
- **Rangement : la voix ne parle que si on allume le haut-parleur** (issue 1048).
- **Mémoire pleine : « Aller aux Réglages » mène à la copie de secours**, même quand on y
  est déjà (issue 1046).
- Un ancien nom à moitié tapé ne revient plus (issue 1042), l’onglet du navigateur dit quand
  on décore ou qu’on regarde l’image (issue 1043), et le bouton de « Mes rails » ne dit plus
  seulement « Voir » (issue 856).

#### Préparations techniques

- Un essai n’échoue plus parce que la machine est occupée (issue 1044).

### Le moteur

#### Nouveautés

- **Les circuits comptent jusqu’à trois étages** et ne sont bons que s’ils redescendent
  d’autant qu’ils montent (issue 242).

## 1.17.0 — 31 décembre 2026

Un grand ménage : cent cinquante-six vieux tickets « bas », réglés d’un coup.
Tout a été essayé dans un navigateur de test, pas encore sur un vrai téléphone.

### L’application

#### Nouveautés

- **« Tout remettre à neuf »**, dans les Réglages, vide la caisse, les circuits, la pièce
  et l’atelier, après une question. Les mesures, les étoiles et les réglages restent, et
  on peut encore annuler (issue 919).
- **En plein écran, deux boutons ronds** : l’un fait monter à bord du train, l’autre
  ramène à tout le circuit (issue 197).
- **« Chercher un très grand circuit »** est proposé quand on demande beaucoup de rampes
  (issue 861).
- **Une pièce effacée peut s’oublier pour de bon**, en deux appuis (issue 286).
- **« Chef de gare » dit le temps qui reste.** Un trait sous les étoiles montre jusqu’à
  quand la troisième tient, et une phrase dit quand elle est partie. Rien avec « Jeu
  tranquille » (issue 720).
- **« Chef de gare » avec un lecteur d’écran** annonce la gare qui vient, assez tôt pour
  freiner, puis l’arrivée à quai et le prochain aiguillage (issue 916).
- **Le huit imprimé sur la boîte** est signalé sur sa carte et sur sa fiche (issue 401).
- **Circuits de rêve** : chacun dit s’il tient dans la pièce dessinée (issue 801).
- **La fiche d’un grand circuit compte ses ponts** : ceux qui enjambent la voie, et ceux
  qui sont des bosses (issue 863).

#### Corrections

Mes rails, circuits gardés et liens :

- **Les droites se reconnaissent sans lire** : elles sont à la même échelle, la plus
  grande en pointillé derrière (issues 354, 504 et 784).
- **Des dessins plus clairs.** La locomotive, le wagon et la voiture sont cernés d’un trait
  sombre, le wagon porte ses caisses jaunes, et le passage à niveau et la plaque
  tournante se reconnaissent mieux (issues 325, 329 et 355).
- **« 999 au plus »** : au maximum, le « + » s’éteint et le champ dit pourquoi (issue 327).
- **« Annuler » tient mieux** : taper un nombre qui passe par « 0 » n’efface plus les
  annulations d’avant, et une sauvegarde abîmée ne remet plus les trains à zéro (issues
  675 et 322).
- **Une locomotive comptée seule roule seule** : « Mes rails » le dit (issue 321).
- **Deux fenêtres ouvertes** ne perdent plus une caisse au-delà de vingt, ni un nom en
  cours de frappe, ni une demande à Claude ; et une pièce retirée puis remise ne réduit
  plus « Je veux… » (issues 981, 984, 816 et 885).
- **Un lien de caisse coupé en route est refusé**, et sa question revient après un
  rechargement tant qu’on n’a pas répondu (issues 855 et 503).
- **Liens de circuits** : « retour » ne rouvre plus le premier de deux liens, « Inventer
  un circuit » ouvre un atelier vide, et les toits d’un circuit reçu sont « des tunnels »
  si la caisse n’est pas connue (issues 358, 161 et 879).
- **« Mes circuits » dit combien de pièces manquent** dans la caisse ouverte, et la feuille
  imprimée porte le nom de la caisse (issue 918).
- **La copie de secours** compte à part les décors des circuits que vous ne gardez plus, et
  emporte les niveaux ouverts en passant la main (issues 874 et 934).
- **Un circuit modifié** se propose sous un nouveau nom, « Le pont (2) », et recharger la
  page sur un deuxième circuit ne fait plus perdre le premier (issues 153 et 961).
- **Comptage par photo** : les flèches haut et bas changent les nombres, « Arrêter » se voit
  sans défiler, Échap ferme la question, et le navigateur demande avant de perdre des
  photos. Safari sur iPhone ignore cette demande (issues 129 et 134).

Idées, « Je veux… » et « Ma pièce » :

- **Les circuits trouvés arrivent à l’écran**, plus sous le bas (issue 998).
- **« Je veux… » se montre aussi en dessins**, dit pourquoi il change, garde « Tout
  utiliser » près des boutons − et +, et ne marque plus « Déjà vu » des circuits qu’on
  n’a pas regardés (issues 384, 883, 382 et 385).
- **« Le plus proche que j’aie trouvé »** : l’écran ne promet plus que c’est le meilleur
  (issue 386).
- **« Le plus grand circuit »** : quand tous ont été vus, le plus ancien revient d’abord
  (issue 665).
- **Deux serpents se distinguent** par leurs rails ou leur taille, plus par un numéro qui
  changeait (issue 400).
- **Ma pièce** : « Retirer ce meuble » se voit sans défiler, la page ne saute plus au
  clavier, les boutons du drapeau vont à un petit doigt, et une pièce effacée relance la
  recherche au lieu de laisser l’écran vide (issues 290, 281, 227 et 438).

Atelier et guide :

- **L’atelier vide montre la première droite en pointillé**, et ses tiroirs portent le
  dessin de ce qu’ils contiennent (issues 174 et 782).
- **La pièce qui coince est entourée**, même une rampe posée au milieu, et les pièces
  s’éteignent quand poser plus loin n’arrangerait rien (issues 843 et 844).
- **Une boucle qui se ferme** garde la taille du plan et son drapeau ; sur un grand
  circuit, le rond « ici », le drapeau et la flèche se voient en entier (issues 491 et
  165).
- **Les décors suivent la boucle retouchée**, au guide aussi, et un circuit recommencé de
  zéro ne reprend plus ceux de l’ancien (issues 672, 622 et 725).
- **Les boutons tiennent sur les petits écrans** : « Garder ce circuit », « Retirer »,
  « Tout effacer », « Changer un rail » et le tapis de « Décorer » (issues 972, 783, 841,
  840 et 881).
- **Défis** : « J’essaie » se voit en premier, le clavier ne s’ouvre plus à la réussite, et
  un enfant qui tape encore reste sur la fête (issues 475, 888 et 495).
- **Le guide échange mieux un rail introuvable**, que ce soit le premier ou le second qui
  manque, et le bilan dit lesquels ont été remplacés (issues 597, 598 et 595).
- **Le guide n’oublie plus** : l’échange survit à un rechargement, les rails d’origine se
  remettent en cours de montage, une pièce introuvable n’est plus redemandée, et les
  pièces en moins sont redites à la fin (issues 594, 592, 593, 590, 357 et 240).
- **Le guide montre la bonne pièce** : le pilier ou le tunnel à poser est entouré, et son
  haut-parleur reste à l’écran (issues 846, 847 et 944).
- **L’atelier se rouvre au rechargement**, même si un autre onglet a changé quelque chose
  (issue 482).

Fiche, plan et impression :

- **La légende explique le passage à niveau, le tunnel et les autres pièces de la maison.**
  En relief, elle ne parle plus de flèches absentes, et la nuit elle s’assombrit avec les
  rails (issues 352, 209 et 211).
- **« Décorer » est tout près de l’image**, et le toit de tunnel reste visible pendant
  qu’on décore. « Il n’y a plus de place » ne se dit que si le tapis est plein (issues
  629, 628 et 880).
- **Sur la carte, la clochette ne cache plus la voie d’à côté** (issues 711 et 862).

Vues en relief et trains :

- **D’une vue à l’autre**, un train arrêté reste arrêté, l’allure est gardée, et la page
  revient où elle était quand on quitte la locomotive (issues 965 et 513).
- **La partition des clochettes et l’aide** ne couvrent plus le circuit ni les boutons, et
  la page très agrandie défile au lieu d’empiler les boutons (issues 967, 968, 969 et
  970).
- **Au poste de conduite, on peut toujours freiner** pendant qu’on choisit le train (issue
  796).
- **La gare** : « Trop loin ! » si le train s’arrête juste après le quai, « Un tour ! »
  avant de repartir, et ni arbre ni maison devant elle (issues 375, 418 et 374).
- **Toucher la butte d’un tunnel** n’envoie plus le train à une gare cachée derrière
  (issue 394).
- **Un paysage plus soigné** : vrais poteaux à l’enclos, étang au bord net, fleurs avec un
  cœur, brins d’herbe fins, pré jusqu’à l’horizon, rivière sous le petit pont, plus
  d’arbre pris dans une colline (issues 942, 940, 213, 936, 824, 464 et 203).
- **Les jouets** ne prennent plus le rouge du pont ni le bleu des piliers, et suivent la
  voie après une grosse retouche (issues 521 et 670).
- **Le mode d’emploi s’en va au premier geste**, et une note montre qu’un animal a répondu
  quand les animations sont réduites (issues 214 et 406).
- **Sans 3D, plus de bruit de train** qu’on ne pourrait pas couper (issue 966).
- **« Voir dans ma pièce »** attend que la caméra soit ouverte avant de dire « Toujours pas
  de sol » (issue 826).
- **Moins de calculs** : trois fois moins de triangles dans les courbes et rampes d’un très
  grand circuit, des jouets placés quatre fois plus vite, et une seule ombre par image en
  mode casque (issues 939, 523 et 467).

« Chef de gare » :

- **La table est plus haute sur un petit téléphone**, et les aiguillages se voient en
  entier (issues 573, 774 et 780).
- **Deux aiguillages touchés coup sur coup** basculent tous les deux (issue 986).
- **« Arrêt » près d’un quai** ne fait plus reprendre d’allure quand un train arrive en
  face (issue 570).
- **Mieux dessiné** : voyageurs qui ne se chevauchent plus, train détaché du sol la nuit,
  ombre qui part avec lui (issues 828, 811 et 996).
- **Le menu** : des animaux plus espacés, et un petit train qui se repose après trente
  secondes (issues 935 et 699).
- **En jeu libre, la gare Plage ajoutée se dit** (issue 829).
- **Quand quelque chose cloche, le jeu le dit** : appareil qui n’enregistre plus, ou page à
  recharger après une mise à jour (issues 610, 611 et 731).

Textes agrandis et petits écrans :

- **Menu du bas** : il prend moins de place, « Jouer » est entier et le petit train aussi
  (issues 130, 852 et 387).
- **Rien ne déborde ni ne se cache** : la barre de « Mes rails », la question d’un lien, la
  porte des Réglages, celle des grands, le départ du jeu (issues 793, 985, 186, 390 et
  933).
- **Téléphone couché**, le petit train du plan roule à l’écran (issue 497).
- **« Nouvelle version »** ne pousse plus la page sous le doigt (issue 732).
- **« Appuis lents »** : un bouton voisin obéit même si la page a bougé un peu (issue 979).
- **Avant d’effacer**, un lecteur d’écran entend qu’il faut appuyer une seconde fois
  (issue 605).
- **Les crédits** disent que le carillon rappelle celui de Westminster (issue 299).

### Le moteur

#### Corrections

- **L’atelier reste vif sur un très grand circuit** : à 600 pièces, chaque geste se vérifie
  en 5 millièmes de seconde au lieu de 65, sur la machine de test (issues 171, 790 et
  859).
- **Une demande énorme répond en une seconde** au lieu d’une à deux minutes (issue 865).
- **Les ponts d’un très grand circuit se répartissent**, avec du plat entre deux (issue
  864).
- **Un même circuit affiche toujours la même taille au sol** (issue 218).
- **« 1 tunnel ou 1 pilier »** : la liste dit ce qui peut porter un pont (issue 921).
- **Une mini-droite sans sa jumelle**, reçue par lien, est signalée (issue 350).
- **Une sauvegarde aux rails sans rapport** avec le circuit n’est plus suivie (issue 599).

#### Préparations techniques

- Réglés en partie, et laissés ouverts : issues 162, 178, 253, 428, 717, 779, 791, 833,
  889, 914, 971 et 999. La feuille imprimée couchée est resserrée, sans preuve qu’elle
  tienne toujours sur une page (issue 920).
- Tests de plus sur les décors au clavier, les fenêtres des jouets, le géant déjà monté et
  la sonnerie du passage à niveau (issues 882, 522, 666 et 626).
- Ménage du moteur, du journal et de Dependabot (issues 226, 312, 724 et 737).

## 1.16.1 — 31 décembre 2026

Les petits défauts relevés pendant les vingt lots de la 1.16.0.

### L’application

#### Corrections

- **Atelier : un rail qu’on tire se voit en entier**, avec « Lâche ! », même au bord de
  l’écran. Il est détouré, et sa place sur la voie pâlit jusqu’à ce qu’on le lâche
  (issues 1005 et 1006).
- **Atelier : le cadran se voit plus souvent sans défiler** sur téléphone. Avec un texte
  très agrandi, il n’éloigne plus les pièces. Ses phrases ont dix mots au plus, sans
  « 1,5/8 de tour » (issues 1007 et 1008).
- **Atelier : une seule mesure du trou.** Le bandeau et le panneau disent la même (issue
  1004).
- **Fiche : « Pourquoi ça ferme ? »** est assez grand pour un doigt d’enfant (issue 1009).
- **Idées : l’ordre choisi est gardé** d’une visite à l’autre et voyage avec la copie de
  secours. Un circuit gardé puis retourné se dessine retourné sur sa carte (issues 1010
  et 1011).
- **« Renommer » s’ouvre en entier à l’écran**, boutons compris, et la carte d’à côté ne
  bouge plus. Un nom à moitié tapé ne se perd plus quand on change d’onglet (issues 1025
  et 1026).
- **« Quelle est cette pièce ? » se lit mieux au téléphone** : une réponse par rangée. La
  grande et la petite courbe reconnues sur le gabarit s’ajoutent à la caisse d’un
  toucher, et la feuille commence par son mode d’emploi (issues 1012, 1014, 1015 et 1016).
- **« Mes rails » : on finit de compter avant de trouver le bilan.** Seuls le dessin et le
  nom d’une pièce la font parler, plus le vide à côté du « − » (issues 1022 et 1023).
- **Réglages : ce qui aide à lire et à rester au calme vient en premier** (issue 1024).
- **Au bout du guide, « Et maintenant ? » se voit sans défiler**, juste sous « Retour au
  circuit ». Sur un petit téléphone ou un téléphone couché, s’il manque des pièces, il
  faut encore défiler un peu (issue 1039, en partie).
- **En rangeant, chaque image cochée dit combien de pièces et lesquelles.** La liste tient
  sur deux colonnes sur la plupart des téléphones, et un circuit rangé le dit sur sa
  fiche, jusqu’à ce qu’on en reprenne une pièce (issues 1029, 1030 et 1031).
- **Le plan imprimé remplit mieux sa place**, et ses numéros sont plus gros. Ils restent
  petits quand la liste des pièces est très longue (issue 1034).
- **Coloriage et image en bois : les rails tout en haut du pont** ont leur trait pointillé
  (issue 1033).
- **« Vue douce » s’écarte du klaxon** dans la locomotive (issue 1036).
- **L’arc-en-ciel vient aussi sur téléphone.** Quand les boutons cachent le ciel, il se
  pose dans l’herbe, plus petit. Autour d’un petit circuit, les surprises se font plus
  petites pour trouver leur place ; sur un écran très court, il n’y en a pas toujours
  (issue 1037, en partie).
- **« Jeu tranquille » vaut aussi dans « Chef de gare ».** Plus d’étoiles, de scores ni de
  record à l’écran. Les niveaux s’ouvrent comme avant, et tout revient quand vous
  décochez la case (issue 1038).
- **Des mots plus justes** : « bouton » partout au lieu de « tenon », « dessin de côté »
  sur les étiquettes, des virgules dans le bilan, « 100 % » jamais coupé, et le titre de
  la page qui dit « Mission » ou « Rangement » (issues 1017, 1018, 1019, 1020 et 1028).

### Le moteur

#### Corrections

- **Une longueur entre deux pièces propose d’abord le rail le plus simple.** À 17 cm, la
  droite courte passe devant la plaque tournante (issue 1013).
- **Coin des parents : une question trop difficile avant six ans** est devenue toute
  simple (issue 1032).
- **Le bilan d’une grosse caisse va deux à trois fois plus vite**, au même résultat (issue
  1021, en partie).
- **Un très grand circuit s’imprime environ deux fois plus vite** (issue 1035, en partie).
- **Un nom de circuit reçu par lien** ne peut plus rendre illisible le fichier SVG (issue
  1027).

#### Préparations techniques

- Trente tests de plus gardent des lignes qu’aucun ne gardait (issue 1040).

## 1.16.0 — 31 décembre 2026

### L’application

#### Nouveautés

- **« Boucher le trou », dans l’atelier.** L’application dit de combien est le vide
  entre les deux bouts de la voie, et dessine jusqu’à trois façons de le combler avec
  les rails de la caisse. On regarde, puis on touche celle qu’on veut. Si la caisse ne
  suffit pas, elle cherche d’abord avec un ou deux rails de plus et montre où ils
  iraient (issue 64).
- **Un rail se jette hors du tapis.** Dans l’atelier, on le tire dehors et il retombe
  dans la caisse ; « Annuler » le remet. Un doigt qui tremble choisit le rail sans le
  jeter, et avec « Appuis lents » on passe par « Retirer ce rail ». Dans « Décorer », la
  vache et la gare tournent quand on les touche (issue 90).
- **« Pourquoi ça ferme ? »** Un petit cadran montre de combien le train a tourné : huit
  grandes courbes font un rond. La carte l’explique en phrases courtes, dans l’atelier
  et sur la fiche d’un circuit (issue 56).
- **La longueur, la durée du tour et trois notes** sur la fiche d’un circuit : amusant,
  rapide, tournis. Les idées se rangent : le plus long, le plus court ou le plus calme
  d’abord (issue 49).
- **« Miroir » retourne un circuit** : ce qui tournait à gauche tourne à droite. Quand
  un meuble gêne dans « Ma pièce », l’application l’essaie d’elle-même. S’il faut alors
  un autre aiguillage, elle le dit. Le circuit gardé, le montage et le rangement en
  cours suivent (issue 50).
- **« Jusqu’où va ton circuit ? »** Un dessin montre le mur, le circuit et ce qu’on
  mesure. L’enfant devine s’il faut plus ou moins de dix locomotives, puis la réponse
  vient en locomotives et en centimètres. Une feuille s’imprime pour mesurer les vrais
  rails (issue 85).
- **Des étiquettes pour les bacs de rails.** « Mes rails » prépare une planche à
  découper : chaque pièce à sa vraie taille, en noir et blanc, avec le nombre attendu
  (issue 52).
- **Le circuit à colorier.** « Image et coloriage », sur la fiche, le dessine en
  contours, en plan net ou en bois, à imprimer ou à enregistrer à sa vraie taille (issue
  54).
- **Le plan imprimé porte les numéros du montage** et une échelle, sur fond blanc. Un
  numéro qui ne tient pas sur sa pièce est à côté, relié par un trait. Un circuit de
  plus d’un mètre cinquante de profondeur environ a une seconde feuille, pour que son
  plan se lise (issue 30, en partie).
- **Le coin des parents.** Pendant le montage, une carte fermée au départ vous propose
  trois phrases à dire, tirées du circuit, avec leur réponse. Sur un tout petit
  téléphone, elle n’apparaît pas : la place va aux boutons de l’enfant (issue 57).
- **« Ranger les pièces ».** Une fois le circuit monté, l’enfant touche chaque image
  quand ses pièces sont dans la caisse. On peut s’arrêter et reprendre plus tard.
- **« Donne-moi une mission ».** Quatre étapes en images à jouer avec le vrai train, à
  cocher à l’écran ou sur le papier. Le haut-parleur lit l’étape à faire. Une mission ne
  demande que ce que vous avez (issue 74).
- **Le bilan de la caisse.** « Faire le bilan » dit ce qui est resté de côté dans les
  circuits essayés, quelle sorte de rail bloque les autres, et ce qui ne changerait rien
  d’avoir en plus (issue 78).
- **« Quelle est cette pièce ? »** Tapez la longueur d’un rail en centimètres,
  l’application dit lequel c’est et l’ajoute. Si aucun rail connu ne correspond, elle
  prévient de ne pas le mélanger aux autres. Pour les courbes, un gabarit s’imprime à
  taille réelle (issue 81).
- **Chaque pièce dit son nom.** On touche son dessin dans « Mes rails », sur la fiche ou
  dans « Décorer ». Sans voix française, ou son coupé, rien ne parle (issue 42).
- **« Jeu tranquille ».** Une case des Réglages cache les défis, la collection, les
  drapeaux « Monté » et les comptes. Rien n’est effacé, et la mission et le rangement
  restent proposés. « Chef de gare » garde ses étoiles (issue 43).
- **« Lecture confortable ».** Une case des Réglages met les écrans sur fond crème, en
  gris très foncé, avec des lettres et des lignes plus espacées (issue 88).
- **Un nom pour chaque circuit gardé.** « Renommer », sur sa carte et sa fiche : le nom
  le suit partout, jusque dans le lien et la copie de secours.
- **Une « vue douce » dans la locomotive.** L’escargot ralentit le train, garde
  l’horizon droit et élargit l’image, au casque aussi. Elle est allumée d’office si
  l’appareil demande « moins d’animations » (issue 45).
- **Des surprises dans le paysage en relief.** De temps en temps, un arc-en-ciel, un
  robot, un petit dinosaure ou un ours en pique-nique, là où on les voit en entier : ils
  sont plus rares sur un petit téléphone. Rien à gagner, aucun bruit, et rien si
  l’appareil demande « moins d’animations » (issue 89).

Rien de tout cela n’a encore été essayé sur un vrai téléphone, un vrai casque ou une vraie
imprimante.

#### Corrections

- **Un nom de caisse ou de circuit** venu d’un fichier ou d’un lien ne peut plus
  contenir de caractères invisibles (issue 983).
- **La feuille imprimée** ne coupe plus la liste ni le tableau entre deux pages, et
  n’écrit plus deux fois ce qui manque.
- **Sur la fiche d’un circuit**, « Les pièces à sortir » vient juste après les boutons ;
  les notes, les devinettes et le coloriage sont plus bas, sous « Pour jouer et
  comprendre ».

### Le moteur

#### Nouveautés

- Il propose plusieurs raccords différents pour fermer une voie, et compte les rails qui
  manquent.
- Il retourne un circuit en miroir, et dit sa portée, la durée de son tour et de combien
  le train a tourné.
- Il reconnaît un rail à sa longueur, et compare de grands circuits pour dire ce qui
  dort dans la caisse.
- Il trouve les endroits du circuit où envoyer le train, et trois phrases à dire pendant
  le montage.

#### Préparations techniques

- Contours des pièces, numéros du montage, mise en page des étiquettes, vue douce et
  surprises se calculent à part, chacun avec ses tests.
- La copie de secours emporte les deux nouvelles cases des Réglages ; une copie d’avant
  se lit toujours. Le rangement en cours reste sur l’appareil.

## 1.15.0 — 30 décembre 2026

### L’application

#### Nouveautés

- **De la vie autour des gares.** Dans « Chef de gare », chaque gare a son petit monde :
  un moulin qui tourne, des canards sur une mare où l’eau fait des ronds, des vaches ou
  des moutons qui broutent. Quand un train s’arrête à quai, on le salue : les bêtes sautent,
  le moulin s’emballe, les canards filent. On peut aussi les toucher du doigt. Rien ne passe
  devant les rails, les quais ni les aiguillages. Sur vos propres circuits, le moulin, la
  mare et la ferme de la fiche s’animent enfin ; une gare où rien ne vit reçoit un coin à
  elle, s’il y a la place, jamais sur ce que vous avez posé. Avec « moins d’animations »,
  ou « Le train tressaute » arrêté dans « Au calme », tout est là, immobile. Les bêtes ne
  font pas de bruit. Pas encore essayé sur un vrai téléphone.

#### Corrections

- **« Chef de gare » ne se fige plus quand le temps change.** Au premier soleil
  couchant, l’image restait arrêtée une à plusieurs secondes : les lampes sont
  maintenant prêtes dès l’ouverture du niveau. La toute première ouverture sur un
  appareil demande donc un peu plus longtemps.
- **« Chef de gare » est plus fluide, avec exactement les mêmes images.** Les ombres et
  les reflets de l’eau ne se redessinent que lorsqu’il le faut.
- **La qualité de l’image ne baisse plus à tort** quand le navigateur ralentit une page
  cachée derrière une autre fenêtre.

## 1.14.0 — 30 décembre 2026

### L’application

#### Nouveautés

- **Plusieurs caisses.** En haut de « Mes rails », on donne un nom à sa caisse et on
  en ajoute d’autres ; un menu passe de l’une à l’autre. Chacune garde ses rails, ses
  trains et son « Annuler ». Les circuits gardés, le montage en cours, la pièce et les
  réglages servent à toutes ; les idées se cherchent de nouveau, et « Je veux… » repart
  de zéro. Supprimer une caisse demande d’abord, et se rattrape tant qu’on reste sur
  l’écran. Avec une seule caisse, il n’y a qu’une ligne de plus. Un nom tapé et pas
  encore enregistré l’est avant d’ouvrir une autre caisse. Le comptage par photos nomme
  la caisse qu’il va changer.
- **« Envoyer ma caisse ».** Un lien et un code à viser, en bas de « Mes rails ». Le lien
  ne contient pas le nom de la caisse. À l’arrivée, on remplace sa caisse, ou on en fait
  une de plus. Pas encore essayé avec l’appareil photo d’un vrai téléphone.
- **Toutes les caisses dans la copie de secours**, et le nom de celle qui est ouverte dans
  le nom du fichier. Une ancienne copie se reprend toujours : elle n’a qu’une caisse, et
  l’écran le dit avant qu’elle remplace les vôtres.

#### Corrections

- Un lien de caisse ouvert quand on était en bas de « Mes rails » montrait ses réponses
  sans sa question : on voit les deux ; et si le texte agrandi ne laisse pas la place, la
  question d’abord.

### Le moteur

#### Préparations

- Les caisses de deux fenêtres ouvertes se réunissent une par une : en changer une ici ne
  perd pas celle qu’on vient d’ajouter là. Une version plus ancienne de l’application lit
  la caisse ouverte ; si elle réécrit la sauvegarde, les autres caisses se retrouvent.
  Une copie à plusieurs caisses, elle, lui demande de se mettre à jour.
- Si la sauvegarde se perd ou s’abîme, les autres caisses reviennent d’un double gardé à
  côté. Les rails de celle qui était ouverte ne reviennent pas, et l’écran le dit.

## 1.13.0 — 30 décembre 2026

### L’application

#### Nouveautés

- **Déplacer un meuble sans glisser.** Dans « Ma pièce », on touche un meuble, puis
  l’endroit où il va : il s’y pose, contre le mur si l’on touche tout au bord. Une phrase
  dit à chaque fois quoi toucher ensuite. « Défaire » le ramène, même après l’avoir un peu
  poussé, et les meubles retirés reviennent aussi, l’un après l’autre. Au téléphone, la
  phrase et « Défaire » sont au-dessus du plan, en vue dès qu’il l’est. Faire défiler la
  page ne bouge pas le meuble, un doigt qui tremble non plus. Le glisser et les flèches du
  clavier marchent toujours.
- **« Appuis lents », pour une main qui touche deux fois sans le vouloir.** Dans Réglages,
  « Au calme », cette case fait ignorer un second appui au même endroit pendant un peu plus
  d’une seconde, dans toute l’application et dans le jeu : l’aiguillage ne revient pas,
  « Demi-tour », « Nuit » et « Son » ne se défont pas, un coffret ne s’ajoute pas deux fois,
  « Vider la caisse » et « Recommencer » attendent un second appui posé, et une case à
  cocher, celle-ci comprise, ne se décoche pas aussitôt. Les « + » et « − »
  des comptes et le klaxon répondent toujours. La case part avec la copie de secours. Sans
  elle, rien ne change. Pas encore essayé sur un vrai téléphone.

### Le moteur

#### Préparations

- Un meuble sait se ranger autour du point touché, sans traverser un mur.

## 1.12.0 — 30 décembre 2026

### L’application

#### Nouveautés

- **« Surprends-moi ».** Dans « Idées », sous le premier circuit, un gros bouton
  ouvre tout de suite un circuit faisable avec la caisse, le train en marche. Tant
  qu’il en reste, c’est un circuit jamais montré. Il suit « Je veux… », la pièce
  dessinée et les circuits écartés.
- **« Le circuit du jour ».** À côté, un circuit qui reste le même toute la journée
  pour une même caisse et une même pièce, et change le lendemain. Si vous l’écartez,
  un autre prend sa place. Quand il n’en reste que deux, ils alternent.
- **« Combien de rails ? »** Dans « Je veux… », deux gros boutons, moins et plus,
  choisissent la taille du circuit. L’écart accepté est écrit : « environ 30 rails,
  de 27 à 33 », sans dépasser les rails de la caisse, ni 600. Quand rien n’est trouvé,
  l’écran dit le nombre le plus proche trouvé et le propose d’un appui ; un autre
  bouton cherche encore.

### Le moteur

#### Nouveautés

- **Chercher un circuit d’une taille donnée**, d’un rond de 8 rails à presque toute
  une caisse de 500 pièces. Dans une petite pièce, la recherche essaie beaucoup plus
  de formes avant de répondre qu’elle n’a rien trouvé.

## 1.11.0 — 30 décembre 2026

### L’application

#### Nouveautés

- **Annuler et refaire dans l’atelier.** Deux boutons à côté du plan reviennent
  sur chaque geste, autant de fois qu’on veut : une pièce posée ou retirée, un
  rail changé au milieu, « Finir tout seul », « Tout effacer ». Le message du
  haut dit ce qui vient d’être annulé ou refait. Au clavier : Ctrl+Z et Ctrl+Y
  (Cmd+Z et Cmd+Maj+Z sur Mac). On ne revient jamais sur les gestes d’un autre
  circuit ; recharger la page oublie les gestes, mais garde le circuit. « Retirer la
  dernière pièce » reste, avec un signe moins : la flèche est pour « Annuler ».

### Le moteur

#### Préparations techniques

- L’histoire des gestes ne retient que ce que chacun a changé, pas le circuit
  entier : elle reste légère même avec 600 pièces, et n’est pas écrite sur l’appareil.

## 1.10.0 — 30 décembre 2026

### L’application

#### Préparations

- **La nouvelle vue en relief, encore en chantier, se conduit et s’écoute.** La petite
  carte montre où roule le train. « Pupitre » met le compteur et la manette à la place
  des trois boutons. « Clochettes » ouvre la partition : le train joue l’air en roulant,
  chaque note saute quand il la joue. Les clochettes elles-mêmes ne se voient pas encore
  le long de la voie. Le train s’entend, avec un bouton pour le faire taire et son
  klaxon. Pas encore essayé sur un vrai téléphone.
- **On compare plus facilement les deux vues en relief.** L’angle choisi dans l’une se
  retrouve dans l’autre. Téléphone couché, l’image et les deux boutons qui comparent
  tiennent ensemble dans l’écran.

#### Préparations techniques

- **La petite carte, la partition et le pupitre ne dépendent plus du moteur 3D** : un
  même parcours les vérifie dans les deux vues.

## 1.9.0 — 30 décembre 2026

### L’application

#### Nouveautés

- **Le croisement en Y, parmi les idées.** Avec les deux Y et de quoi faire deux
  boucles, « Le croisement » a sa carte dans « Idées » et sa fiche : on le garde,
  on l’envoie, on le voit en relief, le train change de côté dans les Y. Le guide
  fait poser les deux Y d’abord, puis une boucle, puis l’autre. « Croiser deux
  trains » y mène aussi. Le guide dit de quelle voie du Y part chaque boucle, à
  gauche ou à droite, et montre chaque Y dans le même sens que le plan.
  Pas encore monté en entier avec de vrais rails.
- **TchouTchou sur l’écran d’accueil.** En haut de « Mes rails » et de « Mes
  circuits », une ligne mène à la carte du bas : un bouton l’installe sur Android
  et sur ordinateur, quand le navigateur le permet. Sur iPhone et iPad, les deux
  gestes à faire sont montrés en images ; l’icône y ouvre une caisse à part, et si
  la vôtre est remplie, on vous dit d’abord d’en faire une copie de secours. Avec
  Safari sur Mac, Réglages indique « Ajouter au Dock ». « Pas maintenant » suffit
  pour ne plus le voir : le chemin reste dans Réglages, qui dit comment retrouver
  le bouton. Pas encore essayé sur un vrai téléphone.
- **« Prêt sans réseau ».** Un petit mot, une seule fois, quand tout est gardé
  sur l’appareil : on peut couper Internet et rouvrir l’application. Il se pose
  sans couvrir de bouton, et revient s’il n’a pas eu le temps d’être lu. Réglages
  dit à tout moment si c’est prêt. Si le navigateur a fait le ménage, rouvrir
  TchouTchou avec du réseau suffit à tout remettre.
- **Une vraie fête à la victoire.** Dans « Chef de gare », la locomotive a un visage.
  Quand la mission est réussie, il sourit en grand : le train donne un coup de klaxon,
  fait un tour d’honneur et revient à sa gare, pendant que les voyageurs arrivés sautent
  sur leur quai. La carte « Bravo ! » se range à côté et ne cache rien ; on peut
  continuer ou rejouer sans attendre la fin. Les confettis s’arrêtent avec elle. Avec
  « moins d’animations », la fête est une image immobile ; avec « Le train tressaute »
  arrêté dans « Au calme », le train ne fait pas de tour et personne ne saute. Pas
  encore essayé sur un vrai téléphone.
- **Jouer à deux : à qui le tour ?** Dans « Chef de gare », la carte « Bravo ! »
  montre l’animal de celui qui vient de jouer. À côté de « Rejouer », on touche
  l’animal d’un autre joueur : il refait le même niveau, et ses étoiles vont à lui.
  La première fois, un bouton « + » montre tous les animaux : chacun choisit le sien.
  Le niveau qu’on a reçu ainsi reste ouvert dans son menu, même sans l’avoir réussi.
- **Le guide de montage se lit à voix haute.** Un gros haut-parleur jaune, en haut du
  guide, dit la pièce à poser : « La grande courbe. Le train tourne à gauche. » Une fois
  allumé, il lit seul chaque étape (« Encore une grande courbe, à gauche. », « La dernière ! »),
  l’échange proposé, le bilan et le bravo. On le touche de nouveau ou on quitte le guide :
  il se tait. On change d’application : il se tait aussi, et redit l’étape au retour. Il est
  éteint au départ, suit « Les voix » de « Au calme » et le bouton « Son ». La voix est celle
  de l’appareil, rien n’est envoyé : sans voix française à lui, pas de haut-parleur. Pas
  encore essayé sur un vrai téléphone.
- **« Mon circuit », en haut du menu du jeu.** Le dernier circuit gardé où le train
  peut rouler s’y montre en dessin : on le touche, on le pilote.
- **Un circuit qui fait le tour de la table.** Quand un meuble laisse assez de
  place et que la caisse a assez de rails, l’une des idées en fait le tour, et sa
  carte le dit. Le coffret de 50 suffit pour une table de 120 × 60 cm, pas pour une
  de 120 × 80 cm.
- **« Ma pièce » en couleurs.** Un parquet dont chaque carreau fait 50 cm, une
  couleur par sorte de meuble, le circuit posé sur du feutre vert avec son petit
  train. Le plan de la pièce est deux fois plus grand sur les cartes d’idées.
- **De la fiche d’un circuit à « Ma pièce ».** « Modifier ma pièce » est sous le
  plan de la pièce ; on revient ensuite au même circuit.
- « Décorer » dit quand des arbres, des vaches ou la gare attendent faute de place, et
  un bouton permet de les oublier.
- Voix allumée dans le guide de montage, toucher la consigne la fait redire.
- Réglages : après avoir enregistré la clé, un bouton ramène à « Demander à Claude », là
  où vous en étiez.
- Réglages : « Sans réseau » dit la place que l’application prend sur l’appareil.
- Copie de secours : avant de remplacer ce qu’il y a sur l’appareil, un bouton propose
  d’en enregistrer une copie.
- **À quai dans la locomotive, téléphone debout, on voit le train et plus seulement sa
  locomotive.** Le regard recule davantage pendant que les voyageurs montent.
- « Chef de gare » : une table encore fermée répond quand on la touche ; elle dit, aussi
  à voix haute, quel niveau réussir d’abord.
- Jeu libre : un circuit qui ne se joue pas se reconnaît dans la liste avant qu’on le
  touche ; touché, il dit pourquoi, juste sous son bouton et à voix haute.
- Jeu : sur ordinateur, les touches du clavier sont annoncées, au menu et au survol des
  boutons.

#### Préparations

- **La nouvelle vue en relief, encore en chantier, se manie et vit sa journée.** Deux
  doigts approchent le circuit et le déplacent (à la souris : le bouton droit), sans
  jamais le perdre. Un bouton fait tomber la nuit et revenir le jour, le train continue
  sa route. À la gare, on voit combien de voyageurs sont montés et combien de tours sont
  faits ; « Gare », ou un doigt sur la gare, y envoie le train, qui s’arrête tout seul.
  Le circuit est sorti de l’image ? « Tout voir » le ramène, et « Gare » aussi.
  Pas encore essayé sur un vrai téléphone.
- **La nouvelle vue en relief, encore en chantier, montre votre train.** La
  locomotive choisie et les wagons et voitures comptés roulent sur la voie, montent
  les rampes et penchent dans les courbes. Un levier les arrête ou les lance. Le
  passage à niveau, la clochette, le pont à arcs, la plaque tournante et les
  aiguillages y sont aussi. Pour la voir : Réglages, « Comparer avec la nouvelle
  vue ». Pas encore essayée sur un vrai téléphone.
- **Elle montre aussi le paysage et les jouets.** Gare et voyageurs, ferme, moulin,
  étang, maisons, grue, bus, promeneurs, collines, ballon et avion, et tout ce que
  l’enfant a posé lui-même. On touche les bêtes, sa vache aussi, le moulin ou
  l’étang : ils répondent, avec leur bruit. Les voyageurs montent quand le train s’arrête devant
  eux. La nuit, les fenêtres s’allument. Il y manque encore le bruit du train, le
  bouton « Gare », le jour et la nuit au doigt, et les clochettes de couleur.

#### Corrections

- **« Ma pièce » ne prend plus la place d’un autre écran.** Ouverte depuis un circuit
  pas encore gardé des défis, de la collection, des rêves ou de « Croiser deux trains »,
  puis la page rechargée : on retrouve cet écran, avec son bon titre.
- **Gros texte : le titre d’une fiche** ne se coupe plus au milieu d’un mot comme « croisement ».
- **« Mes rails » garde sa place.** En revenant de « Croiser deux trains » ou de
  « Circuits de rêve », on retrouve le bouton qu’on avait touché, pas le haut de la page.
- **Une page rechargée reste où l’on était** : « Croiser deux trains », « Circuits de
  rêve », les défis et la collection ne renvoient plus aux idées.
- **On retrouve « Ma pièce ».** Recharger la page n’en fait plus sortir.
- **Le circuit est dessiné dans le même sens partout.** S’il faut le tourner pour
  qu’il tienne dans la pièce, la carte, la fiche, le guide et la feuille imprimée
  le montrent tourné aussi. Un rail échangé en plein montage ne le fait plus
  pivoter s’il tient encore ainsi. L’atelier et « Décorer » gardent le sens des rails.
- **Deux meubles qui se recouvrent se voient.** Le plan hachure l’endroit et un
  message le dit. Un double appui n’ajoute plus deux meubles, et deux « Autre »
  portent leur numéro sur le plan.
- **Régler un meuble en le regardant.** Ses mesures sont juste sous le plan, qui
  reste en vue sur un écran assez haut, avec un texte de taille ordinaire. Une
  mesure fausse est nommée : « Largeur » ou « Longueur ».
- **Les petits meubles s’attrapent mieux**, surtout téléphone couché : au moins
  48 pixels à toucher, et c’est le meuble sous le doigt qui bouge, pas son voisin.
- **« Ma pièce » avec un très gros texte** ne sort plus de l’écran.
- **Le deuxième circuit reste sur la fiche** après un passage par « Ma pièce » sans
  rien y changer.
- **Des mots plus simples dans « Ma pièce »** : plus de vouvoiement, et « pièce »
  n’y veut dire que la salle.
- **La vache posée par l’enfant répond au doigt.** Dans « En relief », on la touche :
  elle saute et meugle, comme celles de la ferme.
- **Les ailes du moulin montrent leur bâton de bois de dos aussi,** au lieu d’un
  pointillé sombre.
- **Le jeu attend l’enfant.** Le train gris ne part plus dès l’ouverture du
  niveau, mais au premier geste : un aiguillage ou une commande du train. Le temps,
  lui, part avec le train de l’enfant. D’ici là, l’écran dit « À toi ! » et
  « Doucement » clignote ; au niveau 4, c’est d’abord l’aiguillage à toucher.
- **Un petit doigt qui tape deux fois ne lance plus la partie qui s’ouvre.** Pendant
  une seconde, le jeu et son menu n’entendent pas le second appui.
- **Une partie moins bonne n’efface rien, et la carte le dit.** Elle rappelle
  « Ton record : ★★★ » quand on avait fait mieux.
- **Au clavier et au lecteur d’écran, on ne perd plus sa place.** En ouvrant un
  circuit ou le guide de montage, en arrivant au bout du guide ou en le quittant,
  on se retrouve sur le titre de l’écran au lieu de repartir du haut de la page.
  En revenant aux idées, on retrouve la carte qu’on avait ouverte. Pendant le
  guide, l’onglet du navigateur dit « Montage ». Pas encore essayé avec un vrai
  lecteur d’écran.
- **« D’autres idées » mène aux nouvelles idées.** Au clavier, on arrive droit sur
  la première carte du nouveau lot.
- **Dans « Mes rails », « + » et « − » disent le nouveau nombre** au lecteur
  d’écran : « Grande courbe : 9 », une seule fois quand on appuie plusieurs fois
  de suite. Les trains aussi.
- **Guide de montage : l’échange proposé reste à lire.** Après « Je ne la trouve
  pas », un enfant qui tapote ne passe plus le rail sans le vouloir : « Passer ce
  rail » attend une seconde.
- **Au dernier rail, un appui de trop ne fait plus quitter le guide avant la fête.**
- **Des trains mieux dessinés, en relief et dans « Mon circuit ».** La bielle de la
  locomotive à vapeur suit ses roues, et les petites roues ne glissent plus. La nuit,
  les pare-brise restent sombres. À l’arrière, les phares blancs laissent la place à
  des feux éteints : on voit dans quel sens va le train. La locomotive de marchandises
  passe au vert sapin et se détache du pré.
- **Dans la locomotive, on voit mieux la voie.** À la vapeur, la chaudière en cache
  moins. Au klaxon, l’œil ne passe plus au travers du toit.
- **« Changer de train »** remplace « Changer de locomotive » : un tram-train n’en est
  pas une. L’avertisseur des marchandises s’appelle « Grosse corne ».
- **Choisir son train ne cache plus la moitié de la vue** sur un téléphone debout : deux
  rangées de quatre au lieu de trois, ou une seule rangée qui défile s’il est étroit.
  Les noms y sont un peu plus gros, et les boutons mieux séparés.
- **Le petit train du plan a autant de véhicules que celui du relief** : seul si l’on n’a
  compté qu’une locomotive, quatre caisses pour le tram-train.
- **Fiche d’un circuit : « Monter ce circuit » et « Piloter dans le jeu » se voient
  dès l’ouverture,** au-dessus de l’image, sur tous les écrans et dans les trois
  vues. Le nombre de rails et la place au sol passent sous l’image.
- **« Un deuxième circuit avec le reste » ne fait plus perdre le premier.** Un bouton
  « Retour au premier circuit » y ramène, avec ses rails échangés, et le deuxième
  y est toujours, même en venant de « Ma collection ».
- **« Mes circuits » : les comptes disent ce qu’on voit.** Un circuit qu’on vient de
  ne plus garder est annoncé « 1 retiré », au lieu de « Déjà montés (0) ».
- **« Mes circuits », boîte bien remplie : « À monter » et « Déjà montés » s’atteignent
  d’un appui,** leurs titres se voient mieux, et toucher un cœur répond tout de suite,
  même avec 200 circuits.
- **« Mes circuits » avec un texte agrandi : rien n’est plus coupé.** Les cartes passent
  l’une sous l’autre quand deux ne tiennent plus côte à côte.
- **« Envoyer ce circuit sur un autre appareil » a l’air d’un bouton,** et le code à
  viser vient à l’écran quand on le touche.
- « Modifier ce circuit » alors qu’un autre est en cours : la question s’ouvre entière à
  l’écran, prête sur « Continuer le mien ».
- La marque « Monté aujourd’hui » n’a plus le bord d’un bouton.
- La fiche et « Mes circuits » comptent les tunnels à sortir, comme la carte des idées.
  Plus de tunnels posés que dans la caisse : le tableau « Ce qui reste » dit combien il
  en manque.
- « Je veux… » : le premier choix ne fait plus descendre les boutons sous le doigt, et
  un rayon ouvert garde un titre court.
- Ne plus garder un circuit déjà monté laisse sa carte à sa place dans les idées.
- Après un défi gardé, un deuxième « retour » ramène à l’écran d’où l’on était parti.
- « Ma pièce » s’ouvre sur son titre même après une pièce effacée, sans trait au milieu
  d’une page courte, et ses deux-points ne passent plus seuls à la ligne.
- « Imprimer » rappelle que le tableau sortira aussi quand on l’a coché.
- L’arbre des listes de pièces est le même que sur le plan, et se voit mieux sur le
  vert.
- Circuits de rêve : la taille s’écrit comme ailleurs, et un rêve déjà gardé le dit.
- Un lien de circuit abîmé le dit dans l’alignement de la page.
- Au clavier, on voit en entier le contour du plan choisi sur une carte.
- Compter par photo : une réponse illisible dit que l’analyse a pu être comptée sur le
  compte.
- Atelier : « Le bout arrive de travers » dit maintenant quoi faire ; « Reprendre mon
  circuit » a son propre dessin ; une note rappelle qu’on touche un rail du plan pour le
  changer ; les pièces éteintes se voient mieux.
- Atelier : quand la boucle se ferme, un second appui un peu lent ne retire plus la
  dernière pièce.
- Page imprimée : le nom du circuit de l’atelier y est, et ni la phrase d’état ni la
  question « un circuit est déjà en cours ».
- Guide de montage : sur les plus petits téléphones, « Je ne la trouve pas » et le bilan
  tiennent à l’écran, et « C’est noté » cache moins le plan.
- Guide de montage : toucher deux fois « Revenir d’une pièce » ne recule que d’une
  pièce ; appuyer encore et encore recule toujours.
- Fin du guide : sur tablette, la fête ne fait plus descendre les boutons, qui ont la
  largeur de son cadre ; la voix dit le bravo en entier.
- « Enlever le drapeau » dit d’avance combien de montages partent avec lui ; ce bouton
  et « Annuler » sont plus grands, et au clavier on ne perd plus sa place.
- Demander à Claude : les conseils reçus et payés restent là quand la page se recharge,
  tant que l’onglet est ouvert et que la caisse n’a pas changé.
- Compter avec des photos : sans réseau, l’application le dit tout de suite, avant de
  parler de payer. Et elle n’écrit « chez Anthropic » qu’une fois les photos parties.
- Compter avec des photos : une photo qui ne se lit pas est désignée, les remarques se
  lisent photo par photo, et un seul bouton sert à réessayer.
- Compter avec des photos : quand le compte n’a pas accès au modèle, ou quand la demande
  est refusée, le message ne dit plus que la clé est mauvaise ni qu’une mise à jour
  suffira.
- L’avis « une analyse était en cours » reste jusqu’à « Compris », même si la page se
  recharge deux fois ; il ne revient pas après un comptage versé ou oublié.
- Réglages : décocher « Se souvenir de la clé » la retire aussitôt de l’appareil, et le
  risque se lit avant de cocher, puis en grand. Pendant qu’on tape une autre clé, la
  case ne touche plus à celle déjà gardée.
- « Mes circuits » et les idées comptent les tunnels posés à la main, comme la fiche.
- Réglages : si deux mesures sont fausses, les deux sont dites ensemble.
- Réglages : un seul bouton rouge à la fois, et les liens ont la couleur de
  l’application.
- Crédits des sons : chaque lien dit où il mène au lieu d’afficher un nom de fichier.
- Mes rails : l’annulation retrouvée plusieurs jours après dit « Dernier changement »,
  plus « vient de changer ».
- Mes rails : coller « Rails : 12 » dans un nombre donne 12. Les trois véhicules
  tiennent sur une ligne sur un grand écran.
- À sortir de la caisse : les pièces sont dans le même ordre que dans « Mes rails ».
- Petits écrans : le nombre à taper reste visible dans « Demander à Claude », et l’avis
  de sauvegarde abîmée prend moins de place.
- Mémoire pleine : un réglage du train qui ne s’enregistre pas est signalé, lui aussi.
- Sauvegarde abîmée : quand la place manque pour des décors, l’application n’annonce
  plus qu’elle les a ajoutés.
- **Le carillon de gare sonne aussi quand un petit doigt appuie deux fois sur « Arrêt
  ».** Le second appui le faisait taire.
- **Tout « Coupé » dans « Au calme » : en relief, le bouton « Son » est éteint.** Le
  toucher dit où remettre le son.
- **La vache et les canards ne crient plus plusieurs fois à la fois** quand on les
  touche sans arrêt : ils sautent toujours, leur cri finit avant de recommencer.
- **Le sifflet de secours de la vapeur, sans réseau, dure jusqu’au bout.** Il s’arrêtait
  net, à un moment différent à chaque fois.
- **Page défilée ou téléphone en veille, le carillon et les voyageurs ne sonnent plus en
  retard au retour.**
- **Téléphone couché, on sort du mode casque ou de la caméra sur la vue en grand**, et
  plus sur un bandeau.
- **Train en route, le mode casque se quitte en deux appuis**, comme le plein écran :
  glisser le téléphone dans le casque frôle ce bouton.
- **Très petit téléphone redressé pendant qu’on conduit : le levier et le klaxon
  reviennent à l’écran.**
- **Très petit téléphone couché : les clochettes ouvertes ne couvrent plus les boutons
  ronds**, on les referme par le même bouton.
- **Les noms des huit trains sont un peu plus grands** sur un téléphone debout et une
  fenêtre basse.
- Jeu : un aiguillage touché deux fois de suite ne revient plus à sa place, et il répond
  encore à l’enfant qui tapote.
- Jeu : « Demi-tour » à l’arrêt ne dit plus que le train repart, et le bouton du klaxon
  s’allume même sans le son.
- Jeu : le temps qu’il fait dit son nom quand on le change, le brouillard a un dessin
  bien visible, et « Recommencer » garde le temps choisi.
- Jeu : dans la cabine, après un demi-tour, on voit la voie et non l’intérieur du train
  ; couché ou sur ordinateur, la locomotive prend moins de place.
- Jeu : si l’appareil perd l’image, le jeu le dit et attend qu’elle revienne.
- En quittant le jeu, on retrouve sa place dans la liste et le bouton d’où l’on venait.
- Un lien de circuit ou de caisse ouvert pendant une partie se montre tout de suite.
- Jeu libre : les clochettes ont leur taille normale vues de près, et les voitures du
  train rapide ne se chevauchent plus sur un petit circuit.
- Jeu : un train raccroché de nuit garde ses lumières, et ce qui apparaît sous la pluie
  luit comme le reste.

#### Préparations techniques

- La liste des versions de la feuille de route (`docs/LOTS.md`) est complétée (#808).
- **Les décors et les jouets ne sont plus dessinés qu’une fois** : la même forme sert
  aux deux vues en relief et au jeu. Rien ne change dans la vue d’aujourd’hui ni dans
  le jeu : chaque objet a été comparé à celui d’avant.
- Les trains et les pièces particulières sont dessinés une seule fois, pour les
  deux vues en relief et pour « Mon circuit » dans le jeu ; les trains des niveaux
  gardent leur dessin.
- Des parcours de test au clavier et à deux joueurs, et les niveaux 7 et 8 réussis
  même après une longue attente.
- Le README dit ce qu’une demande à Anthropic porte en plus (navigateur, type
  d’appareil, adresse du site).
- Les commentaires des contrôles GitHub ne promettent plus quatre parts de même durée.
- Un son absent du site n’est plus redemandé chaque minute ; pendant un défi, page
  cachée, le son s’endort ; la carte graphique est rendue quand une vue en relief échoue
  ; la caméra demandée puis abandonnée se referme.
- L’application se télécharge un peu plus légèrement pour marcher sans réseau : environ
  50 fichiers vides ou inutiles en moins.
- Avant de publier, la chaîne vérifie mieux qu’aucun contrôle n’a été oublié ou coupé
  trop tôt.
- De nouveaux essais automatiques gardent le plein écran, le retour du jeu vers son
  menu, une mesure de pièce à moitié effacée et le bouton « On l’a monté ! ».
- Deux copies du projet ne peuvent plus se tromper de version pendant les essais.
- Un essai automatique du jeu, qui échouait de temps en temps sans raison et bloquait la
  mise en ligne, attend maintenant le bon moment.

### Le moteur

#### Nouveautés

- **La recherche sait repasser deux fois sur les mêmes Y.** Chaque Y ne compte
  qu’une fois dans les pièces à sortir. Sans deux Y dans la caisse, les idées
  restent les mêmes.

#### Corrections

- **« Croiser deux trains » trouve ses boucles avec toutes les longueurs de rails
  essayées**, même quand les vôtres sont un peu plus longs ou plus courts.
- Un fichier de décors modifié à la main ne peut plus mettre un tunnel en haut d’un pont
  ni deux décors sur une même droite.
- Demander à Claude : quand la caisse n’a pas assez de pièces pour la demande, Claude
  l’apprend et peut le dire.

#### Préparations techniques

- Une boîte pleine de grands circuits répond plus vite : leurs formes ne se relisent
  qu’une fois, et en un seul passage.
- La collection ne se recalcule plus à chaque retour.
- Les remarques venues du service perdent tous leurs caractères invisibles ; la garde
  des décors abîmés a ses tests.
- De nouveaux essais automatiques gardent la composition des trains, les deux trains sur
  une même voie, leur vitesse, leurs couleurs et la pièce retenue sur l’appareil.

## 1.8.1 — 29 décembre 2026

### L’application

#### Préparations techniques

- **Le parcours « la liste rend sa place à la carte » attend que la place soit
  rendue** au lieu de la lire aussitôt : il échouait parfois à la mise en
  ligne, sur une machine chargée (#927).
- **Les parcours de test posent les données gardées d’une seule façon.** La
  même écriture, recopiée d’un fichier à l’autre, tient maintenant dans un
  fichier partagé, avec ses trois parcours. Rien ne change dans l’application.

## 1.8.0 — 29 décembre 2026

### L’application

#### Nouveautés

- **« Croiser deux trains », dans « Mes rails »** : deux Y emboîtés par leur bout
  étroit, une boucle de chaque côté, et deux trains qui passent chacun leur tour
  en changeant de voie. L’écran donne les rails à sortir, dans l’ordre, et dit
  ceux qui manquent. Le coffret de 50 rails y suffit. Pas encore monté en entier
  avec de vrais rails.
- **Changer un rail au milieu.** Dans l’atelier, on touche un rail du plan (ou
  « Changer un rail ») : la pièce suivante se pose juste après lui, et
  « Retirer ce rail » l’enlève, sans tout défaire depuis le bout. Sur un grand
  circuit, le plan s’approche du rail choisi. Une boucle qu’on vient de fermer
  se retouche de la même façon, même si un autre circuit attend d’être repris.
- **Un défi réussi se fête au carillon de gare.** Quatre notes de cloche, quand la
  boucle se ferme. Il se tait si le son du train est coupé, et suit « Les bruits du
  train » d’« Au calme ».

#### Préparations

- **La nouvelle vue en relief se compare à celle d’aujourd’hui.** Une case dans
  Réglages, décochée au départ, ajoute deux boutons à « En relief » : « Vue
  actuelle » et « Nouvelle vue ». La nouvelle, dessinée par le moteur du jeu, ne
  montre encore que la voie, le pont, les piliers et le tunnel : ni train, ni
  paysage. Sans la case, rien ne change. Pas encore essayée sur un vrai téléphone.

#### Corrections

- **Dans le jeu, votre circuit est le même que sur sa fiche.** « Piloter dans
  le jeu » et le jeu libre ne montraient que les rails, deux gares du jeu et un
  paysage au hasard. On y retrouve maintenant, aux mêmes places qu’en relief :
  la plaque tournante, les passages à niveau, les arcs de pont, les aiguillages,
  le pont et ses piliers, les tunnels, ce que vous avez posé (gare, arbres,
  animaux), le paysage et les jouets, les clochettes de votre mélodie, votre
  locomotive et les wagons de « Mes trains ». La gare du quartier Plage, propre
  au jeu, se met à l’écart de ce qui est posé. Sur un petit circuit, le train
  est dessiné plus petit pour garder tous ses wagons.
- **Le guide de montage donne au tunnel et aux piliers leur propre étape.** Ils
  se posent avant le rail, avec leur seule image ; le compteur en compte autant
  que de pièces à sortir, et « Je ne la trouve pas » peut les signaler.
- **Un second appui, même lent, sur « Pièce posée » ne compte plus deux
  pièces.** Le bouton s’éteint une seconde, le temps de poser le rail.
- Guide, texte très grand : la consigne passe sous l’image au lieu de sortir de
  l’écran.
- « On l’a monté ! » paraît éteint pendant la seconde où il ignore l’appui.
- « Je ne la trouve pas » est confirmé sur le moment : « C’est noté, on
  continue. » s’affiche quelques secondes sur le plan.
- Dans l’atelier, une voie revenue au-dessus du départ ne dit plus « Encore
  0 cm pour fermer la boucle » : elle dit de retirer des pièces, puis de
  redescendre.
- Quand deux voies se touchent, ou qu’un pilier gêne, les pièces à poser
  s’éteignent : « Retire la dernière pièce » reste vrai, au lieu de devenir
  faux à la pièce suivante.
- **Lien de caisse abîmé.** La question montre le contenu du lien pièce par
  pièce, prévient quand une partie ne se lit pas, et un lien entièrement
  illisible le dit au lieu de ne rien faire.
- Au clavier, le compteur arrivé à zéro garde la main dans « Mes rails », au
  lieu de renvoyer en haut de la page.
- Sans rails dans la caisse, le bouton du bas de « Mes rails » propose de voir
  des circuits d’essai, au lieu de rester éteint.
- La réserve sur le contenu des coffrets se lit avant leurs boutons, en une
  phrase courte.
- Mes trains : les trois cartes ont la même hauteur sur téléphone (« Wagon,
  marchandises », « Voiture, voyageurs »).
- **Demander à Claude :** quand aucun circuit n’est possible (caisse qui ne se
  ferme pas, pièce trop petite), l’envoi payant n’est plus proposé.
- **Demander à Claude :** « Arrêter » pendant l’attente, et « Mettre à jour »
  quand des conseils sont à l’écran, demandent un second appui.
- **Demander à Claude :** le lien vers les règles d’Anthropic se touche plus
  facilement, et « Demander » sans rien d’écrit dit quoi faire.
- **Prix des envois à Claude : plus de montant avancé sans mesure.** Aucun envoi
  réel n’a encore été facturé. « Demander à Claude » dit qu’une demande fait
  jusqu’à quatre échanges et peut, au pire, dépasser un dollar ; le comptage par
  photo dit que son prix n’est pas mesuré. Le prix exact se lit dans la console
  Anthropic.
- **Texte très grand, téléphone couché : en relief et au pupitre, les commandes
  ne se recouvrent plus.** Elles se règlent sur la hauteur de l’écran ; leur
  texte grandit alors moins que le reste, et « Glissez pour tourner autour »
  s’efface.
- **« Demander à Claude » : une page rechargée pendant l’attente le dit.** La
  réponse est perdue et la demande a pu être facturée : un avis en haut des
  idées le signale, et l’envie déjà écrite revient dans son champ. Elle n’est
  gardée que dans cet onglet, jusqu’à la demande suivante ou « Compris ».
- **« Je veux… » : quand la caisse ne permet plus toute la demande, l’écran le
  dit.** « J’ai ajusté « Je veux… » à vos rails : 2 tunnels au lieu de 5 ». Et une
  pièce ajoutée plus tard ne réveille plus une demande oubliée. Annuler le
  changement de caisse rend aussi la demande.
- **« Je veux… » : chaque rayon nomme ce que vous demandez,** « 2 droites longues,
  1 droite courte », au lieu de compter ensemble des pièces différentes. Les
  mini-droites et les Y disent avec quelle autre pièce ils se posent toujours.
- **« Je les ai » depuis la fiche d’un circuit : de retour dans « Idées », le
  message est sous les yeux,** avec « Annuler ce changement ». Il était tout en haut,
  hors de l’écran.
- **Recharger la page sur la fiche d’un circuit gardé y ramène,** celle d’un défi
  comprise, au lieu de revenir aux idées.
- **« Ce qui reste dans la caisse » : la gare et les arbres ne sont plus parmi les
  rails.** Ils ont leur partie, « Décor », en bas du tableau.
- **La gare et les arbres posés avec « Décorer » sont dans « Les pièces à
  sortir »,** à l’écran et sur la feuille, et dans « Il prend » : jamais plus que
  la caisse n’en a. Les vaches ne sont qu’un dessin.
- **Plus de tunnels posés que la caisse n’en a : la fiche dit combien il en
  manque.** Rien n’est enlevé du plan.
- **Des arbres sans place après de nouvelles mesures n’empêchent plus d’en poser
  d’autres.** « Il y en a déjà assez » ne compte que ce qui se voit, et la fiche
  dit ce qui n’est pas dessiné (la gare, les arbres, les vaches). Tout est gardé.
- **« Décorer » avec un lecteur d’écran : le plan dit ce qui est posé, où, et les
  places possibles** pour un tunnel ou un passage à niveau.
- **« Ajouter Lillabo 50 pièces » ajoute bien 50 rails**, au lieu de 30 : les très
  grandes droites, les petites et mini-droites et les quatre Y en font partie.
- **« Ajouter Lillabo lot de 10 rails » ajoute aussi ses deux Y**, soit 10 rails
  au lieu de 8. Si vous aviez déjà ajouté l’un de ces coffrets, votre caisse ne
  change pas : complétez-la dans « Mes rails ».
- **Voir dans ma pièce (Android) : quand le sol reste introuvable, l’écran dit
  quoi changer** au bout de quinze secondes, et un bouton « Quitter la caméra »
  ramène au circuit. Le bouton n’a pas encore été essayé sur un vrai téléphone.
- **Voir dans ma pièce : la consigne dit de basculer légèrement le
  téléphone vers le sol.** Tenu droit, il ne trouve rien.
- **Réglages ouverts dans deux fenêtres : enregistrer une mesure ne remet plus
  l’ancienne valeur d’une autre.** Seules les mesures retouchées attendent ; les
  autres suivent ce qui vient d’être enregistré ailleurs. Et une mesure au
  demi-millimètre n’est plus arrondie quand on en change une autre.
- **Une mesure refusée garde la raison du refus** quand on change d’écran et
  qu’on revient, jusqu’à ce qu’on y retouche. Elle se lit au-dessus des mesures :
  sur téléphone, elle restait cachée sous le menu.
- **« Imprimer aussi ce tableau » est retenu** d’une fiche à l’autre. Avec la
  pièce de la maison dessinée, la feuille reste unique.
- **Copie de secours : les décors posés sont comptés.** Avant de remplacer, la
  question dit combien il y en a sur l’appareil et dans la copie. Un appareil
  qui n’avait que des décors passait pour vide, et les perdait sans le dire.

#### Préparations techniques

- **Six personnes de plus pour essayer l’application avant chaque version** : un
  papa aveugle, un enfant qui a besoin de calme, un autre qui ne touche que d’un
  doigt, un frère et une sœur qui se partagent la tablette, une ludothécaire, et
  un papa aux rails d’occasion, souvent sans réseau. Elles sont inventées.

### Le moteur

#### Nouveautés

- **Faire le tour d’un meuble.** La recherche dessine exprès des boucles pour les
  meubles de la pièce, et sait poser un circuit autour de l’un d’eux.
- **Le croisement en Y** : dans un Y, le train ne va pas droit, il change de
  côté. Le moteur cherche dans la caisse les rails qui referment une boucle de
  chaque côté de deux Y, mini-droites comprises pour que tout s’emboîte, et ne
  laisse qu’un train à la fois sur les Y.

#### Préparations

- L’atelier sait poser et retirer un rail au milieu d’un circuit, et trouver
  celui qu’on touche sur le plan.

#### Corrections

- **« Le plus grand circuit possible » pose autant de rampes que demandé.** Il
  n’en plaçait jamais plus de quatre : en vouloir dix, avec vingt tunnels, ne
  donnait aucun circuit, même avec 209 rails. Les ponts en plus sont des bosses
  sur les lignes droites, là où elles laissent leur place aux tunnels. Pas
  encore monté avec de vrais rails.
- Le montage en cours retient si l’appui du pont est passé, et les appuis
  qu’on n’a pas trouvés.

#### Préparations techniques

- La mesure du volume des bruits du train porte sur un son continu, le même à
  chaque écoute : elle échouait sur une machine chargée et retenait la mise en ligne.
- **Le jeu et la nouvelle vue partagent le même socle 3D** : choix de la finesse
  selon l’appareil, pauses quand il peine, reprise à la bonne taille.
- **Les essais de la nouvelle vue attendent que tout soit dessiné** : ils
  échouaient parfois sans raison, et retenaient la mise en ligne.

## 1.7.0 — 28 décembre 2026

### L'application

#### Nouveautés

- **Des circuits de rêve, dans « Mes rails ».** Quatre grands circuits à
  regarder ensemble, et pour chacun ce qui manque à la caisse : « il ne manque
  que : 1 petit pont à arcs ». Le plus proche vient en tête. Deux d’entre eux
  emploient des pièces d’autres coffrets (ponts à arcs, plaque tournante,
  passage à niveau, clochette). Ni boutique, ni marque, ni rappel. Pas encore
  montés avec de vrais rails ; un circuit qui ne se refermerait pas avec vos
  mesures n’est pas montré.
- **« De près » : en relief, suivez le train d’un grand circuit.** À partir de
  4 m de côté, ce bouton approche la vue de la locomotive et la suit ; un second
  appui rend le circuit entier.

#### Corrections

- **Texte très grand : en relief et dans la locomotive, les commandes ne couvrent
  plus le compteur ni « Gare ».** L’image est plus haute, « Glissez pour tourner
  autour » s’efface, et téléphone couché « De près » se réduit à sa loupe.
- **Un long circuit ne paraît plus minuscule sur un téléphone debout.** À partir
  de 4 m, la vue en relief s’ouvre dans le sens qui remplit le mieux l’écran.
- **Jeu : sur petit téléphone à texte très grand, la carte « Bravo ! » garde ses
  trois boutons à l’écran.** Le bilan défile au-dessus d’eux.
- **Jeu : sur petit téléphone, la table est plus grande.** L’animal du joueur passe
  au-dessus de ses étoiles au lieu d’élargir le compte.
- **Menu du jeu : le cadenas ne cache plus la gare du haut des tables fermées.** Il
  prend la place des étoiles, sous le nom.
- **Menu du jeu : sur téléphone couché et grand écran, le chemin des niveaux est au
  milieu** au lieu de rester collé à gauche.
- **Au jeu, la carte « Bravo ! » tient à l’écran d’un petit téléphone avec un très
  grand texte.** « Rejouer » et « Retour » sont côte à côte. Sur un petit écran,
  son texte grandit moins que le reste.
- **Dans l’atelier, au clavier, le contour de « Retour » se voit en entier.**
- **Au bout du guide, le cadre reste jaune après « On l’a monté ! »,** et quand il
  manque des pièces il montre un grand « ? ».
- **Appareil qui n’enregistre pas : au clavier, « Compris » ramène là où l’on en
  était,** au lieu du haut de la page.
- **Sur petit téléphone, cet avertissement ne couvre plus la moitié de l’écran.**
- **Sur petit téléphone, « Annuler l’échange », « Il prend » et « Il reste »
  tiennent sur une ligne.**
- **« Décorer » redit sa réponse à un lecteur d’écran même quand elle ne change
  pas** (deux arbres de suite).
- **Dans un champ de nombre, les lettres ne s’affichent plus.**

### Le moteur

#### Corrections

- **« D’autres idées » ne redonne plus le même géant à peine retouché.** Le plus
  grand circuit prend d’autres silhouettes : en sapin, en escalier, ou une dent
  longue puis une courte, avec parfois moins de rails (jamais plus de 15 % de
  moins). Avec une petite caisse, ses deux ou trois dents se ressemblent encore.

## 1.6.0 — 28 décembre 2026

### L'application

#### Nouveautés

- **Décorer : déplacer et tourner ce qui est posé.** « Déplacer » : on touche un décor, puis sa nouvelle
  place (les flèches du clavier marchent aussi). « Tourner » : la vache pivote, la gare passe de l'autre
  côté de la voie. Plus besoin d'enlever pour reposer.

#### Corrections

- **Poste de conduite : la manette à la taille d’un doigt d’enfant.** Chaque
  cran fait au moins 60 px (ils en faisaient 34 à 48), et le frein est rouge
  même quand la poignée est ailleurs. Debout, l’image grandit et la page monte
  pour montrer toute la manette ; couché, les boutons ronds et la petite carte
  lui laissent la hauteur. Il n’y a plus de chevauchement avec la petite carte
  ou « Gare » sur les petits téléphones. Pendant qu’on choisit sa locomotive, la
  manette et le compteur s’effacent.
- **Après un échange de rails, plus de tunnel ni de passage sur un aiguillage.** Le décor se dessine sur la
  droite libre la plus proche ; ce qui est gardé ne change pas.
- **Un tunnel ou un passage qui ne trouve plus de droite est dit.** L'atelier l'annonce avant de garder le
  circuit retouché, et la fiche quand un échange de rails ne lui laisse pas de place.
- **« Reprendre une copie » relit une sauvegarde abîmée mise de côté.** Ce qui
  peut l’être s’ajoute à l’appareil sans rien retirer : la caisse garde le plus
  grand nombre de chaque pièce, les circuits gardés s’additionnent, et cela
  s’annule. Les fichiers des étoiles du jeu et du train ne se relisent pas.
- **Une sauvegarde abîmée mise de côté peut être effacée** dans les Réglages, en
  deux appuis, et l’effacement s’annule tant qu’on reste sur l’écran.
- **Les étoiles du jeu et les réglages du train abîmés sont aussi mis de côté**,
  airs des clochettes compris, avant d’être remplacés. Les Réglages les rendent
  dans un fichier.
- **Les sons reviennent avec le réseau.** Un bruit resté introuvable est
  redemandé dès que la connexion revient, au lieu d’attendre jusqu’à une minute.
- **Un son abîmé n’est plus retéléchargé sans fin.** Après trois arrivées
  illisibles, le bruit de remplacement reste, sans user le forfait.
- **« Gare » se souvient qu’on a insisté.** Passer par le plan pendant que le
  train glisse vers le quai ne fait plus repartir le train à l’appui suivant.
- **« Gare » allumé par le frein se reconnaît.** Il est vert pâle cerclé quand
  le train s’arrête devant le quai, et plein vert quand on a appuyé dessus.
- **La manette dit que le train va seul.** Au frein juste avant la gare, le
  poste de conduite montre que le train finit son arrêt tout seul.
- **Un seul véhicule ne fait plus « les trains ».** En vidant la caisse, l’écran
  dit « Le véhicule est parti aussi ».

### Le moteur

#### Préparations

- Une bête posée garde de combien on l'a tournée ; son regard suit le circuit quand on le tourne ou le
  retourne. Les décors déjà gardés se relisent sans changement.

#### Corrections

- **Le paysage ne se pose plus sur la voie qui s'écarte d'un aiguillage** : ni arbre, ni gare, ni moulin, ni
  tunnel.
- Une sauvegarde abîmée se relit : coupée en route, elle est refermée après sa
  dernière valeur entière, sans circuit ni nombre à moitié.
- **Un montage en cours ou un « Je veux… » abîmés sont aussi mis de côté**, avant
  que l’application n’écrive par-dessus, comme le reste de la sauvegarde.

## 1.5.0 — 28 décembre 2026

### L'application

#### Nouveautés

- **Chef de gare, bien plus beau.** La locomotive est une vraie machine à vapeur
  en jouet : chaudière cerclée de laiton, roues à rayons, bielles qui tournent,
  cabine à fenêtres, phare. Les wagons, les gares et les bonshommes sont
  détaillés. Autour : des collines boisées, de l’eau, de l’herbe et des fleurs.
  Dans la vue « Dans la cabine », on se penche à la fenêtre : la chaudière est
  sur le côté et la voie qui vient se voit. D’en haut, la locomotive tient
  entière dans l’image.
- **Le temps qu’il fait se choisit** (un bouton de plus à côté de « Vue »,
  ou la touche M) : beau temps, soleil couchant, nuit avec phare et fenêtres allumées, pluie,
  neige, brouillard. Le choix est gardé sur l’appareil. Avec « réduire les
  animations », rien ne tombe et rien ne bouge en plus du train. Au soleil
  couchant, la nuit et sous la pluie, les rails et les trains vus d’en haut
  s’éclairent un peu, pour ne pas se fondre dans le sol. Sur un téléphone
  étroit, les gares du haut peuvent se réduire à leur forme et leur nombre, pour
  que la table garde sa hauteur.
- **Le jeu s’ajuste à l’appareil.** Sur un téléphone ou une machine modeste, il
  retire d’abord les effets les plus lourds et arrondit moins les formes. Quand
  chaque image lui coûte cher, il en dessine moins souvent, pour que les boutons
  répondent encore. Le téléchargement du jeu grossit
  d’environ 140 Ko (compressé).

#### Corrections

- **Chef de gare : revenir à la vue d’en haut cadre à nouveau toute la table.**
  Après la vue dans la cabine, on restait collé au train.

#### Préparations techniques

- Hors ligne, le moteur du jeu reste gardé sur l’appareil : le cache accepte
  maintenant des fichiers jusqu’à 3 Mo, et les effets écrits pour WebGPU, qui ne
  serviraient jamais, n’y entrent pas.

## 1.4.0 — 28 décembre 2026

### L'application

#### Nouveautés

- **Demander à Claude.** En bas des idées, un parent écrit son envie (« un pont,
  dans 2 m sur 1 m 50 ») : Claude cherche avec les rails de la caisse et
  propose jusqu'à trois circuits, tous réellement montables. Il faut sa clé
  Anthropic, et le même nombre à taper que pour le comptage. Pas encore essayé
  avec le vrai service.
- **Une nouvelle version s'annonce** par un bandeau « Mettre à jour » ; rien ne
  se recharge tant qu'on n'a pas touché. Si un envoi à Claude devient impossible
  parce que la version a changé, le bandeau le propose même avec des photos
  choisies, et dit qu'elles seront à reprendre. **Pour passer à la 1.4.0**
  depuis une application déjà installée, fermez-la complètement, puis
  rouvrez-la : le bandeau n'apparaîtra qu'aux versions suivantes.
- **« Quoi de neuf »** : après une mise à jour, les nouveautés se montrent une
  fois.

#### Corrections

- Une mise à jour ne recharge plus l'application en plein comptage par photo,
  au risque de perdre les photos.

#### Préparations techniques

- Contrôle de la distribution en application installable
  (`scripts/verifier-pwa.mjs`), agents `pwa` et `gardien-ia`, skills
  `verifier-pwa`, `audit-lot` et `release`.

### Le moteur

#### Préparations techniques

- Le parcours « Qui joue ? » à l’arrivée tolère un écart de mesure d’un point, qui bloquait la mise à jour de Playwright (#756).

## 1.3.0 — 28 décembre 2026

### L'application

#### Nouveautés

- **L'atelier pose toutes les pièces de la caisse.** Sous « Autres rails » : la
  très grande droite, les petites droites, les aiguillages, les Y, le passage à
  niveau, la clochette, les deux ponts à arcs et la plaque tournante. Les Y et
  les mini-droites se posent et se retirent à deux. En haut d'un pont, seules la
  droite longue et la droite courte vont ; une pièce spéciale ne va ni contre une
  rampe ni trop près d'une autre voie. « Finir tout seul » s'en sert quand les
  rails de base ne suffisent pas. Pas encore monté avec de vrais rails.

#### Corrections

- **« Modifier ce circuit » garde les pièces spéciales.** Elles ne deviennent
  plus des droites ordinaires : avec le grand pont, la boucle s'ouvrait parfois
  de près de 3 cm.
- **« Le plus grand circuit possible » emploie enfin une caisse de 500 rails.**
  Il s’arrêtait à 400 pièces. Un circuit peut maintenant en porter 600, partout :
  idées, atelier, favoris, montage et lien partagé. Sans pièce dessinée, le
  géant peut atteindre 7 m de côté quand il y gagne des rails ; dessinez votre
  pièce pour qu’il y tienne.
- **« Mes rails » ne défile plus de côté avec un texte très grand sur petit
  téléphone,** et « Idées » y répond au doigt : la page trop large envoyait
  l’appui sur « Chercher des circuits ».
- **Atelier, texte très grand sur grand écran : « clochette » ne se coupe plus
  au milieu.**

#### Préparations techniques

- Les mises à jour des briques logicielles sont proposées chaque lundi,
  regroupées, au lieu d'attendre qu'on y pense. Celles des paquets npm sont
  adoptées toutes seules quand toutes les vérifications sont vertes.

### Le moteur

#### Corrections

- Le plafond d’un circuit passe de 400 à 600 pièces. Au-delà de 400 rails dans la
  caisse, le géant essaie aussi des formes plus ramassées, pour ne pas en
  employer moins qu’avant dans une pièce donnée.
- Les mini-droites d’un circuit pris à l’envers s’échangent : deux creux puis
  deux boutons, jamais bouton contre bouton. Les étoiles, les circuits déjà vus
  et les circuits gardés se relisent sans rien perdre.
- **Un Y seul ne compte plus parmi les rails des idées.** Il ne peut servir
  qu’avec son partenaire : l’écran continue de dire pourquoi il reste dans la
  caisse, et « Mes rails » le compte toujours.
- **« Je ne l’ai pas » est proposé sur les deux Y.** Ils s’échangent ensemble :
  le bouton manquait sur le Y à un bouton.
- **Texte très grossi sur petit téléphone : les idées et la fiche ne défilent
  plus de côté.** Les cartes, les boutons, la vue en relief et « Ce qui reste
  dans la caisse », empilé rail par rail, tiennent dans la largeur. Au texte
  ordinaire, rien ne change.
- **Une copie qui n’a que des étoiles du jeu le dit sans se contredire.** Plus
  de « que des mesures » suivi de « les étoiles sont avec ».
- **La vue en relief n’annule plus un réglage « Au calme » fait dans un autre
  onglet.**
- **Après un échange de rails, « Mes circuits » compte comme la fiche** tant que
  le montage est en route, et la carte montre les rails échangés.
- **« On l’a monté ! » ne fait plus passer un second train** sur la fiche quand
  le petit train du plan roule déjà.
- **Sans ce second train, le drapeau de la fête se plante au milieu,** au lieu de
  laisser un vide à sa droite.
- **Crédits des sons : toucher un lien ne déborde plus sur le texte voisin.** Le
  lien a sa propre ligne.
- **La vache brune a la tête brune, et la vache posée en relief est bien plus
  grosse :** on la voit sur un téléphone.

#### Préparations techniques

- Les tests de la variété des idées ne dépassent plus leurs délais sur une
  machine chargée.

## 1.2.0 — 28 décembre 2026

### L'application

#### Nouveautés

- **Les deux Y et la plaque tournante entrent dans les idées.** Les Y se posent
  ensemble, bouts larges l’un contre l’autre : la voie se sépare en deux puis se
  rejoint. La plaque est traversée tout droit, ses autres sorties restent libres.
  Un Y seul reste dans la caisse, et l’écran le dit. Pas encore monté avec de
  vrais rails.
- **Le grand pont à trois arcs et la très grande droite entrent dans les
  idées.** Ils ne vont que là où la boucle se referme encore : à la place de
  deux droites, ou sur deux côtés qui se font face.
- **Idées de circuits : le tunnel et les piliers servent.** Chaque carte dessine
  et annonce le tunnel que le circuit sort de la caisse, et non plus seulement
  quand on le demandait.
- **Ce qui reste dans la caisse est dit.** Sous les idées, « Pas dans ces
  idées » nomme les pièces à part qu’aucune n’emploie, et pourquoi.

#### Corrections

- **Les Y, la plaque tournante et le grand pont comptent comme des rails.**
  « Mes rails » ne dit plus « 0 rail » avec deux Y dans la caisse.

### Le moteur

#### Nouveautés

- Le grand pont, la très grande droite, les deux Y et la plaque tournante
  comptent parmi les rails et entrent dans la recherche, à leurs cotes du
  catalogue. Les Y ne sont jamais posés ni échangés l’un sans l’autre.
- Un lot d’idées emploie chaque pièce à part de la caisse dès qu’une forme y
  arrive (piliers, tunnel, pièces spéciales traversées tout droit), au lieu de
  s’en remettre au hasard.

## 1.1.0 — 28 décembre 2026

### L'application

#### Nouveautés

- **Dans le jeu, chacun ses étoiles.** « Qui joue ? » : on touche son animal (renard, grenouille, panda
  ou poussin), sans rien écrire. Les étoiles déjà gagnées restent au renard. Elles partent aussi dans la
  copie de secours ; la reprendre ajoute les étoiles sans en retirer, et « Annuler ce remplacement » les
  retire.
- **Le score se voit pendant la partie.** En haut, l’animal du joueur et trois étoiles : une s’éteint au
  « Boum ! », une autre quand le temps est passé. Au menu du jeu, « Scores » compare les joueurs de
  l’appareil, niveau par niveau. Rien n’est envoyé nulle part.
- **Remettre les étoiles à zéro.** Dans Réglages, derrière la porte des grands : « Remettre … à zéro »,
  puis un second appui. Seul ce joueur repart de zéro, et ses niveaux se referment sauf le premier.
- **Le menu du jeu est un chemin à suivre.** Les dix niveaux sont reliés par un bout de voie, en
  serpentin ; chacun montre sa vraie table (ses rails et ses gares), et un petit train tourne sur celui
  que l’on doit jouer. Les niveaux fermés sont grisés sous un cadenas. Si le téléphone demande moins
  de mouvement, le train reste posé. Pas encore essayé par un enfant ni sur un vrai téléphone.
- **« Au calme », dans les Réglages.** Les bruits du train, les voix et
  l'ambiance se règlent chacun à part : normal, doux ou coupé. Et l'on arrête un
  à un les mouvements du train : pencher, tressauter, fumer. La case « Oiseaux
  et grillons » est devenue le réglage de l'ambiance.

#### Corrections

- **Jeu libre : le refus d’un circuit tient en une phrase courte, qui dit pourquoi** :
  « Le circuit ne se ferme pas. », « Deux rails se croisent sans pont. »…
- **« Moins d’animations » : le train ne penche plus dans les virages.**
- **Jeu : la victoire dit à quoi tient chaque étoile** : la mission, les « Boum ! » (il en faut zéro) et le temps
  mis, à côté du temps qu’il fallait. Texte très agrandi, la carte reste dans l’écran.
- **Sur un grand téléphone, « Piloter dans le jeu » se voit sans faire défiler la fiche.** Il est à côté de
  « Monter ce circuit », juste sous le plan, qui cède un peu de hauteur. En relief et dans la locomotive, l’image
  garde la sienne : on voit le haut des deux boutons. Sur un téléphone plus petit (360 × 740 points ou un
  iPhone SE, par exemple), il reste à faire défiler.
- **Jeu : « Qui joue ? » reste à l’écran.** Quand le menu descendait jusqu’au niveau à jouer, les animaux
  sortaient par le haut. Ils restent maintenant collés en haut tant qu’on est sur le chemin.
- **« Arrêt » juste avant la gare : on voit que le train continue exprès.** Il
  glissait quelques secondes jusqu’au quai sans rien le dire ; « Gare » s’allume
  maintenant jusqu’à ce qu’il y soit arrêté (de même avec le frein du poste de
  conduite). Appuyer dessus à ce moment-là ne lui fait pas refaire un tour.
- **« Décorer » : une vache posée reste une vache en relief.** Elle pouvait y devenir un cochon ou un mouton.
  Elle est blanche ou brune, avec ses cornes et son museau rose.
- **Sur le plan, le rail à clochette se reconnaît.** La clochette n’était qu’un point jaune à côté de la
  voie, qu’on prenait pour un repère. C’est maintenant la petite cloche de « Mes rails », debout sur un
  pied de bois qui tient au rail.
- **À la fin du guide de montage, un seul train à la fois.** Après « On l’a monté ! », un convoi passait
  dans le bravo pendant que le petit train tournait encore sur le plan. Il ne reste que celui du plan,
  avec le drapeau et les confettis. Quand un rail manque, le plan n’a pas de train : le bravo garde le sien.
- **La carte de « Mes circuits » compte aussi les piliers.** Elle disait « 12 rails » là où la fiche du
  même circuit disait « 12 rails et 1 pilier ». Les deux comptent maintenant pareil, tunnel sous le pont compris.
- **Les circuits écartés restent ouverts au retour.** Dans « Mes circuits », on ouvrait un circuit
  écarté, on revenait, et la liste était repliée. Elle est maintenant comme on l’avait laissée.
- **Réappuyer sur l’avertisseur pendant qu’il sonne s’entend.** Un petit « toc »
  répond au doigt ; l’avertisseur, lui, ne repart pas par-dessus lui-même.
- **Un son qui n’est pas arrivé est redemandé.** Après une coupure de réseau,
  le vrai son revient sans quitter la vue du train.
- **Les liens des crédits des sons se touchent mieux.** Dans les Réglages,
  chacun offre au doigt 44 points de haut au lieu de 29.

#### Préparations techniques

- Le journal ne dit plus que la gare n’est qu’un décor : « Gare », ou « Arrêt » un peu avant le quai, y arrête le train.

### Le moteur

#### Préparations

- **Deux trains sur la même boucle, côté calcul** : un moteur qui les fait
  rouler sans jamais se toucher, celui qui rattrape l’autre ralentit puis
  attend. Rien n’est branché à l’écran ; dans le jeu « Chef de gare », les deux
  trains ont leur propre calcul.

#### Préparations techniques

- Après chaque mise en ligne, l’étiquette `vX.Y.Z` et la release GitHub sont
  créées automatiquement à partir des fichiers de la version.

## 1.0.0 — 28 décembre 2026

### L'application

#### Nouveautés

- **Ce qui défait quelque chose demande deux appuis** : « Vider la caisse »,
  « Tout effacer » dans l'atelier, « Recommencer au début » pendant le montage,
  « Ne plus garder » (le deuxième circuit aussi) et, tant que le train roule, quitter le plein écran. Au
  premier appui le bouton devient rouge et dit « Oui, … » ; un enfant qui
  tapote ne fait rien, et toucher ailleurs annule. Au clavier : deux fois
  Entrée. Échap et le bouton « retour » quittent toujours le plein écran d'un
  coup.
- **« Le plus grand circuit possible ».** Une case à cocher dans « Je veux… » :
  les idées emploient alors le plus de rails que l’application sache placer, la
  plus fournie en tête. Avec une grosse caisse, un grand mille-pattes à vagues
  en prend les trois quarts ou plus (400 pièces au maximum), parfois avec deux
  ponts où la voie repasse sous elle-même. Il faut de la place : souvent plus de
  4 mètres sur 4. Quand la pièce dessinée ne laisse pas faire mieux, l’écran le
  dit. Pas encore monté avec de vrais rails.
- **Le numéro de version, au bas des Réglages.** On le touche : trois
  nouveautés à retenir, avec leur date.
- **Sur la fiche d’un circuit : « J’ai », « Il prend », « Il reste ».** Un
  tableau, rail par rail, dit ce que la caisse contient, ce que ce circuit prend
  et ce qui reste (ou ce qui manque). « Un deuxième circuit avec le reste » en
  cherche un autre avec les seuls rails libres, pour monter les deux à la fois.
  Après un échange, il part du circuit adapté et laisse de côté les rails qu’on
  n’a pas trouvés. La place pour les poser côte à côte n’est pas vérifiée.
  « Imprimer aussi ce tableau » l’ajoute à la feuille. Il faut avoir rempli « Mes rails ».
- **« Je ne la trouve pas » : l’application propose de remplacer le rail.** Si
  la caisse a de quoi faire la même chose avec ce qui reste (une grande courbe =
  deux petites, par exemple), le guide le montre : « J’échange », et la suite du
  montage suit ; « Passer ce rail » laisse le trou, comme avant. La liste des
  pièces d’un circuit a le même bouton, « Je ne l’ai pas » ; le code imprimé et
  le lien à envoyer suivent alors les rails échangés. Il faut avoir
  rempli « Mes rails ». Les droites de remplacement font la même longueur à
  5 mm près, d’après des mesures pas encore toutes vérifiées à la règle : pas
  encore essayé avec de vrais rails.
- **Les enfants posent eux-mêmes les décors.** Sur la fiche d’un circuit, « Décorer » : on touche une grosse
  image (gare, arbre, vache, tunnel, passage à niveau), puis le tapis. Une poubelle enlève, une flèche annule.
  Ce qu’on pose reste avec le circuit, se voit sur le plan, à l’impression et en relief, et le paysage
  s’arrange autour ; le train s’arrête à la gare qu’on a placée, et le passage à niveau sonne. Les décors ne
  voyagent pas encore dans les liens partagés (la copie des données les emporte). Après un échange de
  rails, ils restent à leur endroit. Pas encore essayé par un
  enfant ni sur un vrai téléphone.
- **Les huit trains sont redessinés pour qu’on les reconnaisse**, toujours en
  jouets de bois : des caisses arrondies d’un seul bloc, de petites roues
  cachées sous la caisse, et sur les boutons le même train qu’en relief. La
  locomotive à piles a son capot rond et son toit bombé ; la vapeur, sa grosse
  chaudière, ses trois grandes roues reliées et ses écrans pare-fumée ; la
  diesel, bleu-gris, son museau avancé sous un pare-brise en retrait et son
  grand éclair blanc ; le train à grande vitesse, orange à filets blancs, son
  long nez en coin ; le tram-train, bleu vif, sa face noire et ses longues
  baies ; le train à étage, bleu marine, son museau courbe et ses deux rangées
  de vitres ; la locomotive de marchandises, verte devant et grise derrière, son
  large biais blanc ; l’autorail, gris argent, son arche bleue autour de grands
  pare-brise. Depuis la cabine de la diesel, on ne voit d’elle que son museau :
  rien en travers du ciel ni sur les côtés. Aucun logo ni nom de marque.
  Pas encore vu sur un vrai téléphone.
- **Un jeu : « Chef de gare ».** Sur la table de rails, on conduit les trains,
  on touche les aiguillages, on s'arrête aux gares et l'on emmène chaque
  voyageur à la sienne (chacune a sa forme et sa couleur). Dix niveaux qui
  s'ouvrent l'un après l'autre, des étoiles, un wagon à aller chercher, un
  train gris à laisser passer, puis deux trains à soi. Trois vues : d'en haut,
  en suivant le train, depuis la cabine. On ne perd jamais : un choc coûte une
  étoile. Les commandes sont dessinées, et au premier niveau le bouton à
  toucher clignote : on peut jouer sans savoir lire.
- **« Piloter dans le jeu »**, sur la fiche d'un circuit fermé : on y joue avec
  ses propres rails, avec au choix un second train qui roule tout seul. Pas
  encore essayé sur un vrai téléphone.
- **Le train s'entend comme un vrai** : moteurs, avertisseurs, roues sur les
  rails et carillon sont désormais de vrais enregistrements.
- **La clochette tinte** à chaque fois que la locomotive passe sur le rail à
  clochette, et le **passage à niveau** fait entendre sa sonnette.
- **Des oiseaux le jour, des grillons la nuit**, même train arrêté. « Oiseaux et
  grillons », dans les Réglages, les éteint ; le bouton « Son » coupe tout.
- **Un lien peut remplir « Mes rails »** avec une caisse comptée ailleurs :
  l'application demande avant de remplacer la vôtre, et « Annuler ce
  changement » la rend. Vos nombres restent dans le lien, rien n'est envoyé.
- **La très grande droite (24 cm)** se compte dans « Mes rails ». Aucun circuit
  proposé ne s'en sert encore.
- **Téléphone couché, le train prend tout l'écran.** Il suffit de tourner le
  téléphone, ou de monter dans la locomotive : le levier et l'arrêt sont sous le
  pouce, sans faire défiler la page. On redresse le téléphone, ou l'on touche le
  bouton en haut à droite, et tout revient. Pas encore essayé sur un vrai
  téléphone.
- **Depuis la locomotive, on voit monter les voyageurs.** À l'arrêt en gare, le
  regard se tourne deux secondes vers le quai, et les voyageurs montent l'un
  après l'autre. Puis il revient sur la voie, tout de suite si l'on repart.
- **Des clochettes le long de la voie.** En relief, le bouton en forme de
  cloche ouvre une petite partition : on touche plus haut, la note est plus
  aiguë ; on glisse le doigt, on dessine tout un air. Huit clochettes se posent
  au bord des rails, les graves grosses et basses, les aiguës petites et haut
  perchées, et le train les fait tinter en passant, plus vite s'il va plus
  vite. Frère Jacques, Au clair de la lune et Ah ! vous dirai-je, maman sont
  déjà écrits. L'air reste sur l'appareil.
- **Un vrai poste de conduite.** Dans la locomotive, le bouton « Pupitre »
  remplace les trois boutons par un compteur à aiguille et une manette à
  pousser : Frein, Élan, 1, 2, 3. Chaque locomotive a son compteur, gradué
  à la vitesse du vrai train. Lâchez la manette au milieu : le train file sur
  son élan, et une descente le relance. La zone verte dit la bonne vitesse et
  se rétrécit avant une courbe ; la dépasser colore le cadran, sans jamais
  punir. Les trois boutons restent là pour les plus petits.
- **Des voyageurs à la gare.** Sur le quai, des voyageurs attendent. Si l'on
  arrête le train devant eux, ils montent (« +2 montent ! ») et le
  compteur grimpe ; quand le train est reparti, d'autres arrivent. Passer sans
  s'arrêter ne fait rien perdre, et rien ne presse. À côté, le nombre de tours,
  comptés de gare à gare : la gare tinte à chaque passage. Une flèche
  orange danse au-dessus du quai tant que quelqu'un attend, un petit « hop » s'entend à chaque montée, et un arrêt demandé un peu avant
  la gare finit tout seul le long du quai : pas besoin de viser juste.
- **« Gare » : le train y va tout seul.** Un appui sur le bouton, ou sur la
  gare dans le paysage, et le train roule jusqu'au quai, s'y arrête et fait
  monter les voyageurs. Reprendre le levier, c'est reprendre la conduite.
- **Une petite carte, depuis la locomotive.** Un rond montre où roule le
  train sur le circuit vu d'en haut, un carré orange montre la gare : on la
  voit arriver.
- **Le paysage répond au doigt.** On touche la ferme, les bêtes
  sautent et la vache meugle ; le moulin, ses ailes s'emballent ; l'étang, les canards filent en cancanant.
  On les voit dès l'ouverture (sauf l'étang d'un tout petit rond, sur
  téléphone), et les bêtes font un petit bond
  de temps en temps pour inviter à toucher. Les bruits sont calculés par
  l'application, aucun fichier à télécharger.
- **La gare est toujours au bord de la voie**, quai tourné vers nous : même un
  circuit tout rond, sans une seule droite, a la sienne.
- **Les aiguillages en Y** d'Ikea se comptent dans « Mes rails », sous deux
  noms : « Y à un bouton » et « Y à deux boutons », avec leur dessin. Les
  circuits proposés ne s'en servent pas encore. Leur forme et leur longueur
  (environ 14 cm) viennent d'une photo, pas d'une mesure à la règle.
- **« Avec 2 droites longues de plus… »** Quand la caisse a presque tout
  donné et que des circuits déjà vus reviennent, l'écran dit quelles pièces,
  deux au plus, ouvriraient le plus de circuits nouveaux, et en montre un.
  « Je les ai » les met dans la caisse et cherche aussitôt ; cela s'annule.
- **Une porte pour les grands devant Réglages.** Les mesures des rails, la
  copie de secours et la clé du comptage par photo ne sont plus à portée d'un
  petit doigt : pour entrer, il faut lire un nombre écrit en lettres et le
  taper en chiffres. Pour l'enfant, un dessin, « Va chercher un grand » en
  gros, et un haut-parleur qui le dit là où l'appareil sait parler. Un mauvais
  nombre en fait demander un autre. La porte se referme dès qu'on quitte
  Réglages. Un enfant qui sait lire peut la franchir : elle protège des
  petits, pas des grands frères.
- **Une copie de secours.** Dans Réglages, « Enregistrer une copie » met la
  caisse, les trains, les mesures, les circuits gardés, les défis réussis et la
  pièce dans un fichier, à garder ou à passer sur un autre appareil. « Reprendre une copie » le relit :
  l'application dit ce qu'il contient et de quand il date, puis demande avant
  de remplacer quoi que ce soit. Tant que rien n'a changé depuis, « Annuler ce
  remplacement » rend tout comme avant. Le fichier ne part nulle part : il
  reste sur l'appareil, là où on l'enregistre.
- **Des jouets en bois autour de la voie**, dans la vue en relief : une grue de
  chantier, une église et une boulangerie, un camion de rondins, un bus, un
  camion de pompiers, des petites voitures, des bonshommes, des arbres, des
  bancs et un feu. Ils se posent à côté des rails, jamais dessus, et leurs
  fenêtres s'allument la nuit. Ils sont dessinés pour le rêve : ils ne sont pas
  comptés dans la caisse et ne figurent pas sur le plan.
- Sur téléphone, **les idées vont par deux** : quatre circuits se voient d'un
  coup d'œil, au lieu d'un par écran.
- Sur la fiche d'un circuit, **« Monter ce circuit » vient juste sous le plan**,
  avant les listes de pièces ; les trois façons de voir (Plan, Relief,
  Locomotive) tiennent sur une ligne, un dessin au-dessus d'un mot court.
- **La feuille imprimée tient sur une page et elle est signée** : le nom de
  l'application et un QR code qui rouvre le circuit sur un téléphone. Elle
  tient aussi sur une page quand la pièce de la maison est dessinée et qu'il
  manque des rails, ou qu'on imprime avant que le relief soit chargé. Elle ne
  porte plus « Ce qui reste dans la caisse », inutile sur un frigo.
- Dans « Mes rails », **« Chercher des circuits » reste sous le pouce** dès
  qu'il y a des rails, au lieu d'attendre deux écrans plus bas. Les coffrets
  passent en premier ; « Compter avec des photos », payant, vient après et le dit.
- **Le bouton « retour » du téléphone ne fait plus sortir de l'application.**
  Il referme l'écran ouvert : le guide de montage ramène au circuit, le circuit
  ramène aux idées, et de même pour l'atelier, « Ma pièce » et le comptage par
  photos. Un circuit reçu par lien se referme aussi de cette façon.
- **Le montage reprend où il en était.** Téléphone verrouillé, appui sur
  « retour », page rechargée : le circuit propose « Reprendre le montage :
  pièce 7 sur 23 », pièces introuvables comprises. « Recommencer au début »
  repart de la première pièce. Un seul montage est retenu à la fois, le dernier.
- **L'écran reste allumé pendant le montage**, sur les téléphones qui le
  permettent : les mains sont sur les rails, pas sur l'écran. Pas encore essayé
  sur un vrai téléphone.
- **Le train d'abord.** L'application s'ouvre sur les idées de circuits, plus
  sur le formulaire de la caisse. Le premier circuit est en grand : un petit
  train, aux couleurs de la locomotive choisie, en fait le tour sur le plan.
  Toucher ce plan, ou le bouton « Voir le train rouler », ouvre tout de suite
  la vue en relief. Le petit train ne devient jamais un tiret : sur un grand
  circuit il est dessiné plus gros que la voie, avec un liseré clair.
  Un bouton rond, à côté du plan et jamais dessus, arrête le petit train et le
  relance ; arrêté, il le reste d'un écran et d'une visite à l'autre. Si
  l'appareil est réglé pour limiter les animations, il attend qu'on le lance.
  Hors de l'écran, il ne tourne pas dans le vide.
- **Des défis.** « Fais un pont », « Passe sous ton pont », « Prends tous tes
  rails » : on choisit une règle, on invente son circuit dans l'atelier, et
  l'application dit si c'est réussi ou ce qui manque encore. Réussi, le petit
  train roule sur le circuit de l'enfant. Chaque défi est possible avec les
  rails de la caisse, et sa solution se montre à la demande ; quand le moteur
  n'a pas trouvé comment employer tous les rails, il le dit. Le circuit que
  l'enfant avait en cours n'est jamais touché.
  Sans chrono ni points ; une étoile marque les défis réussis.
- **Un circuit reçu par un lien se range tout seul dans « Mes circuits ».** Une
  fois sa fiche refermée, il était perdu si l'on n'avait pas pensé à le garder.
  « Ne plus garder ce circuit » le retire.
- **Ma collection.** Dans « Mes circuits », une planche à cocher montre tous les
  circuits à plat des coffrets de départ : il y en a 7 avec 12 grandes courbes et
  2 droites longues, et 34 avec 2 droites de plus (cotes Ikea). Chaque circuit monté
  allume son étoile, et elle reste allumée même si on ne garde plus le circuit.
- **Tes préférés.** « Mes circuits » commence par ceux qu'on a montés au moins
  deux fois, le plus refait en tête.
- **Jamais montés.** Dans « Je veux… », une case à cocher ne laisse que des
  circuits qu'on n'a pas encore montés.
- **Écarter un circuit.** Sur sa fiche, « Ne plus le proposer » : il ne revient
  plus dans les idées. Les circuits écartés sont listés en bas de « Mes
  circuits », où chacun peut être proposé de nouveau.
- **Caisse vide : des circuits quand même.** Tant qu'aucun rail n'est saisi,
  les idées sont faites pour un coffret Lillabo de 45 pièces, et l'écran le
  dit, avec le bouton « Remplir ma caisse ». Ces circuits d'essai ne comptent
  pas comme « déjà vus » quand la vraie caisse arrive, et leur fiche ne dit pas
  qu'il « manque des pièces » dans une caisse qu'on n'a pas encore remplie.
  « D'autres idées » y montre bien d'autres circuits, sans resservir les mêmes.
- **Rouvrir l'application remontre les mêmes idées, tout de suite.** Le lot
  affiché est gardé sur l'appareil : à la visite suivante il est là sans
  attendre, avec son train. Avant, chaque ouverture en calculait un nouveau et
  comptait le précédent comme « vu » : avec un petit coffret, la troisième
  visite annonçait déjà qu'il n'y avait plus d'idée nouvelle.
- Sur la fiche d'un circuit, le plan a lui aussi son petit train. Il passe
  sous les ponts quand il roule au sol et dessus quand il y est monté. Il ne
  sort pas à l'impression et laisse le guide de montage tranquille.
- « Remplir ma caisse », « Inventer un circuit » et « Dessiner ma pièce » se
  trouvent sur une ligne, juste sous le premier circuit : rien ne sépare plus
  l'enfant du train qui roule. Une fois la pièce dessinée, son rappel reste en
  tête de l'écran.
- Sur un grand écran, le premier circuit s'étale : le plan à gauche, son nom
  et ses boutons à droite.
- **Le huit de la boîte.** Avec le coffret de 20 ou de 45 pièces, les idées
  proposent « Le papillon » : le huit imprimé sur la boîte Ikea, deux boucles
  et un pont posé sur le tunnel. Avant, ces coffrets n'obtenaient aucun pont.
- **Le tunnel porte le pont.** Les coffrets Lillabo n'ont pas de pilier en
  bois : c'est leur tunnel qui tient le haut du pont, à cheval sur la voie
  du dessous. L'application le sait, le dessine sur le plan et en relief, écrit
  « 1 tunnel » au lieu de « 1 pilier ». Sans pilier dans la caisse, la liste, le
  plan, la vue en relief et le guide disent tous le tunnel. Le guide le demande
  avec la rampe qui va s'y poser, plus une pièce trop tard, et le plan le
  montre pâle jusque-là ; l'image du tunnel ou du pilier est à côté de celle de
  la rampe, pour qui ne lit pas encore. Quand le tunnel manque, l'atelier dit
  de l'ajouter dans « Mes rails » et n'en montre que la place, en pointillés.
  L'atelier compte aussi le tunnel quand on y construit un pont. Le même
  tunnel ne sert jamais deux fois : celui qui porte le pont n'est pas aussi
  posé sur une droite, et « Je veux 2 tunnels » compte les deux.
- Sur le plan, **le petit train entre dans le tunnel, puis passe
  par-dessus** : le tunnel qui porte le pont a maintenant son toit, le même que
  dans la liste des pièces.
- **« Je veux… »** : dans « Idées », on choisit des pièces de sa caisse et un
  nombre, avec de gros boutons − et + : « 5 tunnels », « 4 droites longues »,
  « 2 rampes de pont ». Chaque idée en contient **au moins** autant, et le dit
  (« 5 tunnels ✓ ») ; « D'autres idées » aussi. « Tout utiliser » demande
  toutes les pièces d'une sorte, jamais plus que la caisse ; les rampes se
  demandent par deux, comme un pont les prend. Les familles de pièces sont
  repliées, et « Voir les idées » mène au résultat. Si rien ne convient,
  l'écran dit seulement ce qui change (« 2 droites longues au lieu de 3 ») et
  le propose d'un bouton. La demande reste sur l'appareil ; « Tout autoriser »
  la retire.
- **Plusieurs tunnels** : quand on en demande plusieurs, le plan, la vue en
  relief et la liste des pièces à sortir les montrent tous, chacun sur sa
  droite.
- **Les pièces de la maison** : « Mes rails » connaît les pièces qu'on a
  vraiment dans la caisse, chacune avec son petit dessin : la petite droite
  (environ 11 cm), la très petite droite (environ 7 cm), les deux mini-droites
  (environ 5 cm, à deux creux ou à deux boutons), l'aiguillage à gauche et
  l'aiguillage à droite, le passage à niveau, le rail à clochette, le petit
  pont à arcs, le grand pont à trois arcs et la plaque tournante. On les
  compte comme les autres.
- Leurs longueurs ont été mesurées sur une photo : l'écran les donne au
  centimètre et les dit « environ ». Aiguillage, passage à niveau et petit
  pont annoncent ainsi « environ 14 cm », comme la droite courte (14 cm)
  qu'ils remplacent. Une note dit quoi faire si un circuit ferme mal : mesurer
  la pièce à la règle.
- « Mes rails » range ses vingt pièces sous cinq sous-titres : Droites,
  Courbes, Ponts et tunnel (avec la rampe et le pilier), Pièces spéciales,
  Décor. Sur un téléphone, le compteur passe sous le nom dès que le nom
  manque de place : aucun nom ne prend plus de deux lignes.
- Les idées de circuits s'en servent : un passage à niveau, un petit pont à
  arcs ou un aiguillage pris tout droit à la place d'une droite courte, le
  rail à clochette avec une très petite droite, et des petites droites quand
  les grandes manquent. Le plan les dessine (plaque grise et barrière,
  clochette, arcs rouges, branche de l'aiguillage), la vue en relief aussi,
  et le guide de montage les nomme. Plaque, clochette et arcs sont cernés
  d'un trait sombre, qui se voit sur le tapis vert comme sur le bois, et ils
  restent visibles sur les petites cartes des idées.
- La branche d'un aiguillage finit par une coupe nette, sur le plan comme
  dans « Mes rails ». Le guide de montage dit : « Aiguillage : le train passe
  tout droit. La branche reste libre, du côté gauche. » Et « Mes rails »
  prévient que les aiguillages sont pris tout droit pour l'instant.
- Quand la caisse a un tunnel, le plan montre sur quelle droite le poser. Le
  tunnel a le même dessin partout, un toit violet à deux bouches sombres,
  qu'on ne confond pas avec la plaque grise du passage à niveau. Il figure
  alors dans « Les pièces à sortir » (« à poser par-dessus »), plus dans ce
  qui reste dans la caisse.
- « Modifier ce circuit » sur une idée qui emploie ces pièces : l'atelier
  prévient que les pièces spéciales y deviennent des droites ordinaires, et
  dit combien de droites manquent dans la caisse s'il en manque.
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
  coffret, corriger un nombre, annuler, ou retaper la même mesure dans « Ma
  pièce » ne fait pas oublier ce qui a été montré ; seules d'autres mesures de
  rails ou une pièce vraiment différente (ses murs, un meuble ajouté, déplacé
  ou retiré) font repartir de zéro. Elle retient les 1 200 derniers circuits
  montrés.
- Une caisse qui change ne fait pas repartir cette mémoire, et c'est voulu,
  y compris quand un comptage par photo remplace toute la caisse : un rail de
  plus ne doit pas faire revenir tout ce qui a déjà été montré. Les idées
  sont seulement recalculées, et ce qui ne se monte plus avec la nouvelle
  caisse n'est plus proposé.
- Dans « Ma pièce », se raviser ne coûte rien : un chiffre effacé puis
  retapé, un meuble déplacé puis remis à sa place, un meuble posé puis retiré,
  la pièce effacée puis remise. Tant qu'on n'a pas regardé d'autres idées
  entre-temps, on retrouve les mêmes idées à l'écran et rien n'est oublié.
- Sur une idée, quand le circuit gardé de même forme porte un autre nom
  (inventé dans l'atelier, reçu par lien), la carte le dit : « Déjà gardé :
  Circuit de Léo », et « Ne plus garder » annonce ce nom-là.
- Boîte pleine (200 circuits gardés) : « Garder » sur une idée le dit sur la
  carte touchée, au lieu de ne rien faire.
- Chaque carte d'idée dit combien de rails elle emploie (« 330 rails sur
  480 »), et l'en-tête ne laisse plus croire que chaque circuit emploie toute
  la caisse. Dans une pièce dessinée, la carte donne la place que prend le
  circuit une fois posé, les idées déjà montées ou déjà vues gardent leur
  marque, et le circuit s'y voit posé entre les meubles.
- Sur les cartes, le plan d'un très grand circuit garde un trait lisible, dans
  les idées comme dans « Mes circuits », et les circuits sont dessinés d'aplomb
  plutôt que penchés.
- En relief, un grand circuit remplit l'image dès l'ouverture au lieu de
  flotter, tout petit, au milieu.
- Les idées arrivent plus vite : environ un dixième de seconde par appui pour
  500 rails dans le navigateur de test, sur un ordinateur au calme (jusqu'à une
  seconde quand la machine est très occupée), le calcul restant prêt d'un appui
  au suivant. Pas encore mesuré sur un vrai téléphone.
- **Compter avec des photos**, dans « Mes rails » : étalez les pièces à plat,
  prenez une à six photos, et l'application propose un comptage. Vous le
  relisez pièce par pièce, avec un mot sur ce qui est sûr ou à recompter, vous
  corrigez, puis vous l'ajoutez à la caisse ou remplacez la caisse.
  « Annuler ce changement » fonctionne aussi après un comptage, et vous rend
  alors le comptage à relire : il a été payé, il n'est pas perdu.
- Le comptage est fait par Claude, avec **votre clé Anthropic**, à saisir dans
  Réglages, où trois étapes disent comment en obtenir une, et ce que c'est :
  un long mot de passe, que la console appelle « API key ». C'est un service
  payant, à part de l'application : chaque analyse est facturée sur votre
  compte Anthropic, le plus souvent quelques centimes par photo. Cet ordre de
  grandeur est calculé sur le tarif public, pas relevé sur une facture.
- **La clé n'est gardée que le temps de la visite**, sauf si vous cochez « Se
  souvenir de la clé sur cet appareil ». L'application dit alors le risque :
  la clé est écrite en clair dans le navigateur, où des extensions et d'autres
  pages publiées à la même adresse peuvent la lire. Elle s'efface d'un bouton,
  dans tous les onglets ouverts à la fois, et un effacement ou un remplacement
  par erreur s'annule.
- **Avant chaque envoi, une confirmation** dit ce qui part (les photos, la
  liste des pièces, vos mesures), où (chez Anthropic, qui peut les conserver
  selon ses règles), que c'est facturé, et si un comptage déjà relu va être
  remplacé. Pour envoyer, il faut taper en chiffres un nombre écrit en
  lettres : un enfant qui ne sait pas lire ne lance pas une analyse payante,
  même en touchant partout.
- Une analyse payée ne se perd plus : changer d'onglet pendant l'attente ou la
  relecture garde les photos et le résultat, et après un rechargement « Mes
  rails » propose de relire le comptage, avec vos corrections. « L'oublier »
  demande d'abord si c'est bien voulu.
- Si l'analyse échoue, le message dit quoi faire : clé refusée, compte sans
  crédit, limite du compte, service surchargé, photos trop lourdes, pas de
  réseau, photos refusées, réponse illisible, ou application à mettre à jour.
  Si la connexion lâche en route, il dit que l'analyse a pu partir et être
  comptée, au lieu de promettre le contraire.
  Vos photos restent en place, « Réessayer » est dans le message, et
  l'application ne renvoie jamais une analyse d'elle-même.
- Pendant l'attente, le temps écoulé s'affiche ; « Arrêter » prévient qu'une
  analyse déjà partie peut être facturée.
- Une photo que le navigateur ne sait pas lire est signalée par son numéro dès
  qu'elle est choisie, et un fichier qui n'est pas une photo est écarté en le
  disant.
- À la relecture : les pièces trouvées d'abord, les autres repliées ; les
  photos numérotées rappelées ; « Remplacer la caisse » demande confirmation
  en disant combien de pièces vont disparaître. « Ajouter à la caisse », comme
  « Envoyer et compter », reste collé au-dessus du menu, que la liste soit
  courte ou longue.
- Si le service rend plus de résultats que de photos envoyées, ou les numérote
  de travers, rien n'est jeté mais tout est marqué « À recompter », avec une
  remarque : des pièces ont pu être comptées deux fois.
- **Vie privée** : l'application ne peut plus dire que rien ne quitte
  l'appareil. Quand vous lancez un comptage par photo, les photos choisies, la
  liste des pièces et vos mesures partent chez Anthropic, qui les traite selon
  ses propres règles de conservation. Rien d'autre ne part, et l'application
  ne garde aucune photo.
- Après un ajout, un remplacement ou un vidage de la caisse, « Annuler ce
  changement » est en haut de « Mes rails », sous les yeux, et reste proposé
  après un rechargement de la page.
- **L'atelier** : on peut maintenant construire son circuit à la main. On
  touche une pièce (droite longue ou courte, grande ou petite courbe à gauche
  ou à droite, rampe qui monte ou qui descend) et elle se pose au bout de la
  voie, sur le plan. Chaque bouton porte le nom de sa pièce et dit combien il
  en reste dans la caisse. Quand la pièce ne peut pas aller là, le bouton
  s'éteint mais garde son nom ; on le touche, et l'atelier dit pourquoi
  (« Pas de virage en haut du pont », « Il n'y en a plus dans la caisse »).
- L'atelier dit où on en est avec des mots simples : « Encore 23 cm pour
  fermer la boucle », « La boucle est fermée ! », « Deux voies se touchent
  ici » ou « Un pilier gêne la voie du dessous », avec un rond rouge à
  l'endroit du problème. Quand la boucle se ferme, un petit train passe.
  Chaque message tient en deux lignes : les pièces ne bougent pas sous le
  doigt quand il change.
- **Finir tout seul** : l'application termine la boucle avec les pièces qui
  restent dans la caisse. Pendant qu'elle cherche, l'écran reste vivant. Si
  elle n'y arrive pas, elle n'ajoute rien et dit pourquoi quand elle le sait
  (« Il manque des courbes dans la caisse »). Ce qu'elle a ajouté se retire
  d'un seul geste. Si on quitte l'atelier pendant qu'elle cherche, elle
  s'arrête et n'ajoute rien après coup.
- **Modifier ce circuit**, sur la fiche de chaque circuit : il s'ouvre dans
  l'atelier, qui dit par où commencer ; on retire des pièces par le bout, on
  en pose d'autres, et on garde le résultat sous un nouveau nom. Le circuit
  de départ n'est pas touché. Si un autre circuit était en cours dans
  l'atelier, l'application demande avant de le remplacer, et prévient quand
  un circuit déjà mis de côté serait oublié.
- **Inventer un circuit**, en tête de « Idées » et de « Mes circuits ». Une
  boucle fermée reçoit un nom et rejoint « Mes circuits » : on la voit ensuite
  en relief, depuis la locomotive, on la monte pièce par pièce et on l'envoie
  comme les autres.
- Le circuit en cours de construction reste sur l'appareil : on le retrouve
  après avoir fermé la page. « Tout effacer » se rattrape avec « Reprendre mon
  circuit », juste à côté, même après avoir posé d'autres pièces, fermé la
  page, ou ouvert un circuit par « Modifier ce circuit ».
- Sans caisse remplie, l'atelier laisse poser toutes les pièces et le dit.
- L'atelier s'utilise au clavier et avec un écran très grossi : le plan, le
  message et les pièces restent visibles ensemble, et le message collé en
  haut ne recouvre ni la pièce où l'on est ni le nom qu'on tape. Imprimée
  depuis l'atelier, la page ne montre que le plan.
- Sur un petit téléphone (à partir de 360 sur 640), le plan rapetisse pour
  que les pièces, « Retirer », « Finir tout seul », « Tout effacer » et
  « Reprendre mon circuit » tiennent à l'écran sans défiler.
- Avec un texte agrandi à 200 %, les pièces passent sur deux colonnes et les
  outils l'un sous l'autre : rien ne sort de l'écran ni de son bouton.
- **Ma pièce** : depuis Idées, on dessine la pièce où l'on joue. On tape sa
  largeur et sa longueur, puis on pose ce qui gêne (canapé, table, lit, meuble,
  autre), douze meubles au plus. Un meuble se déplace en le faisant glisser sur
  le plan, au doigt ou à la souris, avec les flèches du clavier, ou en tapant
  ses mesures. Le plan est à l'échelle, un carreau pour 50 cm.
- « Tourner » et « Retirer ce meuble » sont juste sous le plan au téléphone,
  à côté du plan sur un écran large. Après un ajout, le plan, le message et
  ces deux boutons sont ensemble à l'écran, sans rien dessus. Un meuble
  tourne sans changer de taille ; s'il n'a pas la place de tourner, l'écran le
  dit et ne touche à rien.
- Au clavier, le meuble ajouté ou remis reçoit le focus : les flèches le
  déplacent aussitôt, et l'écran dit où il arrive, ou qu'il est contre le mur.
- Deux meubles du même genre portent un numéro (« Autre 2 »). L'écran dit
  quand un meuble ajouté a été réduit pour tenir dans la pièce, ou quand il en
  recouvre un autre.
- **Un meuble retiré ou une pièce effacée se rattrape** d'un appui :
  « Remettre le meuble », « Remettre la pièce ».
- Corriger la taille de la pièce ne déforme pas les meubles déjà posés, même
  quand on efface un chiffre pour en taper un autre.
- « Voir les circuits » reste à l'écran, aussi longue que soit la page. Sur
  un écran bas (moins de 600 px de haut : petit téléphone, portable très
  zoomé), il reprend sa place en fin de page pour ne pas cacher les champs.
- Les boutons de « Ma pièce » qu'un enfant touche, rattrapages compris, font
  tous au moins 60 px de haut.
- Rouvrir « Ma pièce » pendant qu'une recherche tourne l'arrête : au retour,
  les circuits sont cherchés pour la pièce telle qu'elle est maintenant.
- Chaque idée, et la fiche de chaque circuit, montre **le circuit posé dans la
  pièce**, à l'endroit trouvé. Quand il a fallu le tourner, c'est écrit :
  « Tourné d'un quart de tour pour tenir », avec la place qu'il prend une fois
  posé.
- Quand aucun circuit ne tient, l'application dit quoi changer : agrandir la
  pièce, retirer ou déplacer un meuble, effacer la pièce, ou revoir la caisse.
- Pendant la recherche des circuits, un petit train va et vient.
- « Place libre au sol » devient « Ma pièce ». La place déjà indiquée est
  reprise telle quelle, comme une pièce sans meuble.
- **Le train se conduit.** Dans les vues « En relief » et « Dans la
  locomotive », trois gros boutons à dessin : arrêt, doucement, vite. Le train
  démarre et freine en douceur, et ralentit un peu tout seul dans les montées
  et les virages. Aucun score, aucun chrono : c'est un jouet.
- **Quatre locomotives au choix**, par un dessin : la locomotive à piles
  (turquoise), la vapeur avec sa fumée (verte), la diesel (jaune) et le train
  à grande vitesse (blanc). Chacune a sa forme, ses wagons, son bruit de moteur et son
  avertisseur (klaxon, sifflet, corne, deux tons). Le choix est gardé sur
  l'appareil. Aucune ne reprend le rouge, l'orange ou le bleu de la voie : sur
  les rails, ces couleurs disent la hauteur et rien d'autre.
- **Du son** : le roulement sur les rails, qui suit la vitesse du train, le
  moteur et l'avertisseur. Le train s'entend dès qu'on ouvre la vue ; le
  bouton « Son » le coupe, et ce réglage est gardé. Le son s'arrête quand on
  quitte la vue ou qu'on change d'application. Les huit trains s'entendent
  à peu près aussi fort l'un que l'autre.
- **De vrais sons de train.** La vapeur fait entendre un vrai coup
  d'échappement, rejoué en rythme, plus serré quand elle va vite, et un vrai
  sifflet, pris de près. Les sept autres trains ont chacun un moteur ou un
  roulement enregistré et un avertisseur enregistré, et les roues battent sur
  un vrai joint de rail. Le moteur monte dans l'aigu quand le train accélère,
  et celui de la diesel tourne en boucle sans faux pas. Ce sont des
  enregistrements placés dans le domaine public par ceux qui les ont publiés ;
  Réglages les cite un par un, avec un lien vers chacun. Un premier sifflet,
  copié d'effets sonores de studios de cinéma par quelqu'un qui n'en était pas
  l'auteur, a été écarté avant la mise en ligne. Si un son ne peut pas être
  chargé, l'application en fabrique un : le train ne reste jamais muet.
- **Le « train rapide » s'appelle maintenant « Train à grande vitesse »**, sans
  nom de marque. Si vous l'aviez choisi, il reste choisi.
- **Un carillon de gare** sonne quand le train que vous arrêtez s'immobilise :
  quatre notes (la, do dièse, si, mi) composées pour TchouTchou. Ce n'est pas
  l'indicatif des gares françaises, qui est une œuvre protégée : aucune note
  en commun, et un rythme à lui (long, bref, bref, long).
- Les sons ne pèsent presque rien (moins de 90 ko en tout), ne sont
  téléchargés qu'à l'ouverture de la vue en relief, son allumé, puis restent
  sur l'appareil pour fonctionner sans réseau. Ils viennent du site lui-même,
  jamais d'un autre service.
- Dans Réglages, les crédits des sons se lisent aussi sur un petit téléphone
  (320 px de large) : plus de ligne qui commence par une virgule ou un point.
- **Quatre trains de plus, inspirés de vrais trains**, en jouets de bois : le
  **tram-train de l'Ouest lyonnais** (celui de la ligne Lyon Saint-Paul –
  Brignais : quatre caisses basses, nez rond, grande face avant sombre,
  pantographe, et une cloche de tram), le train régional à étage (violet,
  deux rangées de fenêtres), la locomotive de marchandises (verte, avec un
  conteneur et une citerne) et le petit autorail bleu, qui roule seul. Chacun
  a son dessin dans le choix, son bruit de moteur et son avertisseur
  (cloche, trompe, corne, tut-tut), fabriqués par l'appareil. Ce sont des jouets « inspirés de » : ni
  logo, ni nom de marque, ni décoration recopiée. **Les couleurs du tram-train
  (gris clair, bandeau bleu nuit, face avant sombre) sont une palette sobre
  choisie sans photo de référence vérifiée : elles attendent l'avis du
  propriétaire.**
- Avec huit trains, le choix se range par trois sur un téléphone tenu debout,
  par quatre sur un écran moyen, en une seule rangée sur un écran large.
  **Sur un petit téléphone, ou un téléphone couché**, cette grille aurait
  caché la voie et les boutons ronds du haut (son, nuit, plein écran, et celui
  qui referme le choix) : les trains s'y rangent sur une seule ligne qu'on
  fait glisser du doigt. Un train coupé par le bord montre qu'il y en a
  d'autres, et le train déjà choisi est amené au milieu à l'ouverture. Les
  noms restent lisibles (jamais moins de 11 px) ; le plus long, « Train à
  grande vitesse », s'écrit sur deux lignes dans son bouton, ou sur une seule
  dans un bouton deux fois plus large quand la fenêtre est basse. Le lecteur
  d'écran dit le nom entier de chaque train.
- Sur un tout petit téléphone (320 sur 568), la vue du train est un peu plus
  haute : ses boutons du haut et ses commandes du bas ne se touchent plus.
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
- **Mes trains**, dans « Mes rails » : trois compteurs, avec les mêmes boutons
  plus et moins que les rails, pour dire combien vous avez de locomotives, de
  wagons de marchandises et de voitures de voyageurs. C'est gardé sur
  l'appareil avec la caisse. « Vider la caisse » range aussi les trains, et
  « Annuler ce changement » les rend. Un comptage par photo ne touche pas aux
  trains. Sur un téléphone, quelle que soit sa largeur, aucun nom de véhicule
  n'est coupé au milieu d'un mot : quand la place manque, le compteur passe
  sous le nom, pour les trois véhicules à la fois.
- Les coffrets Lillabo de 20 et de 45 pièces ajoutent aussi leur train, compté
  pour **trois véhicules** chacun : une locomotive et deux wagons. Ce décompte
  ne vient pas d'Ikea mais de descriptions trouvées ailleurs, et la
  répartition entre wagons et voitures est une supposition : c'est **à
  vérifier sur votre boîte**, et l'écran le dit.
- **En relief et depuis la locomotive, le train qui roule suit ce que vous
  avez compté.** La règle tient en une phrase : **la caisse dit combien de
  véhicules suivent, le train choisi dit à quoi ils ressemblent.**
  - Derrière la locomotive à piles, la vapeur et la diesel : les wagons puis
    les voitures comptés, chacun dans son genre, aux couleurs de la
    locomotive.
  - Derrière le train régional : autant de voitures à étage que de wagons et
    de voitures comptés. Derrière la locomotive de marchandises : autant de
    wagons, conteneurs et citernes.
  - **Le tram-train, le train à grande vitesse et l'autorail ne se défont
    pas** : ils gardent leurs quatre caisses, leurs trois véhicules, leur
    caisse unique, quoi qu'on ait compté.
  - Le train s'arrête à sept véhicules. Sur une voie qui ne se referme pas
    (un lien partagé peut en décrire une), il est raccourci pour tenir sur
    les rails posés.
  - Tant que rien n'est compté, chacun des huit trains reste comme il est
    dessiné.
  - « Mes rails » l'explique sous les trois compteurs.
- **La réussite se fête par le train.** Dès que la boucle se ferme dans
  l'atelier, le petit train part sur le circuit que l'enfant vient d'inventer,
  avant toute question sur son nom. Pareil au bout du guide de montage, quand
  toutes les pièces y sont. Le train part même si on l'avait arrêté la fois
  d'avant, et téléphone couché il roule à côté du bravo.

#### Préparations

- Le site mis en ligne refuse désormais tout script venu d'ailleurs, et les
  requêtes de la page (données, images, formulaires) ne sortent que vers le
  service du comptage. Ces règles n'empêchent pas la page d'être envoyée vers
  une autre adresse : c'est le refus des scripts étrangers qui protège.
- Si un écran plante malgré tout, l'application le dit et propose de repartir.

#### Corrections
- **« Vider la caisse » dit que les trains partent aussi** : le bandeau l'écrit,
  à côté du bouton « Annuler ce changement » qui les rend.
- **Les décors posés à la main suivent leur circuit.** Retouché dans l’atelier, il les emporte, et l’ancien
  garde les siens ; le même tracé tourné ou retourné les retrouve à leur place par rapport aux rails. Après
  une retouche, un tunnel ou un passage à niveau va sur la droite libre la plus proche ; s’il n’y en a plus,
  il ne suit pas.
- **Les tunnels posés dans « Décorer » sont comptés.** Sur la fiche, « Il
  prend », « Il reste » et la liste des pièces à sortir tiennent compte de
  chacun d’eux, dans la limite de ce que la caisse contient : le deuxième
  circuit ne les réutilise plus.
- **« Décorer » au clavier : on ne perd plus sa place.** Quand « Tunnel »,
  « Passage » ou « Annuler » s’éteint, il reste le bouton choisi au lieu de
  renvoyer en haut de la page.
- « Avec 2 droites longues de plus » : la longueur est écrite sous chaque droite proposée, comme dans
  « Mes rails ». Le trait seul ne disait pas laquelle chercher.
- **Jeu : en suivant le train ou dans la cabine, les panneaux ne cachent plus
  la voie.** De près, les panneaux de gare, les numéros d’aiguillage et les
  signes des voyageurs cessent de grossir. Vus d’en haut, rien ne change.
- **Poste de conduite : « Élan » ne fait plus croire à une panne.** Sur un
  train arrêté, la poignée s’éteint et le cran « 1 » clignote : c’est lui qu’il
  faut pousser pour partir.
- **Quand l'appareil ne peut plus rien enregistrer, l'application le dit** :
  mémoire pleine ou bloquée, ce qu'on fait se voit mais ne serait pas retrouvé.
  Une phrase mène à Réglages, « Enregistrer une copie ».
- **Taper « 2,5 » dans un nombre de pièces ne donne plus 25** : on garde le
  nombre avant la virgule. Des chiffres d’une autre écriture sont lus, et un
  texte sans chiffre ne retire plus la pièce de la caisse.
- **« 0,5 » dans un champ de nombre ne retire plus la pièce** : le nombre d’avant la saisie revient.
- **Dans « Mes rails », un deux-points ne commence plus une ligne** dans les avis du comptage par photo (ni le
  point d’interrogation de « Oublier ce comptage ? »).
- **Une sauvegarde abîmée n’est plus effacée.** Si ce que l’appareil a gardé ne se relit pas en entier, il
  est d’abord mis de côté, sans la clé d’analyse ; un avis, qui se ferme, le signale et mène aux Réglages, d’où on l’enregistre dans un fichier. Si la
  mémoire est trop pleine pour cette copie, l’application n’écrit rien par-dessus et le dit.
- **L’atelier tutoie l’enfant, comme les défis** : « Touche une pièce pour
  commencer », « Retire la dernière pièce »…
- **Le lien « Retour » en haut des écrans est plus haut** (60 px au lieu de 50) :
  plus facile à viser pour un petit doigt, sans rien déplacer autour.
- **Au bout du guide de montage, « Circuit terminé » se voit sans lire** : le
  cadre passe sur fond jaune avec une grande locomotive, comme à l'atelier.
- **Après un échange de rails, l’atelier et le jeu suivent.** « Modifier ce
  circuit » et « Piloter dans le jeu » partent des rails échangés, comme le
  plan, et non plus du circuit d’origine. Gardé depuis l’atelier, le nouveau
  circuit emporte les décors, et l’ancien garde les siens.
- **Jeu : les boutons ronds sont plus grands** (retour, vue, son, recommencer,
  train qui roule seul) : 60 px sur tous les téléphones. À texte très agrandi,
  le dernier ne sort plus de l’écran.
- **Jeu : un circuit gardé qui se recoupe ne se joue plus depuis le menu**, pas
  plus que depuis sa fiche : au croisement, les trains se seraient traversés.
  Le refus s’écrit sous les yeux de qui l’a choisi.
- **Jeu : « Arrêt » près d’un quai ne fait plus « Boum ! »** quand un wagon ou un
  autre train attend avant le quai : le train freine sur place au lieu de
  reprendre de l’allure pour aller se ranger.
- Sur un téléphone, les huit trains s'entendent aussi fort les uns que les
  autres ; plusieurs étaient presque muets.
- L'avertisseur passe au-dessus du train, qui baisse le temps qu'il sonne, et
  des appuis répétés ne s'empilent plus.
- Le tintement de la gare, les « hop » des voyageurs, la vache et les canards
  s'entendent par-dessus le train.
- Les crédits des sons ne montrent plus de noms de marques de train ni de
  chemin de fer repris des titres d'origine. La liste se déplie dans les
  Réglages, au lieu de repousser « Vos données » à plusieurs écrans.
- Image sortie de l'écran ou application en arrière-plan : les coups de
  clochette et de sonnette ne s'entassent plus pour sonner tous ensemble au
  retour.
- Plus de raccord qui gonfle dans le moteur de la diesel, ni de grondement à la
  fin de sa corne ; la vapeur n'est plus couverte par un souffle.
- **Depuis la locomotive, la vue reste dégagée** : le feuillage des arbres ne
  passe plus au-dessus des rails, et les plus grands se tiennent en retrait.
- **Sur un tout petit téléphone, on freine sans chercher le levier.** En montant
  dans la locomotive, l'arrêt, les vitesses et le klaxon étaient sous le bord de
  l'écran. La page se place maintenant toute seule pour les montrer.
- Dans une descente à pleine vitesse, l'aiguille du compteur passe la dernière
  graduation au lieu d'y rester collée.
- Sur un tout petit téléphone, l'aide « Glissez pour tourner autour » ne couvre
  plus le quai et ses voyageurs.
- **Le train reste où on l'a laissé.** Regarder le plan puis revenir le
  remettait au départ, sans ses voyageurs, et il oubliait qu'on l'avait envoyé
  à la gare.
- Un pouce posé sur l'image n'empêche plus l'autre main d'appuyer sur les
  boutons. La nuit, on voit les voyageurs du quai. « +2 montent ! » s'efface
  quand le train repart.
- **La petite carte dit où va le train.** Le rond a un nez, tourné vers
  l'avant ; un pont se dessine par-dessus la voie qu'il enjambe ; la gare se
  voit mieux. Et les tours restent affichés pendant l'arrêt en gare.
- « Voir dans ma pièce » sur iPhone : les roues du train gardent leurs couleurs,
  elles partaient blanches. Pas encore essayé sur un vrai iPhone.
- **Passage à niveau** : une barrière de chaque côté de la voie, et une vraie
  route de bitume avec sa ligne blanche, qui dépasse un peu de chaque côté. On
  le voit ainsi dans « Mes rails », sur le plan, dans le guide de montage, à
  l'impression et en relief, où le pays ne pousse plus sur la route.
- **Tapoter sur « Ajouter » n'ajoute qu'un coffret.** Cinq appuis d'un petit
  doigt en ajoutaient cinq. Pour en ajouter un second, il suffit d'appuyer de
  nouveau, posément ; deux coffrets différents comptent toujours tous les deux.
- **Les coffrets restent sous le doigt.** « Annuler ce changement » les poussait
  vers le bas, et l'appui suivant tombait sur un autre coffret. Il se range
  maintenant dans la barre du bas, à côté de « Chercher des circuits ».
- **Un coffret ajouté dix fois se rattrape dix fois.** « Annuler ce
  changement » ne défaisait que le dernier appui : un enfant qui tapait cinq
  fois sur « Ajouter » laissait une caisse fausse. Chaque appui défait
  maintenant un changement, jusqu'à vingt, même après avoir rouvert
  l'application. Un appui de trop ne fait rien, et un nombre corrigé à la main
  n'est jamais effacé. Un comptage par photo versé avant un coffret est rendu à
  relire quand on l'annule.
- **« Je les ai : les ajouter » se rattrape toujours depuis Idées.** Le message
  et son bouton « Annuler ce changement » disparaissaient dès qu'on ouvrait un
  circuit. Ils restent là au retour, tant que la caisse n'a pas rechangé.
- **« Enlever le drapeau » dit ce qu'il emporte** : pour un circuit monté plusieurs fois, « Tu as enlevé le drapeau et ses 3 montages. », avec « Annuler » à côté.
- **Quitter un circuit ramène là où l'on en était.** « Retour aux circuits » et
  le bouton retour du téléphone remettaient la liste tout en haut : il fallait
  redescendre jusqu'à la carte pour regarder la suivante. La carte ouverte se
  retrouve maintenant à la même hauteur, dans Idées, « Mes circuits » et les
  défis ; au clavier, on repart d'elle.
- Sur le plan, **le petit train ne disparaît plus au pied des rampes** : il
  roule sur la rampe dès qu'il la touche, à la montée comme à la descente.
- Dans les idées, **« Inventer un circuit » se voit dès l'ouverture**, en haut, à
  côté de « Je veux… ». Sur un téléphone, il passait sous le menu quand les
  circuits arrivaient.
- Le bouton pause du petit train ne dépasse plus de sa carte, sur un petit
  téléphone comme sur une tablette tenue debout.
- « Tout autoriser » est à côté de la demande qu'il efface : avec une demande,
  le premier circuit se voit plus haut.
- **« Garder », tapé deux fois, garde.** Un petit doigt tape souvent deux fois :
  le second appui défaisait le premier, et le circuit n'était pas gardé.
- **Dans « Réglages », une mesure ou une clé tapée ne se perd plus** si l'on
  change d'écran avant d'enregistrer : on la retrouve en revenant, et une ligne
  dit qu'elle n'est pas encore enregistrée.
- **L'application ouverte dans deux onglets garde ce qu'on fait dans chacun.** Un circuit reçu
  dans l'un disparaissait au premier appui dans l'autre : les deux se tiennent
  maintenant à jour. Le circuit posé dans l'atelier est le même partout. Si la
  même chose change des deux côtés au même instant, la dernière l'emporte.
- **Un lien s'ouvre même si l'appareil refuse de retenir quoi que ce soit**
  (mémoire pleine) : la page restait blanche.
- Un double appui sur la dernière pièce ne quitte plus la fête, ni dans le guide
  de montage, ni dans un défi.
- Une page rechargée pendant l'analyse d'une photo le dit à chaque fois : elle
  l'oubliait parfois, alors que l'analyse a pu être facturée.
- Dans « Ma collection », la vignette dit chaque sorte de rail qui manque, pas
  seulement la première. Et la copie de secours annonce aussi les étoiles et les
  circuits écartés, avant de les remplacer.
- **« Mes circuits » vide tutoie l'enfant**, comme les boutons en dessous.
- **L'application installée a une vraie icône.** Sur l'écran d'accueil d'un
  iPhone, l'icône était en SVG, que l'iPhone ne sait pas lire : il la
  remplaçait par une capture de la page. Sur Android, la même image servait
  entière et découpée en rond, où le haut de la locomotive pouvait être rogné. Il y a
  maintenant des icônes en PNG (192, 512, 180 pour l'iPhone) et une icône à
  part pour la découpe, dessin au milieu. Vérifié sur les fichiers, pas en
  installant l'application sur un vrai téléphone.
- Dans la locomotive, **les vitesses et le klaxon tiennent dans l'écran** : sur
  un téléphone avec les barres du navigateur, ils étaient hors de vue.
- Depuis la locomotive, **un doigt qui glisse fait de nouveau défiler la
  page** : la scène retenait le doigt, et ce qui était dessous (monter le
  circuit) ne se trouvait plus.
- Dans le guide de montage, **« Pièce posée » ne bouge plus** d'une pièce à
  l'autre (il sautait de 29 px selon la longueur de la consigne), il est plus
  gros, et « Je ne la trouve pas » se tient à l'écart : un doigt laissé en
  place ne déclare plus de pièces manquantes. Le guide s'ouvre en haut de page
  et tient dans l'écran d'un téléphone, même court (360 × 640) ; seuls les
  tout petits écrans (320 × 568) demandent encore de défiler.
- Qui reçoit un circuit par lien n'a pas de caisse : le bilan du montage ne
  lui demande plus de « corriger la caisse dans Mes rails ».
- « Vider la caisse » n'est plus collé à « Chercher des circuits ».
- Le train se tait quand sa scène sort de l'écran : on n'entend plus un train
  qu'on ne voit pas.
- En 320 px de large, les idées, « Mes circuits » et les listes de pièces ne
  dépassent plus de l'écran.
- **Au bout du guide, un second appui, même lent, ne marque plus le circuit** : « On l’a monté ! » prend la place de « Pièce posée », et un enfant qui retapait une demi-seconde plus tard plantait le drapeau sans le vouloir. Le bouton attend maintenant une seconde après la dernière pièce.
- « Voir dans ma pièce » (téléphone Android) : la caméra s'ouvrait mais rien ne se posait. Le viseur et le circuit étaient coupés de l'image, car la caméra ne montrait rien à moins de 5 mètres. Ils apparaissent maintenant, et la consigne dit où on en est : sol cherché, sol trouvé, circuit posé. Pas encore essayé sur un vrai téléphone depuis ce correctif.
- **À l'ouverture, l'écran ne se recompose plus** : il se dessinait d'abord avec
  les lettres de l'appareil, plus larges, puis avec les nôtres dès qu'elles
  arrivaient. Dans l'atelier, un message passait de trois lignes à deux et les
  pièces sautaient de 21 points sous le doigt. L'écran attend maintenant ses
  lettres (trois secondes au plus) avant de se montrer.
- **« Ma pièce », le bouton « Voir les circuits »** : sur un téléphone, la
  barre où il est collé laissait voir à travers elle le titre « Ajouter un
  meuble » et les boutons de meuble qui défilaient dessous. Elle a maintenant
  un fond plein et un filet au-dessus, comme la barre du comptage par photo.
- Avec un texte très agrandi, le menu du bas grandit : la fin de chaque page
  et le bouton qui reçoit le focus au clavier s'arrêtent maintenant au-dessus
  de lui, et au-dessus de la barre collée quand il y en a une. Ces places
  étaient des hauteurs fixes ; elles suivent désormais la hauteur mesurée du
  menu et de la barre.
- **Plusieurs meubles retirés d'affilée se rattrapent tous** : « Remettre le
  meuble » rend le dernier retiré, puis le précédent, et dit s'il en reste à
  remettre. Avant, seul le dernier revenait, sans que l'écran le dise. Un
  autre geste sur les meubles (ajout, glissé, quart de tour) met fin au
  rattrapage, comme avant.
- **La pièce effacée se retrouve après un rechargement** : « Remettre la pièce
  effacée » reste proposé dans Idées tant qu'aucune autre pièce n'est
  dessinée, même après avoir fermé la page.
- Sur un écran de 320 px de large, le bloc « Ma pièce » et les cartes d'idées
  dépassaient de 4 px à droite : ils tiennent maintenant dans l'écran.
- Dans le chapô de « Ma pièce », le deux-points ne peut plus passer seul à la
  ligne.
- En relief, un grand circuit regardé sur un téléphone tenu debout était
  délavé par la brume, presque effacé : la brume recule maintenant avec le
  regard, et la voie garde ses couleurs.
- En relief, la voie est centrée dans l'image de gauche à droite comme de haut
  en bas : un circuit plus proche d'un côté ne laisse plus une bande vide de
  l'autre, et il s'affiche plus grand.
- **Compter avec des photos : une réponse qui se termine par un morceau vide n'est plus jugée illisible**, le comptage qu'elle contenait était perdu alors que l'analyse était faite. Vérifié avec des réponses simulées seulement.
- **Le menu du bas** : sur un téléphone, « Mes circuits » et « Mes rails »
  passaient sous les roues des wagons, et sur un petit écran le mot « rails »
  disparaissait tout entier. Chaque wagon garde maintenant la place de ses
  roues sous son nom ; le menu y gagne un peu de hauteur (14 px sur un
  téléphone).
- Les champs de nombre de pièces gardent ce que vous tapez : plus de « 012 »,
  et taper sur un nombre le remplace au lieu de s'y ajouter.
- Sur un écran très étroit, ou avec un texte très agrandi, « Mes rails » ne
  déborde plus en largeur : les boutons « + » restent dans l'écran.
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
- Boîte pleine (200 circuits gardés) : « Garder ce circuit » dans l'atelier
  rangeait un circuit de plus, qui disparaissait au démarrage suivant.
  L'atelier le dit maintenant, et le circuit inventé y reste jusqu'à ce qu'une
  place se libère.
- Dans « Ma pièce », effacer le dernier chiffre d'une mesure puis le retaper
  faisait oublier tous les circuits déjà montrés dès que le nombre restant
  était lui-même une mesure (« 300 » devenu « 30 », puis « 300 »).
- Sur une idée, « Ne plus garder » pouvait retirer sans le dire un circuit
  inventé et nommé dans l'atelier, parce qu'il avait la même forme : son nom
  était perdu. La carte dit maintenant de quel circuit il s'agit.
- Inventer dans l'atelier un circuit de même forme qu'un circuit déjà gardé
  (le même rond tourné dans l'autre sens, par exemple) en rangeait un second :
  « Mes circuits » montrait deux ou trois ronds identiques, et l'idée jumelle
  n'avait pas son drapeau « Déjà monté ». Le circuit déjà gardé se rouvre, avec
  son nom et ses dates, et sa fiche dit qu'il n'a pas été rangé deux fois.
- Remettre aussitôt une pièce qu'on venait d'effacer pouvait laisser arriver
  des idées cherchées sans elle.
- « On l’a monté ! », une fois enfoncé, restait pâle comme un bouton éteint
  depuis l'arrivée de l'atelier : il reste plein et vert.
- Un « ! », un « cm » ou un guillemet ne se retrouvent plus seuls en début ou
  en fin de ligne. C'est vrai aussi dans « Ma pièce », sur les idées posées dans
  la pièce, dans la légende du plan et dans les réglages.
- À la fin du guide, l'application dit « tu » à l'enfant qui vient de monter
  (« Fais rouler le train », comme « Bravo, tu l'as monté ! ») et garde le
  « vous » pour le parent qui range la caisse et la boîte.
- Une mesure de place écrite « 1e2 » ou « 0x40 » était acceptée. Seuls des
  chiffres, avec une virgule au besoin, sont une mesure.
- À l'impression de la fiche, le titre d'un plan ne reste plus seul en bas de
  page.
- Sur un très petit téléphone (320 px de large), l'écran « Idées » débordait
  de 4 px : les cartes étaient coupées à droite et la page glissait de côté.
  Les cartes tiennent maintenant dans l'écran.
- Sur un téléphone, les boutons « + » et « − » de la caisse (et de la
  relecture d'un comptage) faisaient 44 px : ils en font de nouveau 49, plus
  faciles à toucher. Le nom de la pièce garde la même place ; c'est son petit
  dessin qui est un peu resserré.
- Dans « Mes rails », un nombre ne se sépare plus de son mot en bout de ligne
  (« 5 véhicules », « 36 pièces »), et un deux-points ne commence plus une
  ligne.
- Sur un téléphone lent, la vapeur battait au rythme des images et non à
  celui du train : les coups d'échappement et les clacs des rails arrivaient
  en retard, inégaux, et ne se resserraient presque plus quand le train
  accélérait. Les coups sont maintenant préparés plus à l'avance quand
  l'appareil peine, et gardent la mesure après un à-coup. Ceux qui étaient
  préparés sont retirés dès que le train s'arrête ou change de locomotive.
  Le « teuf » calculé, entendu tant que le vrai son n'est pas arrivé, alterne
  vraiment ses deux hauteurs.

#### Préparations techniques

- **La façon de publier une version est écrite** dans `docs/RELEASES.md` :
  numéros, étapes d’une release et maintenances du mois.
- Trois parcours qui rougissaient par moments sur les machines de mise en
  ligne attendent désormais ce qu'ils mesurent : le niveau des trains
  s'écoute une fois leur enregistrement arrivé, sur dix secondes ; les appuis
  répétés sur « Gare » partent de la page, sans attendre le test ; les niveaux sur
  téléphone se mesurent à l'horloge du son, et non plus au rythme de la page ; et le
  dessin d'un air aux clochettes a deux minutes au lieu d'une.
- Les niveaux des sons sont réglés à la mesure (`MIX`, `VOLUMES`) et un
  parcours les vérifie sur ce qui sort vraiment.
- Chaque véhicule se dessine en trois ou quatre objets au lieu d'une dizaine :
  l'image d'un circuit à pont avec le train le plus long passe de 127 objets à
  87, et le plafond vérifié à chaque changement de 130 à 100.
- Un changement repoussé arrête sa vérification précédente, et la version
  publiée n'est plus vérifiée deux fois : la file d'attente raccourcit.
- **Une mise en ligne commencée va au bout.** Chaque nouvelle fusion arrêtait
  la précédente : quand elles se suivaient de près, le site restait des heures
  sur l'ancienne version. La suivante attend maintenant son tour.
- Un parcours de la gare manquait parfois le train sur une machine lente, et
  arrêtait la mise en ligne. Il le guette maintenant à chaque image.
- Les parcours sur téléphone peignent un point par pixel au lieu de quatre :
  la vérification d'un changement est nettement plus rapide.
- Les bois peints de la voie se dessinent d'un seul trait : huit objets de
  moins par image sur un circuit à pont.
- Les parcours attendent jusqu'à 15 secondes l'état voulu, au lieu de 5, et
  ceux où le train fait un tour entier ont deux minutes : une machine chargée
  ne passe plus pour un défaut.
- **Audit complet du 26 décembre** : cinq regards de métier et quatre
  personas ont jugé toute l'application, captures et mesures à l'appui. Le
  rapport, ses constats classés et le cap proposé sont dans
  `docs/audits/2026-12-26-audit-complet.md`.
- Parcours ajoutés : Mes rails, fiche et guide, idées par deux, impression. Chacun a été vu rouge sur la
  version d'avant.
- `docs/SONS.md` tient la liste des sons : titre, auteur, adresse, licence,
  jour où la licence a été relue, extrait gardé. `outils/preparer-sons.sh`
  refait les fichiers. Des tests vérifient que cette liste, les fichiers et les
  crédits de Réglages disent la même chose, que le total reste sous 2 Mo,
  que rien n'est téléchargé avant l'ouverture de la vue en relief, et que le
  repli fonctionne quand un fichier manque, est abîmé ou que le réseau est
  coupé, et que les sons déjà entendus se rejouent sans réseau.
- `docs/SONS.md` donne l'empreinte SHA-256 de chaque fichier de son et la
  commande qui les refait ; un test recalcule les empreintes, et un autre
  refuse le retour du sifflet de studio écarté.
- Les parcours des sons écoutent maintenant ce qui est vraiment joué, et plus
  seulement ce que l'application en dit : la vitesse de lecture lue sur la
  boucle elle-même, la boucle comparée au fichier que le navigateur décode
  (raccordée, plus courte que lui, un nombre entier de battements pour la
  diesel), l'écart entre deux coups de vapeur et le départ de chaque note du
  carillon relevés sur l'horloge du son, pas sur celle de la machine. Un
  fichier abîmé déjà rangé sur l'appareil doit en disparaître. La corne et le
  sifflet sont attendus avant d'être essayés, et tant qu'ils ne sont pas
  arrivés c'est bien l'avertisseur fabriqué qui sonne. La règle qui limite les
  sorties du site est comparée en entier : un hôte ajouté à la suite fait
  échouer le test. Sept protections retirées exprès font chacune échouer un
  parcours.
- Les sons et les idées variées ont été réunis : après un rechargement, les
  parcours des sons prennent eux aussi le premier circuit du nouveau lot, et
  les crédits des sons dans Réglages gardent les espaces du français (pas de
  guillemet ni de deux-points seul en bout de ligne).
- Le parcours de la cabine ouvre « Le huit » par son lien : le train part du pied de la rampe, et le parcours ne dépasse plus son délai sur GitHub.
- Les parcours du train ne comptent plus sur l'ordre des idées : après un
  rechargement ils prennent le premier circuit du nouveau lot, et ceux qui
  mesurent le pont ou le ciel ouvrent le huit par son lien. Celui du grand
  circuit en relief mesure la voie sans les boutons posés sur la scène.
- Le parcours qui vérifie que « Finir tout seul » ne fige pas l'écran ne
  dépend plus de la vitesse de la machine : il avait empêché une mise en ligne
  parce que la recherche y était trop rapide.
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
- Les idées variées, « On l’a monté ! », l'atelier, le comptage par photo et
  « Ma pièce » ont été réunis : des tests et des parcours vérifient qu'ils
  tiennent ensemble (une idée déjà montée dans une pièce meublée, un circuit
  inventé puis fêté, la mémoire des idées quand la pièce change).
- Chaque règle du choix des idées a son test, vu échouer quand on retire la
  règle. Les tests lents ont une minute au lieu de cinq secondes, pour ne plus
  échouer sur une machine chargée.
- Les parcours de l'atelier sont joués sur téléphone et sur ordinateur, et
  ses tests ont été vérifiés comme les autres, en abîmant le code exprès.
  S'y ajoutent des parcours sur petits téléphones, en fenêtre basse au
  clavier et avec un texte agrandi à 200 %.
- Des parcours automatiques jouent « Ma pièce » sur téléphone et sur
  ordinateur : saisie touche par touche, glissé, clavier, rattrapages, pièce
  modifiée pendant une recherche, écran bas, boutons jamais sous la barre.
- Des parcours automatiques jouent « Mes trains » sur téléphone (390 × 844 et
  320 × 568) et sur ordinateur : compteurs, coffrets, annulation, anciennes
  sauvegardes, clavier, aucun mot coupé, rien sous le menu, et le train en
  relief compté véhicule par véhicule, y compris le plus long. Les largeurs
  360, 412 et 414 px, où des noms étaient coupés, y sont mesurées aussi, comme
  la taille des boutons plus et moins et les espaces insécables.
- Un parcours compte quatre véhicules puis passe d'un train à l'autre : quatre
  voitures à étage, quatre wagons, la rame entière du tram-train, du train à
  grande vitesse et de l'autorail, puis de nouveau les wagons et la voiture
  comptés derrière la diesel.
- En relief, les parcours lisent ce que chaque véhicule **est** sur l'objet
  dessiné, et non plus sur la liste qui a servi à le commander : une voiture
  dessinée en wagon ferait échouer un parcours. Un autre ouvre une voie qui ne
  se referme pas et compte les véhicules du train.
- Les parcours automatiques prenaient 19 minutes sur GitHub, et la mise en
  ligne les rejouait. Ils sont maintenant répartis sur quatre machines qui
  tournent en même temps, dans la porte comme dans la mise en ligne, et le
  navigateur de test est gardé d'une fois sur l'autre au lieu d'être
  retéléchargé. Aucun parcours n'est retiré ni raccourci : tous sont
  toujours joués, un quart par machine. Un seul contrôle final, « porte », reste
  rouge dès qu'une machine échoue, et le site n'est publié que si les quatre
  sont vertes. Un test relit ces réglages à chaque passage.
- Ce test laissait passer quinze sabotages des réglages de GitHub, essayés
  exprès : parcours filtrés ou sautés, échec toléré, contrôle « porte »
  toujours vert. Il joue maintenant pour de bon le script du contrôle
  « porte » dans ses seize cas (vert seulement si tout a réussi ; une machine
  rouge, annulée ou sautée bloque) et exige les commandes exactes. Les quinze
  sabotages le font rougir.
- Ce que coûte chaque fichier de parcours, mesuré ici sur une machine
  partagée et chargée (les 348 parcours d'alors, 12 min 24 s à deux à la
  fois, 1 428 s en les mettant bout à bout) : le train en 3D 877 s pour 46 parcours (61 %
  du temps, 19 s par parcours), le comptage 189 s pour 112 (13 %), l'atelier
  155 s pour 110 (11 %), les parcours généraux 117 s pour 42 (8 %), la pièce
  89 s pour 38 (6 %). Les autres parcours durent 1,4 à 2,8 s chacun.
- Le choix des huit trains est vérifié sur huit tailles d'écran, du plus
  petit téléphone (320 sur 568, debout et couché) à l'ordinateur : boutons
  ronds toujours touchables, noms lisibles et dans leur bouton, dessin dans
  son bouton, moins d'un tiers de la vue cachée.
- Chaque avertisseur fabriqué par l'appareil a ses notes vérifiées (cloche,
  trompe, corne, tut-tut, et les quatre d'origine, sifflet et corne compris
  quand leur enregistrement manque) : aucun des huit ne sonne comme un autre.
- Le test qui écoute le niveau des huit trains dépassait sa limite de deux
  minutes sur une machine chargée. Il est coupé en trois parcours plus
  courts ; chaque train doit maintenant rester à moins de 4,8 décibels de la
  locomotive à piles, ce qui est plus exigeant qu'avant.
- La vue depuis la cabine du tram-train a son test, et celle du train
  régional est maintenant gardée sur ordinateur comme sur téléphone.
- L'écart entre les véhicules d'un train a ses tests : 62 puis 54 mm pour les
  trains d'origine, et jamais deux véhicules qui se chevauchent.
- Trois vérifications de plus sur « Ma pièce » : un glissé interrompu par le
  téléphone s'arrête là, le meuble qui reçoit le focus au clavier devient le
  meuble choisi, et l'écran est regardé à la largeur d'une tablette (820 px).
  Les deux premières ont été vérifiées en abîmant le code exprès.
- La place gardée au-dessus des barres collées est maintenant vérifiée pour
  de bon : dans « Ma pièce » et dans le comptage par photo (photos choisies,
  puis relecture), un bouton ou un champ glissé derrière la barre doit en
  ressortir dès que le clavier s'y pose, avec le menu normal comme avec un
  menu agrandi. Les trois parcours ont été vus échouer en abîmant le code
  exprès (place remise à une hauteur fixe, mesure de la barre retirée).
- Quatre protections qui n'avaient pas de test en ont un, vu échouer en
  abîmant le code : la mémoire gardée quand un comptage par photo remplace la
  caisse, l'avis de boîte pleine qui part avec son lot, la phrase « Pas d'idée
  nouvelle pour l'instant dans cette pièce », et les circuits montés qui
  reviennent après tous les autres.
- Le parcours qui vérifie que la vapeur bat plus serré à grande vitesse, et
  celui du moteur de la diesel, roulent maintenant sur un rond à plat ouvert
  par son lien : sur « Le huit », la rampe et les virages changent l'allure,
  et deux mesures n'étaient comparables que par chance. Ils comparent l'écart
  entendu à celui que la vitesse demande, à 5 % près, sur les seuls coups
  partis après le changement d'allure. Un nouveau parcours occupe la page un
  quart de seconde d'affilée, comme un appareil qui peine, et exige que les
  coups gardent leur écart ; il a été vu échouer avant la correction, comme
  les tests du calcul de l'avance.

### Le moteur

#### Nouveautés

- **Un « géant » fait de deux moitiés identiques** tournées d’un demi-tour : la
  boucle se referme exactement, quelles que soient les mesures des rails. Il
  choisit ses dents, ses vagues et un pont d’après la caisse et la pièce.
- **Le moteur sait remplacer un rail qui manque** : deux petites courbes pour
  une grande (et l’inverse), des droites de même longueur pour une droite, sans
  toucher au pont, et seulement si la boucle se referme encore. Les longueurs
  sont celles des réglages : avec les rails Lillabo, deux droites longues ne
  valent pas trois courtes ; avec les cotes Brio, si.
- **Les décors posés à la main** : la gare se range au bord de la voie, le tunnel et le passage à niveau sur
  une droite qu’aucun autre rail ne gêne, les arbres et les bêtes à côté de la voie, au plus près du doigt.
  Ils sont gardés avec le circuit et suivent de nouvelles mesures.
- **Où poser les jouets du décor** : à côté de la voie, hors du pont, des
  pièces qui débordent, de la gare et du reste du paysage ; les hauts et les
  grands arbres se tiennent à l'écart du rail.
- Le jeu de la gare : où s'arrêter le long de la voie, qui monte et quand le
  quai se remplit à nouveau.
- Le moteur sait chercher ce qui manque à une caisse : il essaie d'ajouter deux
  droites, deux courbes, deux rampes, un tunnel ou des piliers, et retient ce qui
  donne le plus de formes différentes. Des rampes qui dorment faute d'appui
  passent d'abord : il propose alors de quoi tenir le pont.
- Les défis (`src/domaine/defis.ts`) : pour chaque règle, le moteur cherche un
  circuit qui la respecte avec la caisse ; sans solution, le défi n'est pas proposé.
- Le moteur sait dénombrer tous les circuits à plat d'un petit coffret
  (`src/domaine/collection.ts`), sans en oublier : un essai de toutes les suites
  possibles, sans raccourci, trouve les mêmes. La planche suit le type de rails,
  Ikea ou Brio, pas la mesure au millimètre.
- « Je veux… » peut écarter pour de bon des circuits : ceux qu'on ne veut plus
  voir, et ceux qu'on a déjà montés.
- **Une copie de secours se lit avec prudence.** Le fichier de copie porte la
  caisse, les véhicules, les mesures, les circuits gardés, la pièce et le
  circuit de l'atelier. Un fichier vide, trop gros, abîmé, venu d'ailleurs ou d'une
  version plus récente est refusé avec sa raison ; ce qu'il contient d'inconnu
  est écarté, et il ne peut ni rouvrir l'atelier ni relancer un montage.
- L'avancement du guide de montage (le circuit, la pièce où l'on en est, les
  pièces introuvables) est gardé sur l'appareil et relu avec prudence : un
  avancement abîmé ou d'un autre circuit est ignoré.
- Le chemin du petit train sur le plan : pour chaque distance parcourue, où
  il se trouve, vers où il regarde, sur quelle pièce il roule et s'il est
  monté sur un pont (`src/domaine/trajet.ts`).
- **Les vraies cotes des rails Lillabo.** L'application partait des cotes
  d'une autre marque : droite longue de 216 mm, virage de 182 mm de rayon. Elle
  part maintenant de celles des rails Ikea : droite longue 205 mm, droite
  courte 146 mm, virage de 205 mm de rayon (un rond de huit courbes fait 45 cm
  de large, plus 41). Les tailles annoncées collent enfin au tapis. Ces cotes
  viennent de relevés publiés, pas encore de notre règle : « Mesurer mes
  rails », dans les réglages, reste le dernier mot. Une caisse dont les rails
  n'ont jamais été mesurés passe toute seule aux nouvelles cotes ; des rails
  mesurés ne bougent pas. Un circuit gardé qui mélangeait droites longues et
  courtes peut ne plus se refermer : avec de vrais rails Lillabo, il ne se
  refermait pas non plus.
- **Les vrais coffrets.** « Ajouter un coffret » met ce qu'il y a vraiment
  dans la boîte : 20 pièces = douze courbes, deux droites, deux rampes et un
  tunnel ; 45 pièces = la même chose avec quatre droites, la gare et six
  arbres ; 50 rails ; le lot de 10 rails ; le pont (deux rampes, une droite,
  deux piliers). Les aiguillages et les mini-droites du coffret de 50 ne sont
  pas encore comptés. Le détail et les sources sont dans `docs/COFFRETS.md`.
- Les pièces de la maison vont avec les rails Ikea : un passage à niveau ou
  deux très petites droites (14,4 cm) prennent la place d'une droite courte
  (14,6 cm). Les droites de 10,8 cm et les mini-droites à deux creux ou à
  deux boutons ne remplacent plus une droite longue, sauf si vos rails,
  mesurés, font bien 21,6 cm ; « Je veux… » ne les propose plus dans ce cas.
- Un pont peut reposer sur un tunnel, là où une voie passe dessous bien au
  milieu et en travers ; un tunnel en trop tient lieu de pilier. Un appui qui
  tomberait de biais sur une voie reste refusé.
- Une forme de plus, « Le papillon » : deux boucles de six courbes, croisées
  sous un pont de deux rampes. Le double huit et la chenille savent aussi se
  croiser sur des tunnels quand la caisse en a.
- La recherche de circuits sait ne rendre que ceux qui contiennent au moins les
  pièces demandées : elle pose les pièces de la maison autant de fois qu'il
  faut et place plusieurs tunnels. Quand un premier essai n'en trouve aucun,
  elle en tente quelques autres, toujours les mêmes ; puis elle donne le nombre
  le plus proche. Sans demande, les idées sont exactement les mêmes
  qu'avant.
- Les pièces de la maison entrent dans la recherche de circuits sans changer
  les formes : une fois le circuit dessiné en droites longues et courtes, une
  droite est remplacée par des pièces qui font la même longueur à elles
  toutes (à 2,5 mm près), puis la fermeture est vérifiée comme avant. Un
  circuit proposé se referme donc toujours. Sans pièce nouvelle dans la
  caisse, les idées sont exactement celles d'avant.
- Les pièces qui dépassent du rail (passage à niveau, aiguillage, pont à
  arcs, clochette) ne sont posées qu'au sol, loin d'une rampe, et seulement là
  où aucune autre voie ne passe à côté ni au-dessus.
- Le moteur dit ce qu'il faut sortir de la caisse pour un circuit, tunnel
  compris quand une droite peut le porter, et compte les droites qui manquent
  à un circuit refait pour l'atelier. Il donne aussi la longueur de chaque
  pièce telle qu'on l'écrit, au centimètre : une seule règle d'arrondi.
- Les deux mini-droites (deux creux, deux boutons) ne servent qu'ensemble,
  l'une derrière l'autre : le moteur ne sait pas ce qu'est un tenon, et l'une
  sans l'autre empêcherait la boucle de s'emboîter.
- Un circuit qui emploie ces pièces se partage par lien et reste dans la
  mémoire des circuits déjà montrés ; « Modifier ce circuit » le rouvre dans
  l'atelier en droites longues et courtes de même longueur.
- Les règles du son : la vitesse de lecture du moteur et le rythme de la
  vapeur selon la vitesse du train, et le raccord d'une boucle (la fin fondue
  dans le début, pour qu'on n'entende pas la reprise).
- La mesure du battement d'un moteur : à partir de l'enregistrement, le
  moteur sait dire toutes les combien de secondes le bruit gonfle et retombe,
  ou qu'il ne bat pas. Elle sert à vérifier qu'une boucle ne coupe pas un
  battement en deux.
- Le carillon de gare est écrit note par note, et un test prouve qu'il ne
  reprend aucune note de l'indicatif de la SNCF (do, sol, la bémol, mi bémol),
  et qu'il n'en est pas une transposition. Son rythme (long, bref, bref, long)
  est vérifié aussi ; celui de l'indicatif n'a pas été relu sur une partition.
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
- Dans une pièce dessinée, la variété tient toujours : le calcul reçoit à la
  fois la pièce et ce qui a déjà été montré ou monté. Six circuits par lot, le
  plus grand d'abord, aucun déjà vu tant qu'il en reste, et tous posés sans
  toucher un mur ni un meuble (le plus grand est alors bien plus petit que la
  caisse).
- Les règles de l'atelier : pour chaque pièce, ce qu'il en reste dans la
  caisse et si elle peut se poser là. Pas de virage en haut du pont ; on ne
  monte que s'il y a deux rampes et un pilier pour redescendre ; un circuit
  s'arrête à 400 pièces.
- L'état de la boucle : ce qu'il manque pour la fermer, si deux voies se
  touchent et où, si un pilier du pont tomberait sur la voie du dessous. Un
  circuit que l'atelier dit fermé se monte donc vraiment.
- Le calcul de « Finir tout seul » : il cherche la suite de pièces qui ramène
  la voie au départ, sans chevauchement, avec ce qui reste dans la caisse. Sur
  vingt-quatre débuts variés avec une grande caisse, il en referme vingt-deux.
  Il renonce plus souvent avec un petit coffret ou sur une voie très
  tortueuse ; il sait alors dire si ce sont les courbes ou les pièces qui
  manquent. Il referme aussi un circuit en huit qui passe sur un pont, même
  quand il ne reste aucune droite dans la caisse, et ne lui reproche plus de
  manquer de courbes.
- La règle du train : une seule locomotive, toujours présente, puis autant de
  véhicules que de wagons et de voitures comptés, dessinés comme le veut le
  train choisi ; les rames qui ne se défont pas (tram-train, train à grande
  vitesse, autorail) gardent leur composition ; sept véhicules au plus ; et le
  train compté est raccourci
  tant qu'il ne laisse pas au moins 6 cm de voie libre entre son dernier
  véhicule et sa locomotive. **Il ne se mord donc jamais la queue**, même sur
  le plus petit rond de huit courbes, où le train de sept véhicules (39 cm)
  tient largement sur les 114 cm de voie. S'il faut en retirer, c'est au genre
  le plus nombreux : il reste des wagons et des voitures.
- Sur une voie qui ne se referme pas, la longueur qui compte pour le train est
  celle des rails posés, et non le tour complet, qui revient au départ par le
  vide : sur une seule droite longue (22 cm), le train compté s'arrête à une
  locomotive et un véhicule, au lieu de six véhicules plus longs que le rail.

#### Préparations

- La caisse connaît les deux aiguillages en Y (« à un bouton » et « à deux
  boutons »), comptés sans entrer dans les circuits. Leur forme, déduite d'une
  photo, est notée pour le jour où ils serviront.
- Toutes les mesures relevées sur photo sont écrites à un seul endroit du
  catalogue, marqué « à confirmer à la règle » : une mesure prise pour de
  vrai s'y corrige d'un chiffre. Le rail à clochette, déjà dans les caisses
  gardées, y devient un rail de 7,2 cm ; aucun identifiant n'a changé.
- Chaque train connaît **sa vitesse la plus grande**, en kilomètres à l'heure,
  pour un futur compteur de vitesse : 100 pour le tram-train, 160 pour le
  régional à étage, 140 pour la locomotive de marchandises et l'autorail
  (vitesses des trains qui les inspirent). Celles de la locomotive à piles
  (80), de la vapeur (120), de la diesel (140) et du train à grande vitesse
  (320) sont des ordres de grandeur choisis, pas des relevés. Rien ne
  l'affiche encore.
- Chaque train connaît aussi son nombre de voitures : trois derrière la
  cabine du tram-train, aucune derrière l'autorail, deux pour les autres.
- Un appareil qui avait gardé le « train rapide » retrouve le train à grande
  vitesse : l'ancien nom est encore reconnu à la lecture.
- La date du dernier montage et le nombre de fois sont rangés avec le circuit
  gardé : une seule liste sur l'appareil, pas de liste à part pour les circuits
  montés. Un même circuit est reconnu à sa forme, d'où qu'il vienne.
- La boîte garde 200 circuits. Pleine, elle le dit au lieu de fêter un circuit
  qu'elle ne pourrait pas garder.
- Les circuits gardés avant cette nouveauté restent là, simplement « À monter ».
- Le circuit en cours et celui mis de côté sont relus à chaque démarrage : une
  donnée abîmée sur l'appareil est remise d'aplomb au lieu de bloquer
  l'atelier.
- Les circuits proposés **tiennent dans la pièce sans toucher un mur ni un
  meuble** : le calcul essaie de les poser tels quels, tournés, ou en biais, et
  ils peuvent passer autour d'un meuble. Il trouve aussi un passage étroit
  entre deux meubles dans une très grande pièce.
- Quand rien ne tient, le calcul sait dire pourquoi : la caisse, la taille de
  la pièce, ou les meubles.
- Les trains comptés entrent dans les données gardées sur l'appareil. Une
  sauvegarde d'avant « Mes trains » se relit telle quelle, avec zéro véhicule ;
  des nombres abîmés sont ramenés entre 0 et 99 sans toucher aux rails.

#### Corrections

- **Un « T » ou un « U » qui se referme à 8 mm tout juste est fermé aussi dans l'atelier** : sa fiche le disait fermé, et « Modifier ce circuit » affichait « Encore 1 cm pour fermer la boucle ». Reçu par un lien, il se range aussi dans « Mes circuits ».
- **Les longueurs des pièces de la maison ont été relevées au mètre** (lu sur
  des photos) : petite droite 10 cm au lieu de 11, très petite droite et
  mini-droites 5 cm, clochette 5 cm, passage à niveau 10 cm, grand pont 24 cm.
  Un circuit déjà gardé qui emploie ces pièces peut ne plus se refermer.
- **Les idées gardées avant la mise à jour** sont recalculées si l'une d'elles
  ne se referme plus.
- **« Je veux… » ne propose une petite pièce que si la caisse a de quoi
  compléter sa longueur** (un passage à niveau veut une très petite droite, par
  exemple). « Modifier ce circuit » ne supprime plus le passage à niveau : il
  devient une droite courte.
- **Dans le guide de montage, la flèche ne cache plus les pièces courtes.**
- **Un lien de caisse ouvert depuis une fiche, le guide ou le comptage par
  photos n'est plus perdu**, et ses deux réponses restent visibles sur un petit
  téléphone.
- **La très grande droite compte parmi vos rails**, et sa ligne dit qu'aucun
  circuit ne s'en sert encore.
- **Les petites droites restent dans les idées** : l'application accepte 5 mm
  de jeu entre une droite et les pièces qui la remplacent, au lieu de 2,5.
- Autour d'un passage à niveau, le pays laisse la route libre : ni arbre ni
  maison dessus ou juste au bout.
- Un circuit qui se referme avec exactement 8 mm de jeu, ce que le bois
  tolère, était refusé à un cheveu près. C'est le cas du U et du T avec les
  rails mesurés : ils sont proposés.
- Avec certaines mesures de rails, « Le huit » posait le pilier du pont en
  plein sur la voie du dessous : ces circuits ne sont plus proposés.
- Les circuits gardés en double, vides ou démesurés dans les données de
  l'appareil sont écartés à la lecture.
- Quand deux circuits gardés ont la même forme (une sauvegarde d'avant), c'est
  celui qui a été monté qui dit si la forme l'a été.
- Un nom de circuit trop long n'est plus jamais coupé au milieu d'un émoji,
  y compris quand on retouche un circuit reçu.

#### Préparations techniques

- Les décors d’un tracé se lisent sous toutes ses écritures (`decor-suit.ts`) ; le circuit en cours retient
  les lettres de celui qu’on retouche quand l’atelier a refait ses pièces. Rien ne change dans ce qui était
  déjà gardé.
- Les deux tests les plus longs (« Finir tout seul » sur vingt-quatre débuts,
  et les piliers du solveur) ont maintenant leur propre délai : ils
  n'échouent plus par simple lenteur de la machine.
- Un test surveille le temps de recherche dans une pièce très encombrée.
- Le test qui vérifie que le calcul des chevauchements reste court sur une
  très longue voie compte désormais le travail fait au lieu de le
  chronométrer : il échouait par moments sur une machine occupée et pouvait
  bloquer une mise en ligne.
- La liste de ce que « D'autres idées » écarte (déjà montrés, puis déjà
  montés) est faite à un seul endroit, le même pour l'écran et pour les tests.
- Le placement de la gare et du tunnel, et la mesure des virages et des
  pentes, ont de nouveaux tests : on a vérifié, en abîmant le code exprès, que
  douze protections sur douze font échouer un test quand on les retire.

### Connu, pas encore fait

- Les pièces de la maison : leurs longueurs viennent d'une photo (± 10 %) et
  ne sont pas mesurées. Si une pièce est en vrai plus longue ou plus courte,
  un circuit proposé avec elle peut forcer ou bâiller : à confirmer à la
  règle, puis à corriger dans le catalogue. L'application n'a pas encore de
  réglage pour saisir soi-même la longueur mesurée. L'écran dit « un
  centimètre ou deux » : le grand pont peut s'écarter de 3 cm.
- « Modifier ce circuit » refait les pièces spéciales en droites longues et
  courtes sans regarder ce que la caisse contient : l'atelier le dit et
  compte les droites qui manquent, mais ne cherche pas un autre découpage.
- La deuxième sortie d'un aiguillage et les sorties de la plaque tournante ne
  sont pas calculées : pas encore de voie de garage ni de circuit à plusieurs
  boucles. La plaque tournante se compte, mais aucune idée ne l'emploie (sa
  mesure, entre 14,5 et 15 cm, ne tombe sur aucune droite, et ses sorties
  opposées auraient le même bout).
- Le grand pont à trois arcs (environ 30 cm, au sol ou sur des piliers) se
  compte et sait se dessiner, mais aucune idée ne l'emploie : sa longueur ne
  s'accorde avec aucune somme de droites.
- Tenons et trous ne sont pas modélisés. Seule précaution : les deux
  mini-droites vont toujours par paire. Le sens d'emboîtement des aiguillages
  (tenon ou trou à l'entrée) n'est pas vérifié.
- Le tunnel est annoncé « à sortir » dès que le plan le montre ; le guide de
  montage ne le compte pas parmi ses étapes.
- L'atelier ne pose pas encore les pièces nouvelles : sa palette reste aux
  huit gestes, et « Finir tout seul » ne se sert que d'eux.
- Avec des rails recalés dans Réglages sur d'autres longueurs que 21,6 et
  14,4 cm, les pièces nouvelles ne tombent plus juste : elles restent dans la
  caisse et aucune idée ne les emploie.
- En relief, le tunnel reste le tunnel de verdure du paysage, que la caisse
  en ait un ou non ; le plan, lui, montre le tunnel de la caisse. Le guide de
  montage ne dit pas quand le poser.
- La montée photographiée (pièce longue et arquée d'environ 25 cm) est
  comptée comme la « Rampe de pont » déjà connue, dont la longueur est réglée
  sur celle de la droite longue : à confirmer à la règle elle aussi.
- Les dessins des pièces nouvelles n'ont été jugés que sur captures d'écran
  (390 × 844, 320 × 568, 1280 × 800), pas par un enfant ni sur un vrai
  téléphone.
- **Les nouveaux sons n'ont été écoutés par personne** : les extraits ont été
  choisis à la mesure, pas à l'oreille, et jamais sur un vrai téléphone. À
  écouter avant de les mettre en ligne.
- Le deux tons de la grande vitesse et la trompe du train à étage sont une
  vraie corne rejouée à deux hauteurs.
- Les sons ne sont gardés pour l'usage sans réseau qu'après une première
  écoute avec du réseau : un train jamais choisi fait entendre, hors
  réseau, un bruit fabriqué.
- Les quatre machines des parcours ne sont pas chargées pareil : le partage
  se fait au nombre de parcours, pas à leur durée, et ceux du train en 3D
  tombent tous sur deux machines (environ 562 s et 590 s de parcours, contre
  141 s et 145 s pour les deux autres). L'attente est donc divisée par deux
  et demi environ, pas par quatre. La durée réelle sur GitHub n'a pas encore
  été relevée.
- Sur une machine très chargée, quatre parcours ont échoué une fois sur
  trois passages complets : ils laissent cinq secondes à la vue en relief ou
  à la recherche de circuits pour apparaître, et c'était trop court ce
  jour-là. Rejoués deux fois de suite, ils sont passés.
- Dans une pièce très encombrée (une douzaine de meubles), la recherche des
  circuits peut prendre plusieurs secondes.
- Le glissé des meubles au doigt n'a pas encore été essayé sur un vrai
  téléphone ; la barre « Voir les circuits » à fond plein non plus.
- Après « Remettre le meuble », le clavier se pose sur le meuble remis : pour
  remettre le suivant, il faut revenir au bouton.
- Sur un très petit téléphone (320 × 568), le plan, le message et les boutons
  du meuble ne tiennent pas ensemble à l'écran : après un ajout on voit le
  meuble et le message, et « Tourner » demande de faire défiler.
- Le comptage par photo n'a pas encore été essayé avec de vraies photos : sa
  justesse n'est pas connue, et son prix n'a pas été relevé sur une vraie
  facture. Relisez toujours le résultat.
- Deux onglets ouverts ne partagent pas la caisse : le dernier qui la modifie
  l'emporte.
- Une clé gardée sur l'appareil reste lisible par les autres sites publiés à
  la même adresse : seul un nom de domaine propre à TchouTchou l'isolerait.
- Le bouton « retour » du navigateur ne revient pas d'une étape du comptage à
  la précédente.
- Sur un très petit téléphone (320 sur 568), « Tout effacer » et « Reprendre
  mon circuit » sont encore sous le bas de l'écran : il faut faire défiler.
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
- Un meuble déplacé, puis remis à sa place seulement après avoir regardé
  d'autres idées, a déjà fait repartir la mémoire des idées de zéro.
- Un circuit inventé qui a la forme d'un circuit déjà gardé ne peut pas
  recevoir un second nom : c'est le circuit gardé qui se rouvre, sous le sien.
- Sur une idée, « Ne plus garder » retire encore le circuit gardé de même
  forme, quel que soit son nom : la carte le nomme, et « Garder » le reprend
  tel quel tant qu'on ne change pas d'onglet.
- Le son du train n'a été écouté par personne : les niveaux sont réglés à la
  mesure, pas à l'oreille. Reste à l'écouter pour dire s'il est agréable.
- La cloche du tram-train et les avertisseurs des trois autres nouveaux trains
  sont inventés : aucun n'a été réglé d'après un enregistrement, ni écouté.
- Les formes des nouveaux trains viennent de descriptions, pas de plans : le
  nez et les couleurs du tram-train restent à comparer à des photos.
- Sur un grand téléphone tenu debout (390 sur 844), le choix des huit trains
  prend trois rangées : avec les commandes, il cache un peu plus de la moitié
  de la vue tant qu'il est ouvert.
- La ligne de trains qu'on fait glisser n'a été essayée qu'avec un doigt
  simulé, jamais sur un vrai téléphone ni avec un lecteur d'écran.
- Le train vivant, le décor, le plein écran et le son n'ont pas encore été
  essayés sur un vrai téléphone.
- En plein écran, on ne peut pas passer de « En relief » à « Dans la
  locomotive » : il faut d'abord en sortir.
- Le train qui passe devant la gare ne s'y arrête pas de lui-même : on appuie
  sur « Gare », ou sur « Arrêt » un peu avant le quai.
- La fluidité n'est mesurée que dans le navigateur de test, sans carte
  graphique. Elle reste à mesurer sur un vrai téléphone.
- En relief, le train reste petit sur un téléphone tenu debout : la voie y
  est bornée par la largeur de l'écran. Un plan rapproché sur la locomotive
  à l'ouverture reste à faire.
- La vue 3D pèse lourd à télécharger la première fois (environ 650 ko).
- Le contenu en véhicules des coffrets Lillabo n'a pas été vérifié sur une
  vraie boîte.
- On ne choisit pas encore l'ordre des véhicules du train, et une seule
  locomotive roule, même si vous en avez compté plusieurs.
- Le comptage par photo ne reconnaît pas les véhicules : ils se comptent à la
  main.
- « Mes trains » n'a pas encore été essayé sur un vrai téléphone ni avec un
  lecteur d'écran réel.
- Dans « Mes rails », « Clochette Brio » est encore coupé au milieu du mot à
  certaines largeurs : sur ordinateur, sur tablette, et sur un téléphone de
  345 à 368 px de large. Les noms des véhicules, eux, ne le sont plus.
- Une rame qui ne se défait pas n'est pas raccourcie sur une voie qui ne se
  referme pas : sur un seul rail ouvert par un lien, le tram-train dépasse.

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
