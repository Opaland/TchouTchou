import { defineConfig, devices } from '@playwright/test'

// PORT_E2E permet à plusieurs copies du dépôt de lancer leurs parcours en même temps.
const port = Number(process.env.PORT_E2E ?? 4321)

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  reporter: 'list',
  // Une attente s'arrête dès que l'état voulu est là : ce délai ne ralentit rien, il évite qu'une machine chargée
  // passe pour un défaut. Les 5 s d'origine ont rougi plusieurs parcours sans raison (issues 265, 278, 282, 283, 319).
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: { baseURL: `http://localhost:${port}`, serviceWorkers: 'block', trace: 'off' },
  projects: [
    // Un point par pixel : sans carte graphique, la 3D en double définition prend quatre fois plus de temps à peindre,
    // et les parcours mesurent en pixels CSS, qui ne changent pas.
    { name: 'telephone', use: { ...devices['Pixel 7'], deviceScaleFactor: 1 } },
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    // Un port choisi exprès doit être libre : s'il sert déjà la copie d'un autre, les parcours jugeraient le mauvais build.
    reuseExistingServer: process.env.PORT_E2E === undefined,
    timeout: 120_000,
  },
})
