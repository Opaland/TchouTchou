import { expect, test, type Page } from '@playwright/test'
import { nombreDePages } from './papier'

/** Les cartes d'action à imprimer et à poser le long des rails (issue 75). */

const OVALE = '/#circuit=GGGGLGGGGL&nom=Ovale'
const NOMS = ['Arrêt', 'Sifflet', 'Demi-tour', 'Doucement', 'Attends 3']
const entree = (page: Page) => page.getByRole('button', { name: 'Cartes d’action à imprimer' })

for (const [nom, width, height] of [['320', 320, 568], ['couche', 700, 390]] as const) {
  test(`depuis la fiche, les cinq cartes, leur geste et la question au départ (${nom})`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await page.goto(OVALE)
    expect((await entree(page).boundingBox())!.height).toBeGreaterThanOrEqual(60)
    await entree(page).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Les cartes d’action' })).toBeFocused()
    const liste = page.locator('.cartes-gestes')
    await expect(liste.getByRole('img')).toHaveCount(5)
    for (const mot of NOMS) await expect(liste.getByRole('img', { name: mot, exact: true })).toBeVisible()
    await expect(page.locator('.cartes .chapo')).toContainText('Où le train va-t-il s’arrêter')
    const imprimer = page.getByRole('button', { name: 'Imprimer les cartes' })
    expect((await imprimer.boundingBox())!.height).toBeGreaterThanOrEqual(60)
    const large = () => page.evaluate(() => document.documentElement.scrollWidth)
    expect(await large()).toBeLessThanOrEqual(width)
    await page.screenshot({ path: info.outputPath(`cartes-${nom}.png`), fullPage: true })
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    await page.screenshot({ path: info.outputPath(`cartes-${nom}-texte-double.png`), fullPage: true })
    expect(await large()).toBeLessThanOrEqual(width)
    await page.getByRole('button', { name: 'Retour au circuit' }).click()
    await expect(entree(page)).toBeFocused()
  })
}

test('à l’impression : une seule feuille, deux cartes de chaque, à leur vraie taille', async ({ page }, info) => {
  await page.goto(OVALE)
  await entree(page).click()
  await page.emulateMedia({ media: 'print' })
  const cartes = page.locator('.cartes-feuille [data-carte]')
  await expect(cartes).toHaveCount(10)
  for (const carte of await cartes.all()) {
    const b = (await carte.boundingBox())!
    expect(b.width).toBeCloseTo((48 * 96) / 25.4, -1)
    expect(b.height).toBeCloseTo((48 * 96) / 25.4, -1)
  }
  await expect(page.getByRole('heading', { level: 1 })).toBeHidden()
  await page.setViewportSize({ width: 794, height: 1123 })
  await page.screenshot({ path: info.outputPath('cartes-papier.png'), fullPage: true })
  expect(await nombreDePages(page, { preferCSSPageSize: true })).toBe(1)
  expect(await nombreDePages(page, { format: 'Letter' })).toBe(1)
})

test('même un circuit trop petit pour les portiques propose les cartes', async ({ page }) => {
  await page.goto('/#circuit=GG&nom=Bout')
  await expect(entree(page)).toBeVisible()
})
