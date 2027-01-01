import { expect, test, type Page } from '@playwright/test'
import { nombreDePages } from './papier'

/** Des gares numérotées sur le plan, un train qui les dessert dans l'ordre, une fiche à imprimer (issue 60). */

const OVALE = '/#circuit=LLGGGGLLGGGG&nom=Ovale'
const entree = (page: Page) => page.getByRole('button', { name: 'Gares et horaire' })
const gares = (page: Page) => page.locator('.horaire [data-gare]')
const lignes = (page: Page) => page.locator('.horaire .horaire-lignes li')
const annonce = (page: Page) => page.locator('.horaire p[role="status"]')

async function ouvrir(page: Page) {
  await page.goto(OVALE)
  await entree(page).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Les gares' })).toBeFocused()
}

for (const [nom, width, height] of [['320', 320, 568], ['couche', 700, 390]] as const) {
  test(`trois gares proposées, le train les dessert dans l’ordre puis recommence (${nom})`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await ouvrir(page)
    await expect(gares(page)).toHaveText(['1', '2', '3'])
    await expect(lignes(page)).toHaveCount(3)
    await page.screenshot({ path: info.outputPath(`horaire-${nom}.png`), fullPage: true })
    for (const [i, gare] of [1, 2, 3, 1].entries()) {
      await page.getByRole('button', { name: i === 0 ? 'Le train part' : 'Gare suivante' }).click()
      await expect(annonce(page)).toContainText(new RegExp(`à la gare ${gare}\\s:`), { timeout: 10000 })
      await expect(lignes(page).nth(gare - 1)).toHaveAttribute('aria-current', 'step')
    }
    const large = () => page.evaluate(() => document.documentElement.scrollWidth)
    expect(await large()).toBeLessThanOrEqual(width)
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    await page.screenshot({ path: info.outputPath(`horaire-${nom}-texte-double.png`), fullPage: true })
    expect(await large()).toBeLessThanOrEqual(width)
    await page.getByRole('button', { name: 'Retour au circuit' }).click()
    await expect(entree(page)).toBeFocused()
  })
}

test('on enlève les gares, on en touche un rail pour en reposer, et elles restent au retour', async ({ page }) => {
  await ouvrir(page)
  const moins = page.getByRole('button', { name: 'Une gare de moins' })
  for (let i = 0; i < 3; i++) await moins.click()
  await expect(gares(page)).toHaveCount(0)
  await expect(page.getByText('Il faut au moins deux gares')).toBeVisible()
  await page.getByRole('button', { name: 'Une gare de plus' }).click()
  await expect(gares(page)).toHaveCount(1)
  // Toucher la gare posée l'enlève, toucher de nouveau le même rail la repose.
  const b = (await gares(page).locator('rect').first().boundingBox())!
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2]
  await page.mouse.click(x, y)
  await expect(gares(page)).toHaveCount(0)
  await page.mouse.click(x, y)
  await expect(gares(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'Une gare de plus' }).click()
  await page.getByRole('button', { name: 'Retour au circuit' }).click()
  await entree(page).click()
  await expect(gares(page)).toHaveText(['1', '2'])
})

test('à l’impression : une seule feuille, le plan et la fiche en images', async ({ page }, info) => {
  await ouvrir(page)
  await page.getByRole('button', { name: 'Une gare de plus' }).click()
  await page.emulateMedia({ media: 'print' })
  await page.setViewportSize({ width: 794, height: 1123 })
  await expect(page.locator('.horaire-feuille [data-gare]')).toHaveText(['1', '2', '3', '4'])
  await expect(page.locator('.horaire-feuille .horaire-lignes li')).toHaveCount(4)
  await expect(page.locator('.horaire-feuille .horaire-train')).toHaveCount(0)
  await expect(page.locator('.horaire h1')).toBeHidden()
  await page.screenshot({ path: info.outputPath('horaire-papier.png'), fullPage: true })
  expect(await nombreDePages(page)).toBe(1)
})
