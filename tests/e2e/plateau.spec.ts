import { expect, test, type Page } from '@playwright/test'
import { nombreDePages } from './papier'

/** « Prépare ton plateau » avant la première pièce, « il te reste une pièce ? » à la fin, la silhouette à taille réelle (issue 63). */

const ROND = '/#circuit=GGGGGGGG&nom=Rond'
const pret = (page: Page) => page.getByRole('button', { name: 'Mon plateau est prêt' })

async function visible(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
  await expect(page.getByRole('heading', { name: 'Prépare ton plateau' })).toBeInViewport({ ratio: 1 })
  // La première pièce se voit en entier, au-dessus du bouton collé en bas.
  const carte = (await page.getByRole('list', { name: 'Les pièces du plateau' }).getByRole('listitem').first().boundingBox())!
  const bouton = (await pret(page).boundingBox())!
  expect(carte.y + carte.height <= bouton.y + 1 || bouton.x + bouton.width <= carte.x + 1).toBe(true)
  expect(carte.y + carte.height).toBeLessThanOrEqual(page.viewportSize()!.height)
  await expect(pret(page)).toBeInViewport({ ratio: 1 })
  expect((await pret(page).boundingBox())!.height).toBeGreaterThanOrEqual(60)
}

for (const [nom, width, height] of [['320', 320, 568], ['couche', 568, 320]] as const) {
  test(`avant la première pièce, le plateau : les pièces du circuit et un gros bouton (${nom})`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await page.goto(ROND)
    await page.getByRole('button', { name: 'Monter ce circuit' }).click()
    await expect(page.getByRole('heading', { name: 'Prépare ton plateau' })).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: 'Grande courbe' })).toContainText('8')
    await expect(page.getByRole('button', { name: 'Pièce posée' })).toHaveCount(0)
    await visible(page)
    await page.screenshot({ path: info.outputPath(`plateau-${nom}.png`) })
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    await page.screenshot({ path: info.outputPath(`plateau-${nom}-texte-double.png`) })
    await visible(page)
    await pret(page).click()
    await expect(page.locator('.rang')).toHaveText('Pièce 1 sur 8')
  })
}

test('à la fin : « Il te reste une pièce ? » ; un guide repris ne redemande pas le plateau', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(ROND)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await pret(page).click()
  await page.getByRole('button', { name: 'Pièce posée' }).click()
  await expect(page.locator('.rang')).toHaveText('Pièce 2 sur 8')
  await page.getByRole('button', { name: 'Quitter le montage' }).click()
  await page.getByRole('button', { name: /Reprendre le montage/ }).click()
  await expect(page.locator('.rang')).toHaveText('Pièce 2 sur 8')
  for (let i = 2; i <= 8; i++) {
    await expect(page.locator('.rang')).toHaveText(`Pièce ${i} sur 8`)
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: 'Pièce posée' }).click()
  }
  await expect(page.locator('.montage .tapis').getByText('Il te reste une pièce ?')).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: info.outputPath('fin-320.png') })
})

test('la silhouette : le contour seul, à taille réelle, sur plusieurs feuilles', async ({ page, browserName }, info) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(ROND)
  await page.getByRole('button', { name: 'Image et coloriage' }).click()
  await page.getByRole('button', { name: 'Silhouette' }).click()
  await expect(page.locator('.image-feuille svg[data-silhouette]')).toBeVisible()
  const imprimer = page.getByRole('button', { name: 'Imprimer la silhouette' })
  await expect(imprimer).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.screenshot({ path: info.outputPath('silhouette-320.png'), fullPage: true })
  const n = Number(/(\d+) feuilles/.exec(await page.locator('.silhouette-dit').innerText())?.[1])
  expect(n).toBeGreaterThan(1)
  await expect(page.locator('.feuille-silhouette')).toHaveCount(n)
  await page.evaluate(() => {
    window.print = () => {}
  })
  await imprimer.click()
  await page.emulateMedia({ media: 'print' })
  // À l'échelle 1 : 180 mm de dessin font 180 mm de papier.
  const large = await page.locator('.feuille-silhouette svg').first().evaluate((s) => s.getBoundingClientRect().width)
  expect(Math.abs(large - (180 * 96) / 25.4)).toBeLessThan(2)
  if (browserName === 'chromium') expect(await nombreDePages(page)).toBe(n)
  await page.locator('.feuille-silhouette').first().screenshot({ path: info.outputPath('silhouette-feuille.png') })
})
