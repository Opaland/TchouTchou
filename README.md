# TchouTchou

Des idées de circuits pour les rails de train en bois Ikea (Lillabo).

On dit ce qu'il y a dans la caisse, l'application propose des circuits qui se
ferment vraiment avec ces pièces, et on les regarde de dessus, en relief ou
depuis la locomotive. Elle s'utilise sur téléphone (iPhone, Android) et sur
ordinateur, s'installe sur l'écran d'accueil et fonctionne sans réseau.

## Ce qui est fait

- **Mes rails** : coffrets Lillabo en un geste, puis quantités pièce par pièce.
- **Compter avec des photos** : une à six photos des pièces étalées à plat,
  analysées par Claude avec la clé Anthropic du parent ; le résultat se relit
  et se corrige avant d'être versé dans la caisse.
- **Idées** : au moins trois circuits différents (petit tour, grand voyage,
  huit, pont, serpent, compact), limités si besoin à la place libre au sol.
- **Plan** vu de dessus, avec un code couleur des hauteurs et sa légende.
- **En relief** : vue 3D que l'on fait tourner, avec le train qui roule.
- **Dans la locomotive** : la caméra embarquée parcourt le circuit, avec un
  **mode casque** (deux images côte à côte pour un casque en carton).
- **Voir dans ma pièce** : le circuit posé au sol à taille réelle à travers la
  caméra. Android (Chrome) : train animé. iPhone : modèle fixe.
- **Monter ce circuit** : guide pièce par pièce, qui relève les pièces
  introuvables et les récapitule à la fin.
- **Envoyer ce circuit** sur un autre appareil par lien ou QR code.
- **Mes circuits** (les circuits gardés), impression du plan, liste des pièces
  à sortir, pièces qui restent, pièces manquantes.
- **Réglages** : trois mesures à la règle pour caler l'application sur vos rails.

Les compositions de coffrets et les dimensions de départ sont des estimations :
Ikea ne les publie pas. On les corrige dans l'application.

Le comptage par photo n'a été essayé qu'avec une réponse simulée : aucun appel
réel au service n'a encore été fait, et sa justesse sur de vraies photos de
rails n'est pas connue. C'est une aide à relire, pas un verdict.

La vue dans la pièce est vérifiée par des tests automatiques (production du
modèle 3D, affichage du bouton), mais pas encore essayée sur un vrai téléphone.

Le détail de chaque version est dans `CHANGELOG.md`, la suite prévue dans
`docs/LOTS.md` (187 lots).

## À venir

- Atelier de construction manuelle et placement des décors.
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

- `src/domaine/` : géométrie, validation et solveur, sans interface, testés.
- `src/trois/` : scène three.js.
- `src/vues/` : écrans React.
- `src/ia/` : comptage par photo (demande, lecture stricte de la réponse, appel).
- `src/etat/` : données gardées sur l'appareil.

## Vie privée

La caisse, les mesures et les circuits gardés restent sur l'appareil. Aucun
traceur.

Une seule chose quitte l'appareil, et seulement quand le parent le demande :
les photos choisies pour **compter la caisse** partent chez Anthropic au moment
où il lance l'analyse, avec sa propre clé. Elles sont réduites avant l'envoi,
et l'application n'en garde aucune. Ce qu'Anthropic en fait ensuite relève de
ses propres règles de conservation.

La clé Anthropic se saisit dans Réglages. Elle est rangée sur l'appareil, à
part des autres données (`tchoutchou-cle`), ne figure dans aucun lien de
partage et s'efface d'un bouton. Le site n'ayant pas de serveur, elle est
lisible par le navigateur de cet appareil : mieux vaut une clé réservée à
TchouTchou, avec un plafond de dépense. Chaque analyse est facturée sur le
compte Anthropic du parent.
