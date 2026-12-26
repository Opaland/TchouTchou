/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Chemins relatifs : le site fonctionne à la racine comme sous /TchouTchou/.
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icone.svg'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg,woff2}'] },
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
  // Les tests du solveur rejouent des dizaines de lots : sur une machine chargée, cinq secondes ne suffisent pas.
  test: { environment: 'jsdom', include: ['tests/unit/**/*.test.ts'], testTimeout: 60_000 },
})
