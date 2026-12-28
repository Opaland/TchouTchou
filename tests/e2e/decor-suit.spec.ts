import { expect, test, type Page } from '@playwright/test'

/** Un ovale reçu par lien, le même commencé trois rails plus loin, et un autre circuit. */
const OVALE = '/#circuit=GGGGLLGGGGLL&nom=Ovale'
const TOURNE = '/#circuit=GLLGGGGLLGGG&nom=Tourne'
const fiche = (page: Page) => page.locator('.fiche .tapis').first()
const outil = (page: Page, nom: string) => page.getByRole('group', { name: 'Décors à poser' }).getByRole('button', { name: nom, exact: true })

async function decorer(page: Page) {
  await page.goto(OVALE)
  await page.getByRole('button', { name: 'Décorer' }).click()
  for (const nom of ['Gare', 'Vache', 'Tunnel']) await outil(page, nom).press('Enter')
  await outil(page, 'Fini').click()
}

async function lesVoit(page: Page) {
  for (const genre of ['gare', 'animal']) await expect(fiche(page).locator(`[data-decor="${genre}"]`)).toHaveCount(1)
  await expect(fiche(page).locator('[data-habit="tunnel"]')).toHaveCount(1)
}

test.use({ viewport: { width: 390, height: 844 } })

test('le même circuit, tourné : ses décors sont là', async ({ page }) => {
  await decorer(page)
  await page.goto('about:blank')
  await page.goto(TOURNE)
  await expect(page.getByRole('heading', { level: 1, name: 'Tourne' })).toBeVisible()
  await lesVoit(page)
})

test('un circuit retouché dans l’atelier emporte les décors, et l’ancien garde les siens', async ({ page }) => {
  await decorer(page)
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  // Un rail droit de plus de chaque côté.
  const retirer = page.getByRole('button', { name: 'Retirer la dernière pièce' })
  for (let i = 0; i < 6; i++) await retirer.click()
  for (const cle of ['L', 'G', 'G', 'G', 'G', 'L', 'L', 'L']) {
    await page.getByRole('group', { name: 'Pièces à poser' }).locator('button').nth('LCGDgdMN'.indexOf(cle)).click()
  }
  await page.getByRole('button', { name: 'Garder ce circuit' }).click()
  await expect(page.locator('.chapo')).toContainText('14 rails')
  await lesVoit(page)

  await page.goto('about:blank')
  await page.goto(OVALE)
  await lesVoit(page)
})
