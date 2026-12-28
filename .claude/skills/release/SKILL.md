---
name: release
description: Publier une version de TchouTchou (numéro, nouveautés, journal, étiquette). À lancer quand le propriétaire demande une release.
---

# Release

`docs/RELEASES.md` fait foi. Dans l'ordre :

1. Choisir le numéro avec la règle de `docs/RELEASES.md`, le poser :
   `npm version X.Y.Z --no-git-tag-version`.
2. `src/nouveautes.json` : la même version, la date, trois points en mots d'un
   parent. Ils se montrent au bas des Réglages **et** dans la carte « Quoi de
   neuf » après la mise à jour.
3. `CHANGELOG.md` : « Non publié » prend le numéro et la date, sous une section
   « Non publié » vide.
4. Porte, parcours, puis PR. L'étiquette `vX.Y.Z` et la release GitHub se font
   après la « Mise en ligne » verte, avec l'accord du propriétaire.
5. Contrôler le site publié avec le skill `verifier-pwa`.
