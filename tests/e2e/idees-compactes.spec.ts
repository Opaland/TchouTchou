import { expect, test, type Page } from '@playwright/test'
import { arriver } from './entree'

async function idees(page: Page) {
  await arriver(page)
  await page.getByRole('button', { name: /Ajouter Lillabo 45/ }).click()
  await page.getByRole('button', { name: /Ajouter Lillabo 50/ }).click()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
}

const deborde = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

test.describe('téléphone (390 × 844)', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('après le premier circuit, en grand, les idées vont par deux : six circuits en moins de trois écrans', async ({ page }) => {
    await idees(page)
    const cadres = await page.locator('.idee').evaluateAll((cs) => cs.map((c) => c.getBoundingClientRect()).map((r) => ({ x: Math.round(r.left), y: Math.round(r.top) })))
    expect(cadres[1]!.y).toBeGreaterThan(cadres[0]!.y)
    expect(cadres[1]!.y).toBe(cadres[2]!.y)
    expect(cadres[2]!.x).toBeGreaterThan(cadres[1]!.x)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(844 * 3)
    expect(await deborde(page)).toBeLessThanOrEqual(0)
    // Serrées, les cartes gardent des cibles de doigt et des noms entiers.
    for (const b of await page.locator('.idee .coeur').all()) {
      const c = (await b.boundingBox())!
      expect(c.height).toBeGreaterThanOrEqual(44)
      expect(c.width).toBeGreaterThanOrEqual(44)
    }
    for (const t of await page.locator('.idee h2').all()) expect(await t.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true)
    // Gardé, le bouton (plus long) tient toujours dans sa carte.
    await page.locator('.idee .coeur').nth(1).click()
    const carte = (await page.locator('.idee').nth(1).boundingBox())!
    const bouton = (await page.locator('.idee .coeur').nth(1).boundingBox())!
    expect(bouton.x + bouton.width).toBeLessThanOrEqual(carte.x + carte.width)
    expect(await deborde(page)).toBeLessThanOrEqual(0)
  })
})

test.describe('petit téléphone (320 × 568)', () => {
  test.use({ viewport: { width: 320, height: 568 } })

  test('rien ne dépasse en largeur, ni dans les idées ni dans la fiche', async ({ page }) => {
    await idees(page)
    expect(await deborde(page)).toBeLessThanOrEqual(0)
    await page.locator('.idee .apercu').first().click()
    await expect(page.getByRole('heading', { name: 'Les pièces à sortir' })).toBeVisible()
    expect(await deborde(page)).toBeLessThanOrEqual(0)
  })
})
