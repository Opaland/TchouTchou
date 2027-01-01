import { expect, test, type Page } from '@playwright/test'
import type { SondeRelief } from '../../src/babylon/relief'

// La 3D est calculée sans carte graphique dans le navigateur de test : ces parcours sont lents.
test.describe.configure({ timeout: 180_000 })

const OVALE = '/#circuit=LGGGGLGGGG&nom=Ovale'
const lente = { timeout: 90_000 }
const toile = (page: Page) => page.locator('.scene canvas')
const sonde = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sonde: () => SondeRelief }).sonde())
const temps = (page: Page) => page.getByRole('button', { name: /^Changer le temps/ })

async function peinte(page: Page) {
  await expect.poll(async () => (await sonde(page))?.prete ?? false, lente).toBe(true)
  const { images } = await sonde(page)
  await expect.poll(async () => (await sonde(page)).images, lente).toBeGreaterThan(images + 2)
}
async function ouvrir(page: Page) {
  await page.addInitScript(() => localStorage.setItem('tchoutchou-nouvelle-vue', 'oui'))
  await page.goto(OVALE)
  await page.getByRole('button', { name: 'En relief' }).click()
  await page.getByRole('group', { name: 'Comparer les deux vues en relief' }).getByRole('button', { name: 'Nouvelle vue' }).click()
  await peinte(page)
}
const choisir = async (page: Page, meteo: string) =>
  page.addInitScript((m) => localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ meteo: m })), meteo)

/** La couleur moyenne et l'écart entre les points de la scène peinte, boutons cachés. */
async function teinte(page: Page) {
  const png = (await toile(page).screenshot({ scale: 'css', style: '.scene > :not(.toile) { visibility: hidden !important }' })).toString('base64')
  return page.evaluate(async (png) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const feuille = document.createElement('canvas')
    feuille.width = image.width
    feuille.height = image.height
    const trait = feuille.getContext('2d')!
    trait.drawImage(image, 0, 0)
    const d = trait.getImageData(0, 0, image.width, image.height).data
    const clairs: number[] = []
    let [r, v, b] = [0, 0, 0]
    for (let i = 0; i < d.length; i += 4) {
      r += d[i]!
      v += d[i + 1]!
      b += d[i + 2]!
      clairs.push((d[i]! + d[i + 1]! + d[i + 2]!) / 3)
    }
    const n = clairs.length
    const moyenne = clairs.reduce((a, c) => a + c, 0) / n
    return { r: r / n, v: v / n, b: b / n, ecart: Math.sqrt(clairs.reduce((a, c) => a + (c - moyenne) ** 2, 0) / n) }
  }, png)
}

test('un bouton fait tourner le temps, le nomme, et le choix reste sur l’appareil', async ({ page }) => {
  await ouvrir(page)
  await expect(temps(page)).toHaveAccessibleName('Changer le temps (Beau temps)')
  expect(await sonde(page)).toMatchObject({ meteo: 'beau', averse: 0 })
  const b = (await temps(page).boundingBox())!
  expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(59.5)
  for (const [meteo, nom, tombe] of [['pluie', 'Pluie', true], ['neige', 'Neige', true], ['brouillard', 'Brouillard', false], ['vent', 'Vent', true]] as const) {
    // Au clavier : deux appuis voulus passent toujours, quelle que soit la lenteur de la machine.
    await temps(page).press('Enter')
    await expect(temps(page)).toHaveAccessibleName(`Changer le temps (${nom})`)
    await expect(page.getByRole('status').filter({ hasText: new RegExp(`^${nom}$`) })).toBeVisible()
    await expect.poll(async () => (await sonde(page)).meteo).toBe(meteo)
    if (tombe) await expect.poll(async () => (await sonde(page)).averse, lente).toBeGreaterThan(20)
    else expect((await sonde(page)).averse).toBe(0)
  }
  await page.reload()
  await page.getByRole('button', { name: 'En relief' }).click()
  await page.getByRole('group', { name: 'Comparer les deux vues en relief' }).getByRole('button', { name: 'Nouvelle vue' }).click()
  await peinte(page)
  expect((await sonde(page)).meteo).toBe('vent')
  await temps(page).press('Enter')
  await expect.poll(async () => (await sonde(page)).meteo).toBe('beau')
  expect((await sonde(page)).averse).toBe(0)
})

test('la neige blanchit le pays et le brouillard l’estompe', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await ouvrir(page)
  const beau = await teinte(page)
  await temps(page).press('Enter')
  await temps(page).press('Enter')
  await peinte(page)
  const neige = await teinte(page)
  expect(neige.b - beau.b).toBeGreaterThan(25)
  await temps(page).press('Enter')
  await peinte(page)
  expect((await teinte(page)).ecart).toBeLessThan(beau.ecart * 0.85)
})

test('avec « moins d’animations », le temps change mais rien ne tombe ni ne bouge', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await choisir(page, 'neige')
  await ouvrir(page)
  expect(await sonde(page)).toMatchObject({ meteo: 'neige', averse: 0 })
  const avant = await toile(page).screenshot()
  const { images } = await sonde(page)
  await expect.poll(async () => (await sonde(page)).images, lente).toBeGreaterThan(images + 6)
  expect((await toile(page).screenshot()).equals(avant)).toBe(true)
})

test('« Le train tressaute » décoché dans « Au calme » : rien ne tombe non plus', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ meteo: 'pluie', secousses: false })))
  await ouvrir(page)
  expect(await sonde(page)).toMatchObject({ meteo: 'pluie', averse: 0 })
})

for (const meteo of ['beau', 'brouillard']) {
  test(`à 390 × 700, temps « ${meteo} », l’aide au doigt ne couvre pas « En chantier »`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 })
    await choisir(page, meteo)
    await ouvrir(page)
    const chantier = (await page.getByText('En chantier : des boutons manquent.').boundingBox())!
    // Faute de place, l'aide peut se taire ; montrée, elle ne mord pas sur l'avis.
    for (const aide of await page.getByText('Un doigt : tourner').all()) {
      if (!(await aide.isVisible())) continue
      const a = (await aide.boundingBox())!
      const couverts = a.y < chantier.y + chantier.height && chantier.y < a.y + a.height && a.x < chantier.x + chantier.width && chantier.x < a.x + a.width
      expect(couverts, JSON.stringify({ a, chantier })).toBe(false)
    }
  })
}

test('de jour, par beau temps, le bouton du temps ne montre pas un second soleil à côté de « Nuit »', async ({ page }) => {
  await ouvrir(page)
  await expect(temps(page)).toHaveText('🌈')
})

test('à 320 px, les boutons voisins du temps font 60 px eux aussi, sans rien pousser hors de l’image (issue 1069)', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone')
  await page.setViewportSize({ width: 320, height: 640 })
  await ouvrir(page)
  const image = (await page.locator('.scene').boundingBox())!
  for (const nom of ['Son', 'Nuit', /^Changer le temps/, 'Clochettes'] as const) {
    const b = (await page.locator('.reglages-train').getByRole('button', { name: nom, exact: typeof nom === 'string' }).boundingBox())!
    expect(Math.min(b.width, b.height), String(nom)).toBeGreaterThanOrEqual(59.5)
    expect(b.x, String(nom)).toBeGreaterThanOrEqual(image.x)
    expect(b.x + b.width, String(nom)).toBeLessThanOrEqual(image.x + image.width + 0.5)
  }
})

for (const [nomEcran, width, height] of [['412 × 839', 412, 839], ['320 × 640', 320, 640], ['couché, 640 × 360', 640, 360]] as const) {
  test(`${nomEcran} : l’annonce du temps ne couvre ni les compteurs, ni « Gare », ni la mini-carte (issue 1068)`, async ({ page }, info) => {
    test.skip(info.project.name !== 'telephone')
    await page.setViewportSize({ width, height })
    await ouvrir(page)
    await temps(page).press('Enter')
    const annonce = page.getByRole('status').filter({ hasText: /^Pluie$/ })
    await expect(annonce).toBeVisible()
    const a = (await annonce.boundingBox())!
    const image = (await page.locator('.scene').boundingBox())!
    expect(a.y + a.height).toBeLessThanOrEqual(image.y + image.height)
    for (const quoi of ['.reglages-train button', '.voyage', '.va-gare', '.mini-carte', '.commandes button']) {
      for (const element of await page.locator(`.scene ${quoi}`).all()) {
        const b = await element.boundingBox()
        if (!b) continue
        const dessus = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
        const haut = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
        expect(dessus > 1 && haut > 1, `${quoi} sous l’annonce`).toBe(false)
      }
    }
  })
}
