import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => vi.unstubAllEnvs())

const serveur = async (port: string | undefined) => {
  vi.resetModules()
  vi.stubEnv('PORT_E2E', port)
  const { default: config } = await import('../../playwright.config')
  return config.webServer as { url: string; reuseExistingServer: boolean }
}

it('un port donné par PORT_E2E doit être libre : on ne juge jamais en silence le build d’une autre copie', async () => {
  expect(await serveur('4999')).toMatchObject({ url: 'http://localhost:4999', reuseExistingServer: false })
})

it('sans PORT_E2E, le serveur déjà lancé chez soi sert encore', async () => {
  expect(await serveur(undefined)).toMatchObject({ url: 'http://localhost:4321', reuseExistingServer: true })
})
