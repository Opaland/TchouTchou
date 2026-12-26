# Les sons du train

D'où viennent les bruits qu'on entend dans la vue en relief, et de quel droit
on les sert. Cette page est la preuve à montrer si quelqu'un pose la question.

## Les enregistrements

Tous viennent de [Freesound](https://freesound.org/), où celui qui les a
publiés les a placés sous **Creative Commons 0** (domaine public : copie,
modification et diffusion libres, sans crédit obligatoire). D'après la
description de chaque page, quatre sont des prises de son faites par celui qui
les publie ; le cinquième, le « tchou », est tiré d'un autre enregistrement,
lui aussi en Creative Commons 0 (voir plus bas). La licence a été relue sur la page
de chaque son le jour indiqué, avant de prendre le son : une licence Freesound
peut changer, c'est la date qui fait foi.

| Fichier (`public/sons`) | Ce qu'on entend | Titre d'origine | Auteur | Adresse | Licence | Consulté le |
|---|---|---|---|---|---|---|
| `vapeur-echappement.mp3` | Le « tchou » de la vapeur, rejoué en rythme | single steam train chuff | birdOfTheNorth | https://freesound.org/people/birdOfTheNorth/sounds/623817/ | Creative Commons 0 | 26/12/2026 |
| `vapeur-sifflet-au-loin.mp3` | Le sifflet de la vapeur | steam-train-whistle.wav | gadzooks | https://freesound.org/people/gadzooks/sounds/188240/ | Creative Commons 0 | 26/12/2026 |
| `diesel-ralenti.mp3` | Le moteur de la diesel, en boucle | three_diesel_locomotives_idling_loop1.wav | themanitou | https://freesound.org/people/themanitou/sounds/146326/ | Creative Commons 0 | 26/12/2026 |
| `diesel-corne.mp3` | La corne de la diesel | Locomotive Horn (whistle) | kangaroovindaloo | https://freesound.org/people/kangaroovindaloo/sounds/278176/ | Creative Commons 0 | 26/12/2026 |
| `grande-vitesse-souffle.mp3` | Le souffle du train à grande vitesse, en boucle | High Speed Train Breathing Noise Loop | qubodup | https://freesound.org/people/qubodup/sounds/750222/ | Creative Commons 0 | 26/12/2026 |

Le « tchou » de birdOfTheNorth est lui-même tiré d'un enregistrement de
keithpeter (Freesound, son 125211), que la recherche préparatoire a trouvé en
Creative Commons 0 lui aussi ; cette page-là n'a pas été rouverte le 26/12/2026.

### Un son écarté : le sifflet de studio

Le premier sifflet retenu (Freesound, son 438776) affichait bien Creative
Commons 0, mais sa page dit que c'est une **copie numérisée d'effets sonores de
studios d'Hollywood** des années 1930 à 1960 : celui qui l'a mis en ligne n'en
est pas l'auteur, et son abandon de droits ne vaut que s'il les détenait. Il a
été retiré avant toute mise en ligne et remplacé par le sifflet de gadzooks,
dont la page décrit une prise de son sur le terrain : un train à vapeur qui
passe en sifflant, à 200 m environ. Un test refuse le retour du son 438776.

### Ce qui a été fait à chaque son

Le point de départ est l'**aperçu public** de la page (MP3), pas le fichier
d'origine, qui demande un compte. `outils/preparer-sons.sh` refait le travail
à partir des aperçus rangés dans un dossier sous le nom `<numéro>.mp3` :

| Fichier | Extrait gardé | Traitement |
|---|---|---|
| `vapeur-echappement.mp3` | tout le son (0,685 s) | mono, crête à −3 dB, fondus courts |
| `vapeur-sifflet-au-loin.mp3` | de 0,00 s à 1,10 s : le sifflet, avant que le train ne passe | mono, grondement coupé sous 350 Hz, crête à −6 dB, fondus de 0,04 s et 0,15 s |
| `diesel-ralenti.mp3` | de 3,00 s à 7,221 s : 19 battements du moteur, plus le fondu | mono, crête à −6 dB |
| `diesel-corne.mp3` | de 11,42 s à 12,62 s : le coup de corne | mono, crête à −3 dB, fondus courts |
| `grande-vitesse-souffle.mp3` | de 2,00 s à 5,30 s | mono, crête à −6 dB |

Tous sont encodés en MP3 mono 44,1 kHz à 64 kbit/s ; les cinq pèsent ensemble
moins de 90 ko. Les extraits ont été choisis **à la mesure** (niveau et
hauteur par quart de seconde), sans écoute : voir « Reste à faire ».

Les deux boucles sont coupées franc dans le fichier. C'est l'application qui,
au chargement, retire le court silence qu'ajoute l'encodage MP3 et fond la fin
dans le début (`boucler`, dans `src/domaine/sons.ts`), ce qui raccourcit la
boucle de 0,15 s.

Le ralenti de la diesel **bat** : son volume gonfle et retombe toutes les
0,21426 s (mesuré sur les 59 s de l'aperçu). La boucle jouée doit donc durer un
nombre entier de battements, sinon le rythme fait un faux pas à chaque tour.
L'extrait dure 19 × 0,21426 + 0,15 = 4,221 s, et la boucle jouée 4,071 s. Un
parcours le vérifie sur le fichier tel que le navigateur le décode
(`periodeDuBattement`, à 5 % d'un battement près). Le souffle du train à grande
vitesse n'a pas de battement mesurable.

### Empreintes des fichiers

Pour prouver qu'un fichier servi est bien celui qui est décrit ici, voici son
empreinte SHA-256. Un test la recalcule à chaque fois.

| Fichier | SHA-256 |
|---|---|
| `vapeur-echappement.mp3` | `25909a66e175951b637d0a56a4648c9351e596ebbd68b0adc622ca04fb668a39` |
| `vapeur-sifflet-au-loin.mp3` | `96d81dd2d013697f22343710625acfb3079f0200edf79e467fc6528f30c7f40c` |
| `diesel-ralenti.mp3` | `721f10f1828c5ace04edd6dca5a0a017cac334484cb5071e2f1f2e37bccd6640` |
| `diesel-corne.mp3` | `4381dc08769d142ff8264aead821cd75d96fe29f904c93e3a76eb6e1d7ab0ea8` |
| `grande-vitesse-souffle.mp3` | `27c822deb5a38b78b6e56bb38ad566f0e90db63c41522e3e7d7f9046a506125a` |

Pour les refaire : télécharger l'aperçu MP3 de chaque page (bouton d'écoute,
qualité haute) dans un dossier, sous le nom `<numéro>.mp3`, puis

```sh
outils/preparer-sons.sh <dossier des aperçus>
sha256sum public/sons/*.mp3
```

Le 26/12/2026, avec ffmpeg 6.1.1, la commande a redonné ces cinq fichiers à
l'octet près, deux fois de suite. Une autre version de ffmpeg ou de son
encodeur MP3 peut donner d'autres octets pour le même son.

## Ce qui reste fabriqué par le navigateur

Aucun enregistrement libre de droits n'a été trouvé pour :

- le **klaxon deux tons** du train à grande vitesse et le « tut tut » de la
  locomotive à piles ;
- le **moteur électrique** de la locomotive à piles ;
- le **clac-clac** des roues sur les joints de rail (un enregistrement existe,
  mais il faudrait l'écouter pour y découper un passage propre).

Les quatre trains « inspirés de » (tram-train, régional à étage, marchandises,
autorail) n'ont pas d'enregistrement non plus : leur moteur et leur
avertisseur (cloche, trompe, corne, tut-tut) sont calculés, et aucun ne
réutilise un fichier des trois locomotives ci-dessus.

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
2. Lire aussi la **description** : ne prendre qu'un son enregistré par celui
   qui le publie, ou tiré d'un son lui-même en Creative Commons 0.
3. Ajouter l'extrait dans `outils/preparer-sons.sh`, relancer le script.
4. Ajouter le son dans `SONS` (`src/domaine/sons.ts`), dans le tableau
   ci-dessus et dans celui des empreintes : des tests comparent le tout, et le
   total doit rester sous 400 ko.
5. Une boucle de moteur qui bat doit durer un nombre entier de battements,
   plus les 0,15 s du fondu.

Les crédits affichés dans Réglages viennent de la même liste `SONS`.

## Reste à faire

- **Personne n'a écouté ces sons** dans l'application : ni les extraits
  choisis, ni les raccords des boucles, ni le carillon. À faire par le
  propriétaire avant de fermer les issues 247 et 248.
- Le sifflet est pris **de loin** (200 m) et dans le vent : l'extrait a été
  choisi parce que le sifflet, vers 690 Hz, y porte plus de neuf dixièmes de
  l'énergie une fois le grondement coupé. S'il sonne mal à l'oreille, garder le
  sifflet calculé (il suffit de retirer le son de `SONS`).
- Roulement sur rail, cloche de passage à niveau, ambiance de gare, cloche de
  tram : des enregistrements CC0 sont repérés, pas encore intégrés.
