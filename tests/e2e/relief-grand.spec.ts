import { expect, test, type Page } from '@playwright/test'
import { CAISSE_500, caisses50 } from '../unit/caisses'
import type { Inventaire } from '../../src/domaine/pieces'

// La 3D est calculée sans carte graphique dans le navigateur de test : ces parcours sont lents.
test.describe.configure({ timeout: 150_000 })

interface Regard {
  reperes: [string, number, number][]
  oeil: { recul: number; largeur: number; hauteur: number }
  distance: number
}
const sonde = (page: Page) => page.locator('canvas').evaluate((c) => (c as unknown as { sonde: () => Regard }).sonde())

async function ouvrir(page: Page, inventaire: Inventaire) {
  await page.addInitScript((e) => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: e, version: 0 })), { inventaire, grand: true })
  await page.goto('/')
  await page.getByRole('button', { name: /^Ouvrir le circuit / }).first().click()
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', /\d+/, { timeout: 60_000 })
  await page.locator('.scene').scrollIntoViewIfNeeded()
}

test('un long circuit se regarde par le côté sur un téléphone debout : il remplit la hauteur', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone')
  // Le premier géant de 200 pièces fait 5,7 m sur 2,7 m : de face, il n'occupait qu'un quart de la hauteur.
  await ouvrir(page, caisses50(4))
  const hauteur = (await page.locator('canvas').boundingBox())!.height
  await expect.poll(async () => (await sonde(page)).oeil.hauteur).toBeGreaterThan(0.5 * hauteur)
})

test('un géant de 500 pièces : « De près » suit le train, puis rend la vue d’ensemble', async ({ page }) => {
  await ouvrir(page, CAISSE_500)
  const bouton = page.getByRole('button', { name: 'Voir le train de près' })
  const large = (await sonde(page)).oeil.recul
  expect(large).toBeGreaterThan(3000)
  await bouton.click()
  await expect(bouton).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => (await sonde(page)).oeil.recul).toBeLessThan(1300)
  // Le train roule, l'œil le suit : la locomotive reste au milieu de l'image.
  const depart = (await sonde(page)).distance
  await expect.poll(async () => (await sonde(page)).distance - depart, { timeout: 60_000 }).toBeGreaterThan(600)
  const cadre = (await page.locator('canvas').boundingBox())!
  const [, x, y] = (await sonde(page)).reperes.find((r) => r[0] === 'locomotive')!
  expect(Math.abs(x - cadre.width / 2)).toBeLessThan(cadre.width / 4)
  expect(Math.abs(y - cadre.height / 2)).toBeLessThan(cadre.height / 4)
  // La locomotive et retour : toujours de près.
  await page.getByRole('button', { name: 'Dans la locomotive' }).or(page.getByRole('button', { name: 'Locomotive', exact: true })).first().click()
  await expect(bouton).toHaveCount(0)
  await page.getByRole('button', { name: 'En relief' }).or(page.getByRole('button', { name: 'Relief', exact: true })).first().click()
  await expect.poll(async () => (await sonde(page)).oeil.recul).toBeLessThan(1300)
  await bouton.click()
  await expect.poll(async () => (await sonde(page)).oeil.recul).toBeCloseTo(large, -2)
})

test('un petit circuit n’a pas de bouton « De près »', async ({ page }) => {
  await page.goto('/#circuit=MLNDDCDDCDDCCCLGGCGGCGG&nom=Le%20huit')
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', /\d+/, { timeout: 60_000 })
  await expect(page.getByRole('button', { name: 'Voir le train de près' })).toHaveCount(0)
})

test('sur un tout petit téléphone, « De près » ne pousse pas le compteur hors de l’image', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone')
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrir(page, CAISSE_500)
  const scene = (await page.locator('.scene').boundingBox())!
  for (const sel of ['.scene .voyage', '.scene .va-gare >> nth=0', '.scene .de-pres']) {
    const b = (await page.locator(sel).boundingBox())!
    expect(b.x, sel).toBeGreaterThanOrEqual(scene.x)
    expect(b.x + b.width, sel).toBeLessThanOrEqual(scene.x + scene.width)
  }
})

for (const largeur of [320, 390]) {
  test(`texte très grand à ${largeur} px : le compteur, « Gare » et « De près » restent dans l’image`, async ({ page }, info) => {
    test.skip(info.project.name !== 'telephone')
    await page.setViewportSize({ width: largeur, height: 844 })
    await ouvrir(page, CAISSE_500)
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    for (const sel of ['.scene .voyage', '.scene .va-gare >> nth=0', '.scene .de-pres']) {
      await expect
        .poll(async () => {
          const scene = (await page.locator('.scene').boundingBox())!
          const b = (await page.locator(sel).boundingBox())!
          return Math.min(b.x - scene.x, scene.x + scene.width - (b.x + b.width))
        }, { message: sel })
        .toBeGreaterThanOrEqual(0)
    }
  })
}

test('téléphone couché à 200 % : « De près » ne fait pas descendre « Gare » sous les vitesses ni le klaxon', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone')
  await page.setViewportSize({ width: 667, height: 375 })
  await ouvrir(page, CAISSE_500)
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  await expect
    .poll(() =>
      page.locator('.scene').evaluate((scene) => {
        const boites = (s: string) => [...scene.querySelectorAll(s)].map((e) => e.getBoundingClientRect())
        const dessous = boites('.levier, .avertisseur')
        return boites('.va-gare').filter((g) => dessous.some((b) => b.bottom > g.top + 1 && b.top < g.bottom - 1 && b.right > g.left + 1 && b.left < g.right - 1)).length
      }),
    )
    .toBe(0)
})

test('au texte ordinaire, sur un téléphone debout, « De près » garde son mot', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone')
  await page.setViewportSize({ width: 390, height: 664 })
  await ouvrir(page, CAISSE_500)
  await expect(page.locator('.scene .de-pres span')).toHaveCSS('position', 'static')
})
