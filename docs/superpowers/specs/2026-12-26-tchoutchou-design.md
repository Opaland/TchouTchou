# TchouTchou — conception

Date : 26/12/2026 · Statut : en attente d'approbation

## Intention

Aider une famille à tirer parti d'un grand stock de rails en bois Ikea
(Lillabo) : savoir ce qu'on possède, recevoir des idées de circuits
réalisables avec ces pièces, les voir en relief, les projeter dans la pièce,
les monter, puis vérifier que le montage correspond au plan.

Utilisateurs : les enfants (choisir, regarder, monter) et un parent
(inventaire, réglages, clé d'analyse photo).

## Buts

1. Inventaire des pièces : droites, courbes, aiguillages, croisements, ponts
   et rampes, piliers, décors ; coffrets Lillabo préchargés, quantités
   modifiables, pièces personnalisées (autres marques).
2. Au moins 3 propositions de circuits fermés réalisables avec l'inventaire,
   variées (taille, difficulté, avec ou sans pont), tenant dans l'espace
   indiqué.
3. Vue 2D et vue 3D en relief, hauteur codée par couleur avec légende.
4. Vue locomotive : caméra embarquée qui parcourt le circuit.
5. Vue dans la pièce sur téléphone : circuit posé au sol à taille réelle (AR),
   et mode casque carton pour la vue locomotive.
6. Plan de la pièce : dimensions, meubles et zones interdites ; les
   propositions s'y adaptent.
7. Vérification du circuit monté : liste à cocher, et photo analysée par
   Claude qui signale ce qui manque ou diffère.
8. Utilisable sur iPhone, Android et PC, installable, hors ligne.

## Ajouts à la demande initiale (constat d'audit)

- Jeu des rails en bois : un circuit se ferme à quelques millimètres et
  degrés près ; le solveur accepte une tolérance réglable.
- Calibrage : Ikea ne publie pas les cotes ; un écran permet de mesurer
  trois pièces et recalcule la géométrie.
- Sens des tenons (mâle/femelle) pris en compte dans le solveur.
- Piliers comptés pour les ponts ; pente maximale respectée.
- Guide de montage pas à pas, pièce après pièce, pour les enfants.
- Pièces restantes affichées, et « avec 2 courbes de plus vous pourriez… ».
- Enregistrer, nommer, mettre en favori ; partager un circuit entre
  téléphone et PC par lien et QR code (pas de compte, pas de serveur).
- Export / import de l'inventaire (fichier), impression du plan et de la
  liste de pièces.
- Mode enfant (gros boutons, peu de texte) et mode parent (réglages).
- Code couleur doublé d'un libellé de hauteur (daltonisme).
- Vie privée : aucune donnée ne quitte l'appareil, sauf la photo envoyée à
  l'analyse quand le parent le demande ; aucun traceur.
- Clé Anthropic : saisie dans les réglages, gardée sur l'appareil, jamais
  dans le dépôt ni dans le site publié.

## Hors périmètre

- Scan automatique de la pièce (LiDAR) : impossible depuis un site web.
- Applications des magasins (App Store, Play Store).
- Comptes utilisateurs et synchronisation serveur.
- Comptage automatique de l'inventaire par photo (trop peu fiable ; plus tard).

## Ce qui ferait échouer le projet même s'il fonctionne

- Proposer un circuit qui ne se ferme pas en vrai ou qui demande une pièce
  absente.
- Une interface qu'un enfant ne peut pas utiliser seul sur un téléphone.
- Une clé ou une photo de la maison publiée dans un dépôt public.

## Contraintes connues

- AR sur iPhone : Safari n'a pas WebXR ; on passe par AR Quick Look (export
  USDZ), donc un modèle fixe, sans train animé. Android : WebXR complet.
- L'analyse photo est une aide, pas un verdict : elle annonce son degré de
  confiance et la liste à cocher reste la référence.
- Dépôt public : le site publié l'est aussi.
- « Tu » et « vous » : on dit « tu » à l'enfant qui monte et qu'on félicite
  (guide de montage, « Bravo, tu l'as monté ! », compte des circuits montés),
  « vous » au parent qui range et règle (caisse, place libre, boîte pleine,
  réglages, partage). Un même message ne mélange jamais les deux.
- Espaces : insécable avant « : » et dans les guillemets, fine insécable avant
  « ! », « ? » et « ; », insécable entre un nombre et son unité
  (`src/vues/typo.ts`).

## Approches envisagées

1. **Application web installable (PWA), une seule base de code** — retenue.
   Fonctionne partout sans magasin, cohérente avec les autres dépôts du
   propriétaire. Limite : AR réduite sur iPhone.
2. Application native (React Native / Expo) : AR et scan de pièce complets,
   mais comptes développeur payants, publication en magasin, pas de PC.
3. Moteur de jeu (Unity/Godot) exporté en web : belle 3D, mais lourd sur
   téléphone, peu accessible, mal adapté aux formulaires d'inventaire.

Choix de l'assistant (délégué par le propriétaire) : approche 1.

## Choix techniques (appels de l'assistant)

- Vite, React, TypeScript, Vitest, Playwright — comme les dépôts voisins.
- three.js pour la 3D, WebXR (Android) et USDZExporter (iPhone).
- Stockage local IndexedDB ; service worker pour le hors-ligne.
- Solveur : recherche en profondeur avec élagage sur l'inventaire, la
  distance de fermeture et l'emprise ; exécuté dans un Web Worker.
- Mise en ligne : GitHub Pages par GitHub Actions (sous réserve d'accord).
- Interface en français.

## Lots, chacun livrable et utilisable

1. Géométrie des pièces, inventaire, solveur, propositions, vues 2D/3D avec
   code couleur, vue locomotive, installation hors ligne.
2. Atelier (éditeur manuel), ponts et décors, plan de pièce, guide de
   montage, partage et impression.
3. AR dans la pièce (Android puis iPhone), mode casque carton.
4. Vérification : liste à cocher, puis analyse photo.

## Laissé au constructeur

Découpage des modules, détail de l'algorithme, direction visuelle, jeux de
tests.
