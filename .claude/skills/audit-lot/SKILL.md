---
name: audit-lot
description: Mener l'audit multi-persona et les trois revues d'un lot de TchouTchou avant d'ouvrir sa PR (voir AGENTS.md). À lancer quand le lot est écrit et que la porte est verte.
---

# Audit d'un lot

Préalable : `npm run porte` et `npm run e2e -- --trace off` verts. Construire une
fois l'application ; les agents ne la reconstruisent pas.

1. Lire `git diff origin/main...HEAD --stat` et dire quels personas de
   `docs/PERSONAS.md` sont concernés, et si le lot touche des écrans d'enfant,
   d'adulte ou d'impression.
2. Lancer **en parallèle**, chacun avec son dossier de travail et ses interdits
   (ni `npm install`, ni `build`, ni suppression hors de ce dossier, aucune
   modification du dépôt) :
   - `parcours`, une fois par persona concernée ;
   - `ines`, plus `zoe` et `lou` (enfants) ou `armand` et `victor` (adultes) ;
   - `relecteur-adverse` ;
   - `verificateur-de-tests` sur les tests ajoutés (seul à pouvoir modifier : le
     lancer à part, quand les autres ont fini) ;
   - `pwa` si le lot touche la distribution, `gardien-ia` s'il touche `src/ia`.
3. Reproduire chaque constat avant de le croire. Haut ou moyen : corriger avec
   son test vu rouge. Bas : une issue par constat, étiquette `bas`.
4. Écrire le bilan des audits et des trois revues (lot, code, design) dans la
   description de la PR, avec ce qui n'a pas été essayé sur un vrai appareil.
