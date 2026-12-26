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
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icone.svg'],
      // Le client du comptage par photo est lourd et ne sert qu'aux parents qui ont une clé :
      // il n'est pas téléchargé d'avance. Rien de ce qui part chez Anthropic, ni de ce qui en revient,
      // n'est gardé par le service worker. Une seule règle de cache à l'exécution : les sons du train,
      // servis par le site lui-même, sont gardés à leur première écoute (ouverture de la vue en relief)
      // pour s'entendre ensuite sans réseau. Ils ne sont pas téléchargés d'avance non plus.
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        globIgnores: ['**/analyse-*.js'],
        runtimeCaching: [
          {
            // Une expression qui ne commence pas l'adresse ne vaut que pour le site lui-même.
            urlPattern: /\/sons\/[a-z-]+\.mp3$/,
            handler: 'CacheFirst',
            options: { cacheName: 'sons-du-train', expiration: { maxEntries: 30 }, cacheableResponse: { statuses: [200] } },
          },
        ],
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
        icons: [{ src: 'icone.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
      },
    }),
  ],
  worker: { format: 'es' },
  test: { environment: 'jsdom', include: ['tests/unit/**/*.test.ts'] },
})
