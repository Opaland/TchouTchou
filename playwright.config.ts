import { defineConfig, devices } from '@playwright/test'

// PORT_E2E permet à plusieurs copies du dépôt de lancer leurs parcours en même temps.
const port = Number(process.env.PORT_E2E ?? 4321)

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: `http://localhost:${port}`, serviceWorkers: 'block', trace: 'off' },
  projects: [
    { name: 'telephone', use: { ...devices['Pixel 7'] } },
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
