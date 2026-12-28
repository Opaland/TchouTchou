---
name: verifier-pwa
description: Vérifier la distribution de TchouTchou en PWA (manifeste, icônes, service worker, précache, mise à jour) sur le site en ligne ou sur la version construite. À lancer après une mise en ligne, et dès qu'on touche vite.config.ts, index.html, les icônes ou src/etat/maj.ts.
---

# Vérifier la PWA

1. Site en ligne :

   ```bash
   node scripts/verifier-pwa.mjs
   ```

   Derrière un mandataire, préfixer par `NODE_USE_ENV_PROXY=1`.

2. Version locale : `npm run build && npm run preview`, puis
   `node scripts/verifier-pwa.mjs http://localhost:4321/`.

3. Le comportement (hors ligne, nouvelle version, deux onglets) se joue dans le
   navigateur de test : `npm run e2e -- mise-a-jour`.

4. Dire ce qui n'a pas été essayé : l'installation sur un vrai iPhone et un
   vrai Android ne se vérifie pas d'ici.

Un « NON » n'est pas toujours un défaut du dépôt : le site en ligne est en
retard d'une fusion tant que « Mise en ligne » n'est pas verte.
