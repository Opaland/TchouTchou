# TchouTchou

Des idées de circuits pour les rails de train en bois Ikea (Lillabo).

On dit ce qu'il y a dans la caisse, l'application propose des circuits qui se
ferment vraiment avec ces pièces, et on les regarde de dessus, en relief ou
depuis la locomotive. Elle s'utilise sur téléphone (iPhone, Android) et sur
ordinateur, s'installe sur l'écran d'accueil et fonctionne sans réseau.
L'installation que l'application propose elle-même (Android, iPhone, iPad, Mac)
n'a pas encore été essayée sur un vrai téléphone ni un vrai Mac : l'offre du
navigateur est imitée dans les essais.

## Ce qui est fait

- **Le train d'abord** : l'application s'ouvre sur les idées, où un petit train
  fait le tour du premier circuit ; « Voir le train rouler » mène droit au
  relief. Caisse vide, les idées sont faites pour un coffret Lillabo de 45
  pièces, et l'écran le dit.
- **Mes rails** : coffrets Lillabo en un geste, puis quantités pièce par pièce,
  y compris les droites de 24, 10 et 5 cm, les aiguillages (à gauche, à
  droite, et les deux Y), et les pièces d'autres jeux en bois : passage à niveau, rail à
  clochette, ponts à arcs, plaque tournante. Les idées de circuits emploient celles qui se traversent tout
  droit (un passage à niveau et une très petite droite à la place d'une droite
  courte, par exemple) et le plan comme la vue en relief les dessinent. Une
  caisse comptée ailleurs s'y verse par un lien (`#caisse=…`), après
  confirmation, ou devient une caisse de plus ; « Envoyer ma caisse » fabrique ce
  lien et son QR code (pas encore visé avec un vrai téléphone).
- **Plusieurs caisses**, jusqu'à vingt : chacune a son nom, ses rails, ses trains et
  son « Annuler ». Les circuits gardés, le montage en cours, l'atelier, la pièce, les
  mesures, les réglages et la mémoire des idées déjà vues sont communs.
- **Mes trains**, dans « Mes rails » : le nombre de locomotives, de wagons de
  marchandises et de voitures de voyageurs ; en relief, la caisse dit combien
  de véhicules suivent et le train choisi à quoi ils ressemblent (sept au
  plus, jamais assez long pour se rattraper ; tram-train, train à grande
  vitesse et autorail gardent leur rame).
- **Compter avec des photos** : une à six photos des pièces étalées à plat,
  analysées par Claude avec la clé Anthropic du parent, après confirmation ;
  le résultat se relit et se corrige avant d'être ajouté à la caisse.
- **Demander à Claude**, en bas des idées : le parent écrit son envie, et
  Claude cherche des circuits avec le moteur de l'application, dans la caisse
  de la famille. Il faut sa clé Anthropic, et chaque demande est facturée sur
  son compte (quatre échanges au plus). Essayé avec un service simulé
  seulement : **pas encore avec la vraie API**.
- **Mises à jour** : une nouvelle version s'annonce par un bandeau et attend
  qu'on touche « Mettre à jour » ; les nouveautés se montrent ensuite une fois.
  Pas encore essayé sur un vrai téléphone. Une application installée avec une
  version 1.0.0 à 1.3.0 n'a pas ce bandeau : elle passe à la 1.4.0 quand elle a
  été fermée partout, puis rouverte.
- **Idées** : six circuits par lot, le plus grand d'abord (les trois quarts de
  la caisse quand une forme y arrive), un petit tour facile, un huit ou une
  colline à pont, et des formes qu'un enfant peut nommer (le U, le T, le
  colimaçon, l'escargot…). « D'autres idées » ne remontre pas ce qui a déjà
  été vu, même après un rechargement ou un coffret ajouté, ni un circuit déjà
  monté tant qu'il reste autre chose à montrer. Quand une petite caisse a tout
  montré, l'écran le dit et le bouton devient « Revoir les idées ». Cette
  mémoire repart de zéro quand les mesures des rails ou la pièce dessinée
  changent vraiment ; une caisse qui change ne l'efface pas, et se raviser dans
  « Ma pièce » (un chiffre retapé, un meuble remis à sa place) non plus.
- **Ma pièce** : on dessine la pièce et jusqu'à douze meubles (plan à
  l'échelle, meubles que l'on touche puis envoie là où l'on touche, fait
  glisser, déplace aux flèches, tourne ou retire ; les retraits et les
  déplacements d'un toucher se rattrapent l'un après l'autre, un effacement
  aussi, même après un rechargement). Seuls les circuits qui y
  tiennent sans toucher un mur ni un meuble sont proposés, et chacun est montré
  posé à l'endroit trouvé, tourné si besoin, avec la place qu'il prend une fois
  posé. Si un meuble laisse assez de place autour de lui et que la caisse a assez de
  rails, l'une des idées en fait le tour. « Ma pièce » s'ouvre aussi depuis la fiche d'un circuit, et se
  retrouve après un rechargement.
- **On l'a monté !** : un bouton sur la fiche et à la fin du guide, avec une
  petite fête (drapeau, train, confettis). Le circuit est gardé, daté et
  compté ; « Mes circuits » montre d'abord les préférés (montés au moins deux
  fois), puis ce qui reste à monter, puis ce qui l'a été. Une case de « Je
  veux… » ne laisse que des circuits jamais montés.
- **Ne plus le proposer** : un circuit écarté ne revient plus dans les idées ;
  la liste des écartés, en bas de « Mes circuits », permet de le rétablir.
- **Plan** vu de dessus, avec un code couleur des hauteurs et sa légende.
- **En relief** : vue 3D que l'on fait tourner, avec le train qui roule dans
  un petit pays (gare, ferme, moulin, étang, montagnes), de jour ou de nuit.
- **Dans la locomotive** : la caméra embarquée parcourt le circuit, avec un
  **mode casque** (deux images côte à côte pour un casque en carton).
- **Conduire le train** dans ces deux vues : arrêt, doucement, vite ;
  ou, dans la locomotive, un **poste de conduite** (compteur à aiguille gradué
  comme le vrai train, manette à cinq crans, élan), pas encore essayé sur un
  vrai téléphone ; avertisseur ; huit trains au choix (à piles, vapeur, diesel, train à grande
  vitesse, et quatre jouets inspirés de vrais trains : tram-train de l'Ouest
  lyonnais, régional à étage, marchandises, autorail) ; de vrais
  enregistrements libres de droits pour les moteurs, les avertisseurs, les
  roues, la clochette, le passage à niveau, les oiseaux le jour et les
  grillons la nuit (crédits dans Réglages et dans `docs/SONS.md`), que le
  bouton « Son » coupe (dans Réglages, « Au calme » règle à part les bruits du
  train, les voix et l'ambiance, et arrête ses mouvements) ; un carillon de gare à l'arrêt ; des voyageurs qui attendent sur le quai et montent quand le
  train s'arrête devant eux, avec le compte des tours ; un bouton « Gare » qui
  y mène le train tout seul ; depuis la locomotive, une petite carte qui montre
  où l'on roule ; une vache, un moulin et des canards qui répondent
  au doigt ; huit clochettes au bord de la voie, dont on dessine l'air sur une
  petite partition et que le train joue en passant ; plein écran.
- **Le jeu « Chef de gare »** (moteur Babylon.js, `src/jeu/`) : conduire les
  trains, basculer les aiguillages, emmener chaque voyageur à sa gare. Dix
  niveaux, posés le long d'un chemin, à débloquer avec trois étoiles, et le jeu libre sur ses propres
  circuits (« Piloter dans le jeu »). Chacun choisit son animal et garde ses
  étoiles ; le score se voit pendant la partie, « Scores » compare les joueurs de
  l'appareil, et l'on remet un joueur à zéro dans Réglages. Trois vues. Les niveaux emploient les
  longueurs des vrais rails, mais leurs aiguillages ne sont pas la vraie pièce :
  ce ne sont pas des plans de montage. Chaque niveau est réussi par
  un test ; il n'a pas été essayé sur un vrai téléphone ni par des enfants, et
  sa fluidité n'y est pas mesurée. Le mode casque, « Voir dans ma pièce » et
  les clochettes restent dans les vues « En relief » et « Dans la locomotive ».
- **Voir dans ma pièce** : le circuit posé au sol à taille réelle à travers la
  caméra. Android (Chrome) : train animé. iPhone : modèle fixe.
- **Monter ce circuit** : guide pièce par pièce, qui relève les pièces
  introuvables et les récapitule à la fin. Le guide reprend où il
  en était après une pause, garde l'écran allumé (là où le téléphone le permet ;
  pas encore essayé sur un vrai appareil), et le bouton « retour » du téléphone
  referme l'écran ouvert au lieu de quitter l'application.
- **L'atelier** : construire un circuit à la main, pièce par pièce, ou
  retoucher une proposition (« Modifier ce circuit »). La palette compte ce
  qui reste dans la caisse et respecte les hauteurs ; « Finir tout seul »
  referme la boucle avec les pièces restantes, et dit pourquoi quand il n'y
  arrive pas. Le circuit en cours reste sur l'appareil ; « Tout effacer » se
  rattrape, même après avoir ouvert un autre circuit par « Modifier ».
  « Annuler » et « Refaire » (Ctrl+Z, Ctrl+Y) reviennent sur chaque geste,
  jusqu'au rechargement de la page. On touche
  un rail du plan (ou « Changer un rail ») pour poser ou retirer au milieu, et
  « Modifier » crée toujours un
  nouveau circuit.
- **Envoyer ce circuit** sur un autre appareil par lien ou QR code.
- **Mes circuits** (les circuits gardés), impression du plan, liste des pièces
  à sortir, pièces qui restent, pièces manquantes.
- **Réglages** : trois mesures à la règle pour caler l'application sur vos rails,
  et « Au calme » pour baisser les sons, arrêter les mouvements du train et
  ignorer les appuis en double d'une main lente (« Appuis lents »).

Ikea ne publie ni le contenu de ses coffrets ni les dimensions de ses rails.
Les coffrets ont été comptés sur les photos des boîtes et les cotes de départ
viennent de relevés publiés par des tiers (`docs/COFFRETS.md`) : rien n'a
encore été mesuré à la règle sur de vraies pièces. On corrige les deux dans
l'application.
Les trois véhicules ajoutés par les coffrets de 20 et de 45 pièces viennent de
descriptions de tiers : à vérifier sur la boîte.

Les longueurs des pièces ajoutées avec le lot « Les pièces de la maison »
(`MESURES_A_CONFIRMER` dans `src/domaine/pieces.ts`) viennent de photos ; les
droites courtes, la clochette, le passage à niveau et les grandes pièces ont
été relus sur un mètre posé à côté, à quelques millimètres près. L'écran les
dit « environ ».
La très grande droite et le grand pont entrent dans les idées là où la boucle se referme encore ;
les deux aiguillages en Y vont seulement par paire, bouts larges l'un contre l'autre, sauf dans « Le croisement », où ils
s'emboîtent par leur bout étroit et où le train passe deux fois (leur forme est
déduite d'une photo, pas encore montée avec de vrais rails) ; la plaque tournante est traversée tout
droit. La deuxième sortie des aiguillages n'est pas calculée ; tenons et trous ne sont pas modélisés
(les deux mini-droites vont seulement par paire).

Le comptage par photo n'a été essayé qu'avec une réponse simulée : aucun appel
réel au service n'a encore été fait. Sa justesse sur de vraies photos de rails
et son temps de réponse ne sont donc pas connus. Son prix n'a pas été relevé sur
une facture : l'écran n'avance aucun montant et renvoie à la console Anthropic.
C'est une aide à relire, pas un verdict.
Ne sont pas essayés non plus : la prise de vue sur un vrai téléphone, les
photos au format HEIC, et l'offre du navigateur de retenir la clé comme un mot
de passe.

La vue dans la pièce est vérifiée par des tests automatiques (production du
modèle 3D, affichage du bouton). Essayée le 29/12/2026 sur un Pixel 7 : le
circuit se pose sur un sol carrelé et le train roule ; dans un train, le sol n'a pas été trouvé.
Le bouton « Quitter la caméra » n'y a pas été essayé, et rien ne l'a été sur
iPhone.
Le train que l'on conduit, son décor, la nuit, la fumée, le capot vu de la
cabine et le plein écran sont vérifiés par des captures d'écran automatiques ;
les roues qui tournent et la caisse qui penche le sont sur les mesures de la
scène, pas sur l'image. Rien de cela n'a encore été essayé sur un vrai
téléphone, et la fluidité n'y a pas été mesurée. Les bruits du train sont
mesurés (le train s'entend dès l'ouverture, les huit trains à des
niveaux voisins, le moteur monte avec la vitesse) mais n'ont été écoutés par
personne : on ne sait pas encore s'ils sont agréables.

Le glisser et le toucher des meubles, comme « Appuis lents », sont vérifiés par
les tests automatiques, à la souris et avec un toucher simulé, mais pas encore
essayés au doigt sur un vrai téléphone.

Limites connues de « Ma pièce » :

- Les meubles sont des rectangles droits ; ils peuvent se recouvrir, le plan le
  hachure et l'écran le dit.
- L'atelier et « Décorer » montrent le circuit dans le sens des rails, pas
  tourné comme il l'est dans la pièce.
- Dans une pièce de 20 m, un petit circuit ne fait que quelques pixels sur le
  plan d'une carte ; une tache de feutre vert dit où il est.
- Dans une pièce très encombrée (douze meubles serrés), la recherche dure
  environ trois fois plus longtemps que sans pièce : 5 à 7 secondes mesurées
  dans le navigateur de test, sur une machine occupée, contre 2 à 3 secondes
  sans pièce. Un vrai téléphone n'a pas été chronométré.
- Sur un écran de moins de 600 px de haut, « Voir les circuits » n'est plus
  collé en bas : il est en fin de page. Sur un très petit téléphone
  (320 × 568), le plan et les boutons du meuble choisi ne tiennent pas
  ensemble à l'écran.
- L'écran n'a pas été lu avec un vrai lecteur d'écran.

« Finir tout seul » a été mesuré sur vingt-quatre débuts de circuits variés
avec une grande caisse (`tests/unit/atelier.test.ts`) : vingt-deux refermés,
deux abandons annoncés comme tels. Avec un petit coffret, il renonce bien plus
souvent. Il calcule à l'écart, sans figer l'écran ; sa durée sur un vrai
téléphone n'a pas été mesurée. L'atelier n'a pas encore été essayé par de
vrais enfants ni sur un vrai téléphone. Dans le navigateur de test, ses
pièces et ses outils tiennent à l'écran sans défiler à partir de 360 sur
640 ; à 320 sur 568, « Tout effacer » reste sous le bas de l'écran. Le texte
agrandi à 200 % a été simulé en doublant la taille de la police, pas avec le
réglage d'un vrai téléphone.

Pas encore essayés non plus sur un vrai téléphone, seulement dans le navigateur
de test (écran de 390 sur 844 et ordinateur) : « On l'a monté ! » et sa fête
sous le doigt d'un enfant, le cadrage de la vue en relief pour un grand
circuit, et la vitesse des idées (mesurée sur ordinateur seulement).

Le détail de chaque version est dans `CHANGELOG.md`, la suite prévue dans
`docs/LOTS.md`.

## À venir

- Dans l'atelier : aiguillages et autres pièces nouvelles, placement des décors.
- La pièce et ses meubles dans la vue en relief et dans la vue par la caméra.
- Vérification du circuit monté à partir d'une photo.

La conception complète est dans `docs/superpowers/specs/`.

## Développer

```bash
npm install
npm run dev      # serveur de développement
npm run porte    # lint, types, tests unitaires, construction
npm run e2e      # parcours complets sur téléphone et ordinateur
```

Sur GitHub, les parcours sont répartis sur quatre machines. Pour rejouer la
part d'une machine restée rouge, par exemple la deuxième :
`npx playwright test --shard=2/4`. Le contrôle « porte » est vert quand la
porte et les quatre parts le sont ; la mise en ligne attend les quatre parts.

Les règles de travail sont dans `AGENTS.md`, les personas dans
`docs/PERSONAS.md`. Les versions, les releases et les maintenances du mois
sont décrites dans `docs/RELEASES.md` ; le numéro se lit au bas des Réglages.

- `src/domaine/` : géométrie, validation, solveur et atelier, sans interface,
  testés.
- `src/trois/` : scène three.js.
- `src/babylon/` : le socle Babylon.js commun au jeu et à la nouvelle vue « En
  relief », en chantier (voie, appuis, pièces particulières, train, paysage et
  jouets ; se montre depuis Réglages). Les formes des trains, des pièces, des
  décors et des jouets y sont écrites une seule fois, pour les deux vues en
  relief et pour « Mon circuit » dans le jeu ; les niveaux gardent leur dessin.
- `src/jeu/` : le jeu (règles testées dans `domaine/`, rendu Babylon.js).
- `src/vues/` : écrans React.
- `src/ia/` : comptage par photo (demande, lecture stricte de la réponse, appel).
- `src/etat/` : données gardées sur l'appareil.

## Vie privée

La caisse, les mesures, le plan de la pièce et les circuits gardés restent sur
l'appareil. Aucun
traceur.

La **copie de secours** (Réglages) est un fichier que l'application écrit sur
l'appareil et ne transmet à personne : c'est à la famille de le garder ou de
le passer. Il contient toutes les caisses et leurs noms, les trains, les mesures, le plan de la pièce, les défis
réussis, les étoiles du jeu, les circuits écartés, les décors posés et les circuits
gardés, donc leurs noms. L'enregistrement et la reprise du fichier
n'ont été essayés que dans le navigateur de test, pas sur un vrai téléphone ni
dans l'application installée.

Le **nom d'une caisse** reste sur l'appareil et dans cette copie : le lien « Envoyer ma
caisse » ne le contient pas, et il ne part jamais chez Anthropic.

Deux choses peuvent quitter l'appareil, et seulement quand le parent le demande
et le confirme. Pour **demander à Claude**, la phrase écrite, la liste des
rails de la caisse et les circuits trouvés partent chez Anthropic ; n'y écrire
aucun nom. Pour **compter la caisse**, les photos choisies, la liste des
pièces et les mesures des rails partent chez Anthropic, avec sa propre clé.
Comme toute requête web, ces demandes portent aussi le nom et la version du
navigateur, le type d'appareil et l'adresse du site.
Les photos sont réduites et redessinées avant l'envoi, et l'application n'en
garde aucune. Anthropic les traite, et peut les conserver, selon
[ses propres règles](https://www.anthropic.com/legal/privacy) ; si le modèle
prévu décline la demande, le service peut la confier à un autre de ses modèles.
Le comptage à relire (des nombres et des remarques, jamais les photos) est
gardé jusqu'à la fermeture de l'onglet, pour ne pas perdre une analyse payée.
La phrase écrite pour Claude est gardée dans l'onglet le temps de l'attente ; si
la page est rechargée, elle y reste jusqu'à la demande suivante, ou jusqu'à ce
que l'avis soit fermé.

**Le guide de montage lu à voix haute** n'envoie rien : la voix est celle de
l'appareil. Le navigateur propose parfois aussi des voix en ligne, qui
enverraient le texte à leur fournisseur et se tairaient sans réseau : le guide
les refuse, et n'a pas de haut-parleur si l'appareil n'a pas sa propre voix
française. À la porte des grands, la phrase « Va chercher un grand », toujours
la même, est dite par la voix que le navigateur choisit. Le guide lu à voix
haute n'a pas encore été essayé sur un vrai téléphone.

La clé Anthropic se saisit dans Réglages. **Par défaut elle n'est gardée qu'en
mémoire**, le temps de la visite. La case « Se souvenir de la clé sur cet
appareil » l'écrit en clair dans le navigateur, à part des autres données
(`tchoutchou-cle`) : les extensions du navigateur et les autres pages publiées
à la même adresse (sur GitHub Pages, tous les sites du même compte partagent
`<compte>.github.io`) peuvent alors la lire. Seul un nom de domaine propre au
site isolerait vraiment la clé ; ce n'est pas fait. Dans tous les cas : une clé
réservée à TchouTchou, avec un plafond de dépense, et que l'on supprime dans la
console Anthropic si l'on a un doute. La clé ne figure dans aucun lien de
partage et s'efface d'un bouton, dans tous les onglets ouverts à la fois.

Chaque analyse est facturée sur le compte Anthropic du parent ; l'application
demande une confirmation avant chaque envoi, où il faut taper en chiffres un
nombre écrit en lettres (un enfant qui ne lit pas ne passe pas), et n'en
renvoie jamais d'elle-même. Un comptage versé dans la caisse reste de côté tant
que « Annuler ce changement » est proposé, pour être rendu à relire.
Le site mis en ligne porte des règles de contenu (CSP) : aucun script venu
d'ailleurs ne s'exécute, et les requêtes de la page (données, images,
formulaires, cadres) ne sortent que vers Anthropic. Une CSP
n'empêche pas une navigation vers une autre adresse : la protection de la clé
tient au refus des scripts étrangers, pas à une étanchéité du réseau. Le service worker ne met en cache rien de ce qui part chez Anthropic
ni de ce qui en revient.
