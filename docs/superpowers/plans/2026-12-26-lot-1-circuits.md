# TchouTchou lot 1 — inventaire, propositions, 2D/3D, vue locomotive — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Une application web installable où l'on saisit ses rails Ikea et où l'on reçoit au moins 3 circuits fermés réalisables, visibles en 2D, en 3D colorée par hauteur et en vue locomotive.

**Architecture:** Un noyau `src/domaine` pur (géométrie, validation, solveur), sans React ni three.js, entièrement testé. L'interface React lit un magasin zustand persistant ; le solveur tourne dans un Web Worker ; la 3D est du three.js nu monté dans un composant.

**Tech Stack:** Vite, React, TypeScript, zustand, three.js, vite-plugin-pwa, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-26-tchoutchou-design.md`

## Global Constraints

- Interface en français ; identifiants de code en français, comme les dépôts voisins.
- Unités : millimètres et degrés dans le domaine.
- Aucune donnée ne quitte l'appareil ; aucune clé, aucune photo dans le dépôt.
- Un circuit proposé n'utilise jamais plus de pièces que l'inventaire.
- Tolérance de fermeture par défaut : 8 mm et 3°, réglable.
- Mise en ligne : flux GitHub Pages préparé, déclenché sur `main` seulement.

## Review Focus

1. Inventaire vide ou insuffisant (moins de 8 courbes) : message clair, pas d'écran vide ni d'attente infinie.
2. Cotes de calibrage absurdes (0, négatives, texte) : refusées, les cotes précédentes restent.
3. Circuit qui se croise à plat : jamais proposé ; un croisement n'est admis que sous un pont.
4. Données enregistrées d'une ancienne version ou corrompues : l'application démarre avec les valeurs par défaut.
5. Téléphone sans WebGL : la vue 2D reste utilisable, la 3D affiche une explication.

---

### Task 1 : socle et catalogue

**Files:** `package.json`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `index.html`, `src/domaine/pieces.ts`, `tests/unit/pieces.test.ts`

**Produces:**
- `type Genre = 'droite' | 'courbe' | 'rampe' | 'special'`
- `interface TypePiece { id: string; nom: string; genre: Genre; longueur?: number; rayon?: number; angle?: number; hauteur?: number; marque: 'ikea' | 'brio' }`
- `type Inventaire = Record<string, number>`
- `interface Cotes { droiteLongue: number; droiteCourte: number; rayon: number; angleGrande: number; anglePetite: number; rampe: number; hauteurPont: number; largeur: number }`
- `COTES_DEFAUT: Cotes`, `catalogue(cotes: Cotes): TypePiece[]`, `COFFRETS`, `inventaireDepuisCoffrets(q: Record<string, number>): Inventaire`

- [ ] Test : `catalogue(COTES_DEFAUT)` contient `droite-longue`, `droite-courte`, `courbe-grande`, `courbe-petite`, `rampe`, `pilier`, `clochette-brio` ; additionner deux coffrets additionne les quantités.
- [ ] Implémenter, `npm run porte` vert, commit.

### Task 2 : géométrie et tracé

**Files:** `src/domaine/geometrie.ts`, `src/domaine/circuit.ts`, `tests/unit/circuit.test.ts`

**Produces:**
- `interface Pose { x: number; y: number; z: number; cap: number }` (cap en degrés, sens trigonométrique)
- `type Element = { piece: string; sens?: 1 | -1 }` (`sens` : 1 gauche, -1 droite pour une courbe ; 1 montée, -1 descente pour une rampe)
- `interface Circuit { id: string; nom: string; elements: Element[] }`
- `avancer(pose: Pose, e: Element, cat: Map<string, TypePiece>): Pose`
- `tracer(c: Circuit, cat): { poses: Pose[]; fin: Pose; ecart: { distance: number; angle: number; hauteur: number } }`
- `echantillonner(c, cat, pas: number): Array<Pose & { element: number }>`
- `emprise(c, cat): { largeur: number; profondeur: number; minX: number; minY: number }`
- `compter(c): Inventaire`

- [ ] Tests : 8 courbes de 45° ferment à moins de 0,01 mm ; ovale 8 courbes + 4 droites ferme ; une droite avance de sa longueur ; montée puis descente revient à z = 0.
- [ ] Implémenter, commit.

### Task 3 : validation

**Files:** `src/domaine/validation.ts`, `tests/unit/validation.test.ts`

**Produces:** `valider(c, cat, inv, opt: { tolDistance: number; tolAngle: number; largeur: number; espace?: { largeur: number; profondeur: number } }): { ok: boolean; problemes: Probleme[] }` avec `Probleme = { code: 'ouvert' | 'manque' | 'croisement' | 'trop-grand' | 'piliers' | 'hauteur'; detail: string }`.

- [ ] Tests : ovale valide ; ovale avec 7 courbes au stock → `manque` ; huit à plat → `croisement` ; huit avec pont → valide ; pont sans piliers → `piliers` ; espace trop petit → `trop-grand`.
- [ ] Implémenter (croisement : points échantillonnés de pièces non voisines à moins de `largeur` en plan et à moins de 50 mm en hauteur), commit.

### Task 4 : solveur

**Files:** `src/domaine/solveur.ts`, `src/domaine/alea.ts`, `tests/unit/solveur.test.ts`, `src/solveur.worker.ts`

**Produces:** `proposer(inv, cat, opt: { graine: number; budgetMs: number; nombre: number; espace?; tol }): Proposition[]` avec `Proposition = { circuit: Circuit; etiquette: string; pieces: number; emprise; avecPont: boolean; difficulte: 1 | 2 | 3; restantes: Inventaire }`.

Approche : générateurs de candidats (motif répété 2 ou 4 fois dont la rotation nette vaut 180° ou 90°, donc fermeture exacte ; huit avec pont ; marche aléatoire guidée), tous filtrés par `valider`, dédoublonnés par signature canonique (rotation cyclique, inversion, miroir), puis sélection diversifiée.

- [ ] Tests : avec un coffret de 50 pièces, au moins 3 propositions toutes valides et de signatures distinctes ; avec ramps et piliers, au moins une `avecPont` ; avec 4 courbes, liste vide ; même graine → mêmes résultats ; 0 pièce → liste vide sans erreur.
- [ ] Implémenter, commit.

### Task 5 : magasin et calibrage

**Files:** `src/etat/magasin.ts`, `src/domaine/calibrage.ts`, `tests/unit/calibrage.test.ts`, `tests/unit/magasin.test.ts`

**Produces:** `cotesDepuisMesures(m: { droiteLongue: number; droiteCourte: number; diametreCercle: number }): Cotes | null` ; magasin `useMagasin` (inventaire, cotes, favoris, mode enfant) persistant sous la clé `tchoutchou-v1`.

- [ ] Tests : mesures nulles, négatives ou non finies → `null` ; données corrompues → valeurs par défaut.
- [ ] Implémenter, commit.

### Task 6 : interface, 2D, 3D, vue locomotive

**Files:** `src/App.tsx`, `src/vues/{Inventaire,Idees,FicheCircuit,Reglages}.tsx`, `src/vues/Plan2D.tsx`, `src/trois/scene.ts`, `src/vues/Vue3D.tsx`, `src/style.css`

- Plan 2D en SVG : rails colorés par hauteur (sol, montée, haut), ombre portée, légende textuelle.
- 3D : rails extrudés le long de l'axe, piliers, sol, train animé ; bascule « vue d'ensemble / dans la locomotive ».
- Sans WebGL : message et repli sur le plan 2D.

- [ ] Implémenter, vérifier à l'écran (captures téléphone et PC), commit.

### Task 7 : installation hors ligne, bout en bout, CI

**Files:** `vite.config.ts` (PWA), `public/icones`, `tests/e2e/parcours.spec.ts`, `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `README.md`, `CLAUDE.md`

- [ ] E2E : choisir un coffret → Idées affiche au moins 3 circuits → ouvrir → plan 2D visible → 3D → vue locomotive ; inventaire vide → message.
- [ ] CI : lint, typecheck, tests, build, e2e. Déploiement Pages sur `main`.
- [ ] Commit, push.
