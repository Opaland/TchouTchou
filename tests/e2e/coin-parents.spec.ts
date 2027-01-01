import { expect, test, type Page } from '@playwright/test'
import { passerLePlateau } from './entree'

/** Le coin des parents : trois phrases à dire pendant le montage, tirées du circuit (lot 105, issue 57). */

const monter = async (page: Page, code: string) => {
  await page.goto(`/#circuit=${code}&nom=Essai`)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
}
const carte = (page: Page) => page.locator('.parents')
const poser = async (page: Page, n: number) => {
  for (let i = 0; i < n; i++) {
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: 'Pièce posée' }).click()
  }
}

test('la carte est fermée, s’ouvre, et reste ouverte d’une pièce à l’autre', async ({ page }) => {
  await monter(page, 'GGGGLCGGGGLC')
  await expect(carte(page)).toBeVisible()
  await expect(page.locator('.parents-phrases')).toBeHidden()
  const bouton = page.getByRole('button', { name: 'Pièce posée' })
  const avant = (await bouton.boundingBox())!.y + (await page.evaluate(() => scrollY))
  await carte(page).locator('summary').click()
  await expect(page.locator('.parents-phrases li')).toHaveCount(3)
  await expect(page.locator('.parents-phrases')).toContainText('Les 8 courbes')
  await expect(page.locator('.parents-phrases')).toContainText('Laquelle est la plus longue')
  // Ouverte ou fermée, elle ne déplace pas le bouton de l'enfant.
  expect((await bouton.boundingBox())!.y + (await page.evaluate(() => scrollY))).toBeCloseTo(avant, 0)
  await poser(page, 1)
  await expect(page.locator('.rang')).toHaveText('Pièce 2 sur 12')
  await expect(page.locator('.parents-phrases li').first()).toBeVisible()
})

test('un autre circuit donne d’autres phrases ; au bout du guide, la carte s’en va', async ({ page }) => {
  await monter(page, 'GGGGGGGG')
  await carte(page).locator('summary').click()
  await expect(page.locator('.parents-phrases')).toContainText('Il y a 8 rails')
  await expect(page.locator('.parents-phrases')).not.toContainText('longue')
  await poser(page, 8)
  await expect(page.getByRole('heading', { name: /Circuit terminé/ })).toBeVisible()
  await expect(carte(page)).toHaveCount(0)
})

test('au clavier, à 320 px et texte à 200 %, la carte s’ouvre et tient dans la largeur', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await monter(page, 'GGGGLCGGGGLC')
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  const resume = carte(page).locator('summary')
  await resume.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.parents-phrases li').last()).toBeVisible()
  expect((await resume.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  const deborde = await carte(page).evaluate((c) => [c, ...c.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > 320.5).length)
  expect(deborde).toBe(0)
})
