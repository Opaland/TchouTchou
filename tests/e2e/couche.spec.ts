import { expect, test, type Page } from '@playwright/test'
import { deuxAppuis } from './entree'

// Un téléphone se touche du doigt : sur un écran d'ordinateur, même très bas, rien ne prend l'écran tout seul.
const DEBOUT = { width: 390, height: 844 }
const COUCHES = [{ width: 844, height: 390 }, { width: 667, height: 375 }, { width: 568, height: 320 }]
const scene = (page: Page) => page.locator('.scene')

async function ouvrir(page: Page, taille: { width: number; height: number }) {
  await page.setViewportSize(taille)
  await page.goto('/#circuit=LGGGGLGGGG&nom=Essai')
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('canvas')).toBeVisible()
}
/**
 * Les boutons de la scène que le doigt ne peut pas toucher en leur centre. Un bouton non affiché en est un, sauf
 * `ranges` : là où l'écran en range exprès (les compteurs, partition ouverte).
 */
const horsDePortee = (page: Page, ranges = false) =>
  scene(page).evaluate((s, ranges) =>
    [...s.querySelectorAll('button')]
      .filter((b) => !ranges || b.getClientRects().length > 0)
      .filter((b) => {
        const r = b.getBoundingClientRect()
        return !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      })
      .map((b) => b.getAttribute('aria-label') ?? b.textContent),
    ranges,
  )

test.describe('au doigt', () => {
  test.use({ hasTouch: true, isMobile: true })

  for (const taille of COUCHES) {
    test(`téléphone couché, ${taille.width} × ${taille.height} : dans la locomotive, on freine sans faire défiler la page`, async ({ page }) => {
      await ouvrir(page, taille)
      await expect(scene(page)).toHaveAttribute('data-plein', 'false')
      await page.getByRole('button', { name: 'Dans la locomotive' }).click()
      await expect(scene(page)).toHaveAttribute('data-plein', 'true')
      expect(await horsDePortee(page)).toEqual([])
      await page.getByRole('button', { name: 'Arrêt', exact: true }).tap()
      await expect(page.getByRole('button', { name: 'Arrêt', exact: true })).toHaveAttribute('aria-pressed', 'true')
    })
  }

  for (const taille of COUCHES) {
    test(`téléphone couché, ${taille.width} × ${taille.height} : la partition ouverte laisse les boutons ronds à portée, même en choisissant un train`, async ({ page }) => {
      await ouvrir(page, DEBOUT)
      await page.setViewportSize(taille)
      await expect(scene(page)).toHaveAttribute('data-plein', 'true')
      const clochettes = page.getByRole('button', { name: 'Clochettes', exact: true })
      await clochettes.tap()
      const portee = page.locator('.partition .portee')
      await expect(portee).toBeVisible()
      expect(await horsDePortee(page, true)).toEqual([])
      const choisir = page.getByRole('button', { name: 'Changer de train' })
      await choisir.tap()
      // Le choix défile : seuls les boutons ronds comptent ici.
      const ronds = () => scene(page).evaluate((s) => [...s.querySelectorAll('.rond')].filter((b) => b.getClientRects().length > 0).filter((b) => { const r = b.getBoundingClientRect(); return !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) }).map((b) => b.getAttribute('aria-label')))
      expect(await ronds()).toEqual([])
      await choisir.tap()
      await expect(portee).toBeVisible()
      await clochettes.tap()
      await expect(portee).toHaveCount(0)
    })
  }

  for (const taille of [{ width: 320, height: 568 }, { width: 320, height: 520 }, { width: 390, height: 460 }]) {
    test(`petit téléphone debout, ${taille.width} × ${taille.height} : en montant dans la locomotive, levier et klaxon sont à l’écran, et le choix de la vue aussi`, async ({ page }) => {
      await ouvrir(page, taille)
      await page.getByRole('button', { name: 'Dans la locomotive' }).click()
      await expect(page.getByRole('button', { name: 'Klaxon du train' })).toBeInViewport({ ratio: 1 })
      expect(await horsDePortee(page)).toEqual([])
      await expect(page.getByRole('button', { name: 'En relief' })).toBeInViewport({ ratio: 0.9 })
      await page.getByRole('button', { name: 'Arrêt', exact: true }).tap()
      await expect(page.getByRole('button', { name: 'Arrêt', exact: true })).toHaveAttribute('aria-pressed', 'true')
    })
  }

  test('écran étroit et très bas : le levier et le klaxon passent avant le choix de la vue', async ({ page }) => {
    await ouvrir(page, { width: 320, height: 460 })
    await page.getByRole('button', { name: 'Dans la locomotive' }).click()
    await expect(page.getByRole('button', { name: 'Klaxon du train' })).toBeInViewport({ ratio: 1 })
    expect(await horsDePortee(page)).toEqual([])
  })

  test('téléphone de taille courante : tout tient déjà, la page ne bouge pas', async ({ page }) => {
    await ouvrir(page, { width: 390, height: 844 })
    await page.getByRole('button', { name: 'Dans la locomotive' }).click()
    await expect(page.getByRole('button', { name: 'Klaxon du train' })).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => scrollY)).toBe(0)
  })

  test('coucher le téléphone met la 3D en grand, le redresser la remet à sa place', async ({ page }) => {
    await ouvrir(page, DEBOUT)
    await expect(scene(page)).toHaveAttribute('data-plein', 'false')
    for (let i = 0; i < 2; i++) {
      await page.setViewportSize(COUCHES[0]!)
      await expect(scene(page)).toHaveAttribute('data-plein', 'true')
      await page.setViewportSize(DEBOUT)
      await expect(scene(page)).toHaveAttribute('data-plein', 'false')
    }
  })

  test('qui réduit la vue n’est pas contredit, et le bouton « retour » la réduit aussi sans quitter le circuit', async ({ page }) => {
    await ouvrir(page, DEBOUT)
    await page.setViewportSize(COUCHES[0]!)
    await deuxAppuis(page.getByRole('button', { name: 'Quitter le plein écran' }), (b) => b.tap())
    await expect(scene(page)).toHaveAttribute('data-plein', 'false')
    await page.waitForTimeout(400)
    await expect(scene(page)).toHaveAttribute('data-plein', 'false')
    await page.getByRole('button', { name: 'Dans la locomotive' }).tap()
    await expect(scene(page)).toHaveAttribute('data-plein', 'true')
    await page.goBack()
    await expect(scene(page)).toHaveAttribute('data-plein', 'false')
    await expect(page.getByRole('heading', { name: 'Essai' })).toBeVisible()
  })

  test('couché pendant le mode casque : à la sortie, la scène prend l’écran comme si on venait de coucher le téléphone', async ({ page }) => {
    await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new Error('refusé')) })
    await ouvrir(page, DEBOUT)
    await page.getByRole('button', { name: 'Dans la locomotive' }).tap()
    await page.getByRole('button', { name: 'Mode casque' }).tap()
    await page.setViewportSize(COUCHES[0]!)
    // Train en route, un appui qui frôle le bouton ne fait pas sortir du casque.
    const sortie = page.getByRole('button', { name: /quitter le mode casque/i })
    await sortie.tap()
    await expect(sortie).toHaveText('Oui, quitter le mode casque')
    await expect(scene(page)).toHaveAttribute('data-casque', 'true')
    await page.waitForTimeout(500)
    await sortie.tap()
    await expect(scene(page)).toHaveAttribute('data-casque', 'false')
    await expect(scene(page)).toHaveAttribute('data-plein', 'true')
    // Un nouveau tour dans le casque, commencé en grand, y ramène aussi.
    await page.getByRole('button', { name: 'Mode casque' }).tap()
    await deuxAppuis(sortie, (b) => b.tap())
    await expect(scene(page)).toHaveAttribute('data-plein', 'true')
    await page.setViewportSize(DEBOUT)
    await expect(scene(page)).toHaveAttribute('data-plein', 'false')
  })

  test('monté dans la locomotive téléphone couché, puis redressé sur un tout petit écran : levier et klaxon sont à l’écran', async ({ page }) => {
    await ouvrir(page, { width: 568, height: 320 })
    await page.getByRole('button', { name: 'Dans la locomotive' }).tap()
    await expect(scene(page)).toHaveAttribute('data-plein', 'true')
    await page.setViewportSize({ width: 320, height: 568 })
    await expect(scene(page)).toHaveAttribute('data-plein', 'false')
    await expect(page.getByRole('button', { name: 'Klaxon du train' })).toBeInViewport({ ratio: 1 })
    await expect.poll(() => horsDePortee(page)).toEqual([])
  })

  test('qui lit les pièces à sortir, plus bas, et tourne son téléphone, continue sa lecture', async ({ page }) => {
    await ouvrir(page, DEBOUT)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await expect.poll(() => scene(page).evaluate((s) => s.getBoundingClientRect().bottom)).toBeLessThan(200)
    await page.waitForTimeout(300)
    await page.setViewportSize(COUCHES[0]!)
    await page.waitForTimeout(400)
    await expect(scene(page)).toHaveAttribute('data-plein', 'false')
  })

  test('sans 3D sur l’appareil, tourner le téléphone ne change rien au bouton « retour »', async ({ page }) => {
    await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
    await page.setViewportSize(DEBOUT)
    await page.goto('/#circuit=LGGGGLGGGG&nom=Essai')
    await page.getByRole('button', { name: 'En relief' }).click()
    await expect(page.getByText('ne sait pas afficher la 3D')).toBeVisible()
    const hauteur = () => page.evaluate(() => (history.state as { tchou?: number } | null)?.tchou)
    const avant = await hauteur()
    await page.setViewportSize(COUCHES[0]!)
    await page.waitForTimeout(400)
    expect(await hauteur()).toBe(avant)
  })

  test('un écran partagé en deux, téléphone debout, ne passe pas en grand', async ({ page }) => {
    await ouvrir(page, { width: 412, height: 380 })
    await page.getByRole('button', { name: 'Dans la locomotive' }).click()
    await page.waitForTimeout(400)
    await expect(scene(page)).toHaveAttribute('data-plein', 'false')
  })

  test('le plein écran choisi au bouton reste, même si l’on tourne le téléphone', async ({ page }) => {
    // Comme sur iPhone, où la scène reste en plein cadre : le navigateur de test ne se redimensionne pas en vrai plein écran.
    await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new Error('refusé')) })
    await ouvrir(page, DEBOUT)
    await page.getByRole('button', { name: 'Plein écran', exact: true }).tap()
    await expect(scene(page)).toHaveAttribute('data-plein', 'true')
    await page.setViewportSize(COUCHES[0]!)
    await page.setViewportSize(DEBOUT)
    await page.waitForTimeout(400)
    await expect(scene(page)).toHaveAttribute('data-plein', 'true')
  })
})

test.describe('à la souris', () => {
  test.use({ hasTouch: false, isMobile: false })
  test('une fenêtre d’ordinateur très basse ne passe pas en grand toute seule', async ({ page }) => {
    await ouvrir(page, COUCHES[0]!)
    await page.getByRole('button', { name: 'Dans la locomotive' }).click()
    await page.waitForTimeout(400)
    await expect(scene(page)).toHaveAttribute('data-plein', 'false')
  })
})
