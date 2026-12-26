# Les sons du train

D'où viennent les bruits qu'on entend dans la vue en relief, et de quel droit
on les sert. Cette page est la preuve à montrer si quelqu'un pose la question.

## Les enregistrements

Tous viennent de [Freesound](https://freesound.org/) et sont placés par leur
auteur sous **Creative Commons 0** (domaine public : copie, modification et
diffusion libres, sans crédit obligatoire). La licence a été relue sur la page
de chaque son le jour indiqué, avant de prendre le son : une licence Freesound
peut changer, c'est la date qui fait foi.

| Fichier (`public/sons`) | Ce qu'on entend | Titre d'origine | Auteur | Adresse | Licence | Consulté le |
|---|---|---|---|---|---|---|
| `vapeur-echappement.mp3` | Le « tchou » de la vapeur, rejoué en rythme | single steam train chuff | birdOfTheNorth | https://freesound.org/people/birdOfTheNorth/sounds/623817/ | Creative Commons 0 | 26/12/2026 |
| `vapeur-sifflet.mp3` | Le sifflet de la vapeur | G48-08-Close Train Whistle.wav | craigsmith | https://freesound.org/people/craigsmith/sounds/438776/ | Creative Commons 0 | 26/12/2026 |
| `diesel-moteur.mp3` | Le moteur de la diesel, en boucle | three_diesel_locomotives_idling_loop1.wav | themanitou | https://freesound.org/people/themanitou/sounds/146326/ | Creative Commons 0 | 26/12/2026 |
| `diesel-corne.mp3` | La corne de la diesel | Locomotive Horn (whistle) | kangaroovindaloo | https://freesound.org/people/kangaroovindaloo/sounds/278176/ | Creative Commons 0 | 26/12/2026 |
| `grande-vitesse-souffle.mp3` | Le souffle du train à grande vitesse, en boucle | High Speed Train Breathing Noise Loop | qubodup | https://freesound.org/people/qubodup/sounds/750222/ | Creative Commons 0 | 26/12/2026 |

Le « tchou » de birdOfTheNorth est lui-même tiré d'un enregistrement de
keithpeter (Freesound, son 125211), que la recherche préparatoire a trouvé en
Creative Commons 0 lui aussi ; cette page-là n'a pas été rouverte le 26/12/2026.

### Ce qui a été fait à chaque son

Le point de départ est l'**aperçu public** de la page (MP3), pas le fichier
d'origine, qui demande un compte. `outils/preparer-sons.sh` refait le travail
à partir des aperçus rangés dans un dossier sous le nom `<numéro>.mp3` :

| Fichier | Extrait gardé | Traitement |
|---|---|---|
| `vapeur-echappement.mp3` | tout le son (0,685 s) | mono, crête à −3 dB, fondus courts |
| `vapeur-sifflet.mp3` | de 0,70 s à 1,80 s : le premier coup de sifflet | mono, crête à −3 dB, fondus courts |
| `diesel-moteur.mp3` | de 3,00 s à 7,30 s | mono, crête à −6 dB |
| `diesel-corne.mp3` | de 11,42 s à 12,62 s : le coup de corne | mono, crête à −3 dB, fondus courts |
| `grande-vitesse-souffle.mp3` | de 2,00 s à 5,30 s | mono, crête à −6 dB |

Tous sont encodés en MP3 mono 44,1 kHz à 64 kbit/s ; les cinq pèsent ensemble
moins de 90 ko. Les extraits ont été choisis **à la mesure** (niveau et
hauteur par quart de seconde), sans écoute : voir « Reste à faire ».

Les deux boucles sont coupées franc dans le fichier. C'est l'application qui,
au chargement, retire le court silence qu'ajoute l'encodage MP3 et fond la fin
dans le début (`boucler`, dans `src/domaine/sons.ts`).

## Ce qui reste fabriqué par le navigateur

Aucun enregistrement libre de droits n'a été trouvé pour :

- le **klaxon deux tons** du train à grande vitesse et le « tut tut » de la
  locomotive à piles ;
- le **moteur électrique** de la locomotive à piles ;
- le **clac-clac** des roues sur les joints de rail (un enregistrement existe,
  mais il faudrait l'écouter pour y découper un passage propre).

Ils restent synthétisés (Web Audio), comme avant. La synthèse sert aussi de
**repli** : si un fichier ne se charge pas, la locomotive garde son bruit
calculé.

## Le carillon de gare

Quatre notes composées pour TchouTchou et jouées par le navigateur quand le
train s'arrête : **la, do dièse, si, mi**, sur un rythme long, bref, bref,
long. Aucun fichier.

L'indicatif sonore de la SNCF (do, sol, la bémol, mi bémol) est une œuvre
protégée : le carillon n'en reprend ni les notes, ni les intervalles (ce n'est
pas une transposition), ni le rythme. `tests/unit/sons.test.ts` le vérifie sur
les notes ; pour le rythme, la comparaison repose sur la description courante
de l'indicatif (quatre notes égales), qui n'a pas été relue sur une partition.

## Comment les sons arrivent sur l'appareil

- Ils sont servis par le site lui-même (`sons/…`), jamais par Freesound : les
  règles de contenu du site n'ont pas eu à être élargies.
- Ils ne sont demandés qu'à l'ouverture de la vue en relief, son allumé.
- Une fois reçus et décodés, la page les range elle-même sur l'appareil (cache
  `sons-du-train`) et les y reprend ensuite, même sans réseau. Le service
  worker n'a aucune règle pour eux : il ne les télécharge pas d'avance et ne
  les garde pas. Avant la première ouverture de la vue en relief avec du
  réseau, c'est la synthèse qui joue.
- Un fichier modifié doit **changer de nom** : l'ancien resterait rangé sur
  l'appareil.

## Ajouter ou remplacer un son

1. Relire la licence sur la page Freesound **le jour même** ; ne prendre que
   du Creative Commons 0.
2. Ajouter l'extrait dans `outils/preparer-sons.sh`, relancer le script.
3. Ajouter le son dans `SONS` (`src/domaine/sons.ts`) et dans le tableau
   ci-dessus : un test compare les trois, et le total doit rester sous 400 ko.

Les crédits affichés dans Réglages viennent de la même liste `SONS`.

## Reste à faire

- **Personne n'a écouté ces sons** dans l'application : ni les extraits
  choisis, ni les raccords des boucles, ni le carillon. À faire par le
  propriétaire avant de fermer les issues 247 et 248.
- Roulement sur rail, cloche de passage à niveau, ambiance de gare, cloche de
  tram : des enregistrements CC0 sont repérés, pas encore intégrés.
