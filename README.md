# TchouTchou

Des idées de circuits pour les rails de train en bois Ikea (Lillabo).

On dit ce qu'il y a dans la caisse, l'application propose des circuits qui se
ferment vraiment avec ces pièces, et on les regarde de dessus, en relief ou
depuis la locomotive. Elle s'utilise sur téléphone (iPhone, Android) et sur
ordinateur, s'installe sur l'écran d'accueil et fonctionne sans réseau.

## Ce qui est fait

- **Mes rails** : coffrets Lillabo en un geste, puis quantités pièce par pièce.
- **Compter avec des photos** : une à six photos des pièces étalées à plat,
  analysées par Claude avec la clé Anthropic du parent, après confirmation ;
  le résultat se relit et se corrige avant d'être ajouté à la caisse.
- **Idées** : au moins trois circuits différents (petit tour, grand voyage,
  huit, pont, serpent, compact), limités si besoin à la place libre au sol.
- **Plan** vu de dessus, avec un code couleur des hauteurs et sa légende.
- **En relief** : vue 3D que l'on fait tourner, avec le train qui roule dans
  un petit pays (gare, ferme, moulin, étang, montagnes), de jour ou de nuit.
- **Dans la locomotive** : la caméra embarquée parcourt le circuit, avec un
  **mode casque** (deux images côte à côte pour un casque en carton).
- **Conduire le train** dans ces deux vues : arrêt, doucement, vite ;
  avertisseur ; quatre locomotives au choix (à piles, vapeur, diesel, rapide) ;
  bruits fabriqués par l'appareil dès l'ouverture, que le bouton « Son »
  coupe ; plein écran.
- **Voir dans ma pièce** : le circuit posé au sol à taille réelle à travers la
  caméra. Android (Chrome) : train animé. iPhone : modèle fixe.
- **Monter ce circuit** : guide pièce par pièce, qui relève les pièces
  introuvables et les récapitule à la fin.
- **L'atelier** : construire un circuit à la main, pièce par pièce, ou
  retoucher une proposition (« Modifier ce circuit »). La palette compte ce
  qui reste dans la caisse et respecte les hauteurs ; « Finir tout seul »
  referme la boucle avec les pièces restantes, et dit pourquoi quand il n'y
  arrive pas. Le circuit en cours reste sur l'appareil ; « Tout effacer » se
  rattrape, même après avoir ouvert un autre circuit par « Modifier ». On ne
  retouche que par le bout de la voie : pas encore
  d'insertion au milieu d'un circuit, et « Modifier » crée toujours un
  nouveau circuit.
- **Envoyer ce circuit** sur un autre appareil par lien ou QR code.
- **Mes circuits** (les circuits gardés), impression du plan, liste des pièces
  à sortir, pièces qui restent, pièces manquantes.
- **Réglages** : trois mesures à la règle pour caler l'application sur vos rails.

Les compositions de coffrets et les dimensions de départ sont des estimations :
Ikea ne les publie pas. On les corrige dans l'application.

Le comptage par photo n'a été essayé qu'avec une réponse simulée : aucun appel
réel au service n'a encore été fait. Sa justesse sur de vraies photos de rails
et son temps de réponse ne sont donc pas connus. Le prix annoncé à l'écran
(quelques centimes par photo, quelques dizaines de centimes au plus pour six)
est un ordre de grandeur calculé sur le tarif public du modèle fin 2026, pas
relevé sur une facture. C'est une aide à relire, pas un verdict.
Ne sont pas essayés non plus : la prise de vue sur un vrai téléphone, les
photos au format HEIC, et l'offre du navigateur de retenir la clé comme un mot
de passe.

La vue dans la pièce est vérifiée par des tests automatiques (production du
modèle 3D, affichage du bouton), mais pas encore essayée sur un vrai téléphone.
Le train que l'on conduit, son décor, la nuit, la fumée, le capot vu de la
cabine et le plein écran sont vérifiés par des captures d'écran automatiques ;
les roues qui tournent et la caisse qui penche le sont sur les mesures de la
scène, pas sur l'image. Rien de cela n'a encore été essayé sur un vrai
téléphone, et la fluidité n'y a pas été mesurée. Les bruits du train sont
mesurés (le train s'entend dès l'ouverture, les quatre locomotives à des
niveaux voisins, le moteur monte avec la vitesse) mais n'ont été écoutés par
personne : on ne sait pas encore s'ils sont agréables.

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

Le détail de chaque version est dans `CHANGELOG.md`, la suite prévue dans
`docs/LOTS.md` (187 lots).

## À venir

- Dans l'atelier : aiguillages, placement des décors, retouche au milieu de
  la voie.
- Plan de la pièce avec les meubles.
- Vérification du circuit monté à partir d'une photo.

La conception complète est dans `docs/superpowers/specs/`.

## Développer

```bash
npm install
npm run dev      # serveur de développement
npm run porte    # lint, types, tests unitaires, construction
npm run e2e      # parcours complets sur téléphone et ordinateur
```

Les règles de travail sont dans `AGENTS.md`, les personas dans
`docs/PERSONAS.md`.

- `src/domaine/` : géométrie, validation, solveur et atelier, sans interface,
  testés.
- `src/trois/` : scène three.js.
- `src/vues/` : écrans React.
- `src/ia/` : comptage par photo (demande, lecture stricte de la réponse, appel).
- `src/etat/` : données gardées sur l'appareil.

## Vie privée

La caisse, les mesures et les circuits gardés restent sur l'appareil. Aucun
traceur.

Une seule chose quitte l'appareil, et seulement quand le parent le demande et
le confirme : pour **compter la caisse**, les photos choisies, la liste des
pièces et les mesures des rails partent chez Anthropic, avec sa propre clé.
Les photos sont réduites et redessinées avant l'envoi, et l'application n'en
garde aucune. Anthropic les traite, et peut les conserver, selon
[ses propres règles](https://www.anthropic.com/legal/privacy) ; si le modèle
prévu décline la demande, le service peut la confier à un autre de ses modèles.
Le comptage à relire (des nombres et des remarques, jamais les photos) est
gardé jusqu'à la fermeture de l'onglet, pour ne pas perdre une analyse payée.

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
formulaires, cadres) ne sortent que vers le service du comptage. Une CSP
n'empêche pas une navigation vers une autre adresse : la protection de la clé
tient au refus des scripts étrangers, pas à une étanchéité du réseau. Le service worker ne met en cache rien de ce qui part chez Anthropic
ni de ce qui en revient.
