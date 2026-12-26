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
- **En relief et depuis la locomotive, le train qui roule est fait des
  véhicules comptés** : une locomotive devant, puis les wagons, puis les
  voitures, aux couleurs de la locomotive choisie. Il s'arrête à sept
  véhicules. Sur une voie qui ne se referme pas (un lien partagé peut en
  décrire une), il est raccourci pour tenir sur les rails posés. Tant que rien
  n'est compté, il reste comme avant : la locomotive et ses deux véhicules
  habituels.

#### Préparations

- Le site mis en ligne refuse désormais tout script venu d'ailleurs, et les
  requêtes de la page (données, images, formulaires) ne sortent que vers le
  service du comptage. Ces règles n'empêchent pas la page d'être envoyée vers
  une autre adresse : c'est le refus des scripts étrangers qui protège.
- Si un écran plante malgré tout, l'application le dit et propose de repartir.

#### Corrections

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
- Une mesure de place écrite « 1e2 » ou « 0x40 » était acceptée. Seuls des
  chiffres, avec une virgule au besoin, sont une mesure.
- À l'impression de la fiche, le titre d'un plan ne reste plus seul en bas de
  page.
- Dans « Mes rails », sur téléphone, **les boutons plus et moins font
  maintenant 48 px de côté** au lieu de 44, pour les rails comme pour les
  trains : c'est l'image de la pièce qui cède la place, pas son nom. Seule une
  page agrandie à 200 % garde les boutons d'avant, pour ne rien faire défiler
  de côté.
- Dans « Mes rails », un nombre ne se sépare plus de son mot en bout de ligne
  (« 5 véhicules », « 36 pièces »), et un deux-points ne commence plus une
  ligne.

#### Préparations techniques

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
- En relief, les parcours lisent ce que chaque véhicule **est** sur l'objet
  dessiné, et non plus sur la liste qui a servi à le commander : une voiture
  dessinée en wagon ferait échouer un parcours. Un autre ouvre une voie qui ne
  se referme pas et compte les véhicules du train.

### Le moteur

#### Nouveautés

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
- La règle du train : une seule locomotive, toujours présente, puis les wagons
  et les voitures comptés ; sept véhicules au plus ; et le train est raccourci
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

- Avec certaines mesures de rails, « Le huit » posait le pilier du pont en
  plein sur la voie du dessous : ces circuits ne sont plus proposés.
- Les circuits gardés en double, vides ou démesurés dans les données de
  l'appareil sont écartés à la lecture.
- Un nom de circuit trop long n'est plus jamais coupé au milieu d'un émoji,
  y compris quand on retouche un circuit reçu.

#### Préparations techniques

- Les deux tests les plus longs (« Finir tout seul » sur vingt-quatre débuts,
  et les piliers du solveur) ont maintenant leur propre délai : ils
  n'échouent plus par simple lenteur de la machine.
- Un test surveille le temps de recherche dans une pièce très encombrée.
- Le placement de la gare et du tunnel, et la mesure des virages et des
  pentes, ont de nouveaux tests : on a vérifié, en abîmant le code exprès, que
  douze protections sur douze font échouer un test quand on les retire.

### Connu, pas encore fait

- Dans une pièce très encombrée (une douzaine de meubles), la recherche des
  circuits peut prendre plusieurs secondes.
- Le glissé des meubles au doigt n'a pas encore été essayé sur un vrai
  téléphone.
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
- Avec un texte agrandi à 200 % sur un téléphone, les boutons plus et moins
  de « Mes rails » restent à 44 px.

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
