/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Règles de contenu du site mis en ligne : aucun script venu d'ailleurs ne
 * s'exécute, et les requêtes de la page (données, images, formulaires, cadres)
 * ne sortent que vers le service du comptage par photo. C'est `script-src` qui
 * protège la clé du parent : une CSP n'empêche pas une navigation vers une
 * autre adresse, et en `<meta>` elle ne porte ni `frame-ancestors` ni `sandbox`.
 * Pas en développement, où l'outil de rechargement a besoin de scripts écrits
 * dans la page.
 */
const REGLES = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self' data:",
  "connect-src 'self' blob: data: https://api.anthropic.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ')

/**
 * Babylon porte ses effets en deux langues ; le jeu ne dessine qu'en WebGL (GLSL). Les textes pour WebGPU
 * seraient mis en cache sur chaque téléphone sans jamais servir : on les vide.
 */
function sansWebGPU(): Plugin {
  return {
    name: 'sans-webgpu',
    apply: 'build',
    load: (id) => (id.includes('/@babylonjs/core/ShadersWGSL/') ? 'export {}' : null),
  }
}

function reglesDeContenu(): Plugin {
  return {
    name: 'regles-de-contenu',
    apply: 'build',
    transformIndexHtml: (html) => ({
      html,
      tags: [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: REGLES }, injectTo: 'head-prepend' }],
    }),
  }
}

export default defineConfig({
  // Chemins relatifs : le site fonctionne à la racine comme sous /TchouTchou/.
  base: './',
  plugins: [
    react(),
    reglesDeContenu(),
    sansWebGPU(),
    VitePWA({
      // Une nouvelle version attend un appui (`etat/maj.ts`) : un rechargement imposé perdait les photos à compter.
      registerType: 'prompt',
      includeAssets: ['icone.svg'],
      // Le client du comptage par photo est lourd et ne sert qu'aux parents qui ont une clé :
      // il n'est pas téléchargé d'avance. Aucune règle de cache à l'exécution : rien de ce qui
      // part chez Anthropic, ni de ce qui en revient, n'est gardé par le service worker.
      // Le moteur du jeu dépasse les 2 Mo que le cache accepte par défaut.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        // Le reste ne sert jamais ici : les alphabets devanagari et vietnamien de la police, et les lecteurs
        // de fichiers d'image du moteur du jeu, dont les textures sont toutes dessinées par le code.
        globIgnores: ['**/analyse-*.js', '**/node.browser-*.js', '**/*-devanagari-*.woff2', '**/*-vietnamese-*.woff2', '**/*TextureLoader-*.js'],
        // Les effets vidés par `sansWebGPU` laissent chacun un fichier vide : rien à télécharger.
        manifestTransforms: [(entrees) => ({ manifest: entrees.filter((e) => e.size > 0) })],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
      manifest: {
        name: 'TchouTchou',
        short_name: 'TchouTchou',
        description: 'Des idées de circuits pour vos rails de train en bois.',
        lang: 'fr',
        display: 'standalone',
        start_url: '.',
        background_color: '#f6efe2',
        theme_color: '#1f5f4a',
        // Des PNG pour l'écran d'accueil (Android en veut un de 192 et un de 512), et une icône à part
        // pour la découpe en rond : son dessin tient dans le milieu. `node scripts/icones.mjs` les redessine.
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icone-decoupe-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icone.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
    }),
  ],
  worker: { format: 'es' },
  // Les tests du solveur rejouent des dizaines de lots : sur une machine chargée, cinq secondes ne suffisent pas.
  test: { environment: 'jsdom', include: ['tests/unit/**/*.test.ts'], testTimeout: 60_000 },
})
