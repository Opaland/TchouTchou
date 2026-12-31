import { expect, test, type Page } from '@playwright/test'
import type { SondeRelief } from '../../src/babylon/relief'

// La 3D est calculée sans carte graphique dans le navigateur de test : ces parcours sont lents.
test.describe.configure({ timeout: 120_000 })

const OVALE = '/#circuit=LGGGGLGGGG&nom=Essai'
const toile = (page: Page) => page.locator('.scene canvas')
const sonde = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sonde: () => SondeRelief | undefined }).sonde())

async function ouvrir(page: Page) {
  await page.addInitScript(() => localStorage.setItem('tchoutchou-nouvelle-vue', 'oui'))
  await page.goto(OVALE)
  await page.getByRole('button', { name: 'En relief' }).click()
  await page.getByRole('group', { name: 'Comparer les deux vues en relief' }).getByRole('button', { name: 'Nouvelle vue' }).click()
  await expect.poll(async () => (await sonde(page))?.prete ?? false, { timeout: 60_000 }).toBe(true)
  const arret = page.getByRole('button', { name: 'Arrêter le train' })
  if (await arret.isEnabled()) await arret.click()
  await expect.poll(async () => (await sonde(page))!.train!.vitesse, { timeout: 60_000 }).toBe(0)
  await attendreDesImages(page)
}

async function attendreDesImages(page: Page) {
  const { images } = (await sonde(page))!
  await expect.poll(async () => (await sonde(page))!.images, { timeout: 60_000 }).toBeGreaterThan(images + 3)
}

/** Le bas de l'image, où il n'y a que le pré : ni voie, ni bête, ni ciel. Les boutons posés dessus ne comptent pas. */
async function pre(page: Page) {
  const png = await toile(page).screenshot({ scale: 'css', style: '.scene > :not(.toile) { visibility: hidden !important }' })
  return page.evaluate(async (png) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const feuille = document.createElement('canvas')
    feuille.width = image.width
    feuille.height = image.height
    const trait = feuille.getContext('2d')!
    trait.drawImage(image, 0, 0)
    return Array.from(trait.getImageData(0, Math.round(image.height * 0.82), image.width, Math.round(image.height * 0.16)).data)
  }, png.toString('base64'))
}

const changes = (a: number[], b: number[]) => a.filter((v, i) => i % 4 === 1 && Math.abs(v - b[i]!) > 12).length

test('l’herbe et les fleurs bougent au vent, même le train arrêté', async ({ page }) => {
  await ouvrir(page)
  const avant = await pre(page)
  await expect.poll(async () => changes(avant, await pre(page)), { timeout: 30_000 }).toBeGreaterThan(40)
})

test('en mouvements réduits, pas un brin ne bouge', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await ouvrir(page)
  const avant = await pre(page)
  await attendreDesImages(page)
  expect(changes(avant, await pre(page))).toBe(0)
})
