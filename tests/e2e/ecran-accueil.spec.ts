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
      // L'offre est usée : on ne dit pas que ce navigateur ne sait pas faire, mais comment la retrouver.
      await expect(bouton).toHaveCount(0)
      await expect(page.getByText(/Ce navigateur sait installer TchouTchou.*rouvrez-la/)).toBeVisible()
    })

  for (const nom of ['Mes rails', 'Mes circuits'])
    test(`« ${nom} » : une ligne en tête, sans défiler, mène à la carte ; le second appui n’y répond pas, et sa place reste`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 568 })
      await offrir(page, 'dismissed')
      await page.goto('/')
      await onglet(page, nom)
      const ligne = page.locator('.acces-installer')
      await expect(ligne).toHaveText('TchouTchou sur l’écran d’accueil')
      const cadre = (await ligne.boundingBox())!
      expect(cadre.y + cadre.height).toBeLessThan(568 / 2)
      expect(cadre.height).toBeGreaterThanOrEqual(44)
      await ligne.click()
      await expect(carte(page)).toBeFocused()
      const bouton = carte(page).getByRole('button', { name: 'Mettre sur l’écran d’accueil' })
      const refus = carte(page).getByRole('button', { name: 'Pas maintenant' })
      await expect(bouton).toBeInViewport({ ratio: 1 })
      await expect(refus).toBeInViewport({ ratio: 1 })
      await bouton.click()
      expect(await posees(page)).toBe(0)
      await page.waitForTimeout(1100)
      const avant = (await page.locator('.page > :nth-child(3)').boundingBox())!.y + (await page.evaluate(() => scrollY))
      await refus.click()
      await expect(carte(page).getByRole('status')).toBeFocused()
      await expect(ligne).toBeHidden()
      expect((await page.locator('.page > :nth-child(3)').boundingBox())!.y + (await page.evaluate(() => scrollY))).toBeCloseTo(avant, 0)
      // À l'ouverture suivante de l'écran, plus de ligne ni de place.
      await onglet(page, 'Idées')
      await onglet(page, nom)
      await expect(page.getByRole('heading', { level: 1, name: nom })).toBeVisible()
      await expect(ligne).toHaveCount(0)
    })

  test('l’offre arrive une fois « Mes rails » ouvert : rien ne bouge', async ({ page }) => {
    await page.goto('/')
    await onglet(page, 'Mes rails')
    const coffret = page.locator('.coffrets button').first()
    const avant = (await coffret.boundingBox())!.y
    await page.evaluate(() => window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt: async () => {}, userChoice: new Promise(() => {}) })))
    await expect(carte(page)).toBeAttached()
    expect((await coffret.boundingBox())!.y).toBe(avant)
    await expect(page.locator('.acces-installer')).toHaveCount(0)
  })
})

test('tablette Android en « site pour ordinateur » : un libellé qui ne nomme pas l’appareil', async ({ browser }) => {
  const contexte = await browser.newContext({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36', hasTouch: true, serviceWorkers: 'block' })
  const page = await contexte.newPage()
  await offrir(page, 'dismissed')
  await page.goto(test.info().project.use.baseURL!)
  await onglet(page, 'Mes circuits')
  await expect(carte(page).getByRole('button', { name: 'Installer TchouTchou' })).toBeVisible()
  await expect(carte(page)).not.toContainText('ordinateur')
  await contexte.close()
})

test.describe('Safari sur Mac', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15' })
  test('Réglages montre « Ajouter au Dock »', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' })
      Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 0 })
    })
    await page.goto('/')
    await ouvrirReglages(page)
    await expect(page.locator('.installation').filter({ hasText: 'Dock' })).toContainText(/«\s*Fichier\s*», puis «\s*Ajouter au Dock\s*»/)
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

    test('la copie de secours se dit avant le premier geste, et seulement s’il y a quelque chose à garder', async ({ page }) => {
      await page.goto('/')
      await onglet(page, 'Mes circuits')
      await carte(page).getByText('Voir les deux gestes').click()
      await expect(carte(page).getByRole('listitem')).toHaveCount(2)
      await expect(carte(page).getByText(/copie de secours/)).toHaveCount(0)
      await onglet(page, 'Mes rails')
      await page.locator('.coffrets button').first().click()
      await onglet(page, 'Mes circuits')
      await carte(page).getByText('Voir les deux gestes').click()
      const copie = (await carte(page).getByText(/copie de secours/).boundingBox())!
      expect(copie.y + copie.height).toBeLessThanOrEqual((await carte(page).getByRole('listitem').first().boundingBox())!.y)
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
