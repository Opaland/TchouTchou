/** Mettre TchouTchou sur l'écran d'accueil. Le navigateur de test n'installe rien : son offre est imitée. */
import { expect, test, type Page } from '@playwright/test'
import { ouvrirReglages } from './porte'

const carte = (page: Page) => page.getByRole('region', { name: 'Installer TchouTchou' })
const onglet = (page: Page, nom: string) => page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: nom }).click()

/** Imite Chrome sur Android : l'offre arrive dès que la page est lue, avant le premier dessin. */
async function offrir(page: Page, outcome: 'accepted' | 'dismissed') {
  await page.addInitScript((outcome) => {
    const w = window as unknown as { posees: number }
    w.posees = 0
    document.addEventListener('DOMContentLoaded', () => {
      const e = new Event('beforeinstallprompt', { cancelable: true })
      window.dispatchEvent(Object.assign(e, { prompt: async () => void w.posees++, userChoice: Promise.resolve({ outcome }) }))
    })
  }, outcome)
}
const posees = (page: Page) => page.evaluate(() => (window as unknown as { posees: number }).posees)

test.describe('Android', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' })

  test('l’offre venue avant l’écran est gardée ; un appui pose la question, et on ne propose plus rien', async ({ page }) => {
    // La police tarde : l'écran se dessine longtemps après l'offre.
    await page.route('**/*.woff2', async (r) => {
      await new Promise((f) => setTimeout(f, 800))
      await r.continue()
    })
    await offrir(page, 'accepted')
    await page.goto('/')
    await expect(page.locator('h1').first()).toBeVisible()
    // Le premier écran est celui de l'enfant.
    await expect(carte(page)).toHaveCount(0)
    await onglet(page, 'Mes circuits')
    await carte(page).getByRole('button', { name: 'Mettre sur l’écran d’accueil' }).dblclick()
    await expect(carte(page).getByRole('status')).toContainText('L’installation est lancée')
    expect(await posees(page)).toBe(1)
    await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
    await onglet(page, 'Mes rails')
    await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
    await expect(carte(page)).toHaveCount(0)
    await ouvrirReglages(page)
    await expect(page.getByText('TchouTchou est installé sur cet appareil.')).toBeVisible()
  })

  for (const comment of ['Pas maintenant', 'Mettre sur l’écran d’accueil'])
    test(`un refus (« ${comment} ») est retenu ; Réglages garde le chemin`, async ({ page }) => {
      await offrir(page, 'dismissed')
      await page.goto('/')
      await onglet(page, 'Mes circuits')
      await carte(page).getByRole('button', { name: comment }).click()
      await expect(carte(page).getByRole('status')).toContainText('Le chemin reste dans Réglages')
      await expect(carte(page).getByRole('status')).toBeFocused()
      await page.reload()
      await onglet(page, 'Mes circuits')
      await expect(page.getByRole('heading', { level: 1, name: 'Mes circuits' })).toBeVisible()
      await expect(carte(page)).toHaveCount(0)
      await ouvrirReglages(page)
      const bouton = page.getByRole('button', { name: 'Mettre sur l’écran d’accueil' })
      await bouton.click()
      expect(await posees(page)).toBe(1)
      // L'offre est usée : reste le menu du navigateur.
      await expect(bouton).toHaveCount(0)
      await expect(page.getByText(/Ouvrez le menu du navigateur/)).toBeVisible()
    })
})

test('navigateur qui n’installe pas : aucune proposition, et Réglages le dit sans rien promettre', async ({ page }, infos) => {
  // Ni installation, ni réserve pour marcher sans réseau.
  await page.addInitScript(() => Reflect.deleteProperty(Navigator.prototype, 'serviceWorker'))
  await page.goto('/')
  await onglet(page, 'Mes circuits')
  await expect(page.getByRole('heading', { level: 1, name: 'Mes circuits' })).toBeVisible()
  await expect(carte(page)).toHaveCount(0)
  await ouvrirReglages(page)
  await expect(page.getByText(infos.project.name === 'telephone' ? /Ouvrez le menu du navigateur/ : /Ce navigateur ne propose pas d’installer/)).toBeVisible()
  await expect(page.getByText(/Ce navigateur ne garde pas TchouTchou/)).toBeVisible()
})

const POMMES = {
  iPhone: { ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1', plateforme: 'iPhone', taille: { width: 390, height: 844 }, ou: 'à côté de l’adresse' },
  // L'iPad se présente comme un Mac.
  iPad: { ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15', plateforme: 'MacIntel', taille: { width: 820, height: 1180 }, ou: 'en haut à droite' },
}
for (const [nom, { ua, plateforme, taille, ou }] of Object.entries(POMMES))
  test.describe(nom, () => {
    test.use({ userAgent: ua, viewport: taille, screen: taille })
    test.beforeEach(({ page }) =>
      page.addInitScript((p) => {
        Object.defineProperty(navigator, 'platform', { get: () => p })
        Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 })
      }, plateforme),
    )

    test('les deux gestes en images, un refus retenu, et le chemin dans Réglages', async ({ page }) => {
      await page.goto('/')
      await onglet(page, 'Mes circuits')
      await carte(page).getByText('Voir les deux gestes').click()
      await expect(carte(page).getByRole('listitem')).toHaveCount(2)
      await expect(carte(page).getByRole('listitem').first()).toContainText(ou)
      await expect(carte(page).locator('svg')).toHaveCount(2)
      await expect(carte(page).getByText(/Ouvrez d’abord TchouTchou dans Safari/)).toHaveCount(0)
      await carte(page).getByRole('button', { name: 'Pas maintenant' }).click()
      await page.reload()
      await onglet(page, 'Mes circuits')
      await expect(page.getByRole('heading', { level: 1, name: 'Mes circuits' })).toBeVisible()
      await expect(carte(page)).toHaveCount(0)
      await ouvrirReglages(page)
      await expect(page.locator('.gestes li')).toHaveCount(2)
    })

    test('ouverte depuis l’écran d’accueil : rien à proposer', async ({ page }) => {
      await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }))
      await page.goto('/')
      await onglet(page, 'Mes circuits')
      await expect(page.getByRole('heading', { level: 1, name: 'Mes circuits' })).toBeVisible()
      await expect(carte(page)).toHaveCount(0)
      await ouvrirReglages(page)
      await expect(page.getByText('TchouTchou est installé sur cet appareil.')).toBeVisible()
      await expect(page.locator('.gestes')).toHaveCount(0)
    })
  })
