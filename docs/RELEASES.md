# Versions et releases

## Numérotation

- **X.0.0, majeure** : l'usage ou les données gardées changent.
- **X.Y.0, mineure** : une nouveauté.
- **X.Y.Z, corrective** : des corrections.

## Ce que fait une release

1. Le numéro dans `package.json` (`npm version X.Y.Z --no-git-tag-version`,
   qui suit aussi dans `package-lock.json`).
2. Trois points en mots simples, avec la date, dans `src/nouveautes.json` :
   c'est ce que l'application montre au bas des Réglages.
3. Dans `CHANGELOG.md`, « Non publié » prend le numéro et la date
   (`## X.Y.Z — 28 décembre 2026`), sous une section « Non publié » vide.
4. La documentation est mise à jour.
5. Le texte de la release, écrit pour être lu, dans `docs/releases/X.Y.Z.md` :
   « L’application » puis « Le moteur », les tickets classés en Nouveautés,
   Améliorations pour les enfants, Préparations, Corrections et Préparations
   techniques (toute autre rubrique arrête `scripts/release.mjs`). Une fois le site publié, la « Mise en ligne » crée
   l'étiquette `vX.Y.Z` et la release GitHub (tâche `etiquette`).
6. Les issues réglées sont fermées, celles qui restent sont redécrites.
7. Les worktrees et les branches **fusionnées** sont nettoyés. Jamais un
   travail non fusionné.

## Maintenances mensuelles

| Jour du mois | Maintenance |
| --- | --- |
| le 5 | CI |
| le 15 | code |
| le 25 | tests |
| le 29 | refactorisation |
