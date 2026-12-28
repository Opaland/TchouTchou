import { expect, test } from '@playwright/test'

/** Au bout du guide, le bravo se voit sans lire : un fond jaune et une locomotive, comme à l'atelier (issue 498). */
test('le cadre « Circuit terminé » a son image et son fond jaune, train en marche compris', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  for (let i = 0; i < 8; i++) {
    await expect(page.locator('.rang')).toHaveText(`Pièce ${i + 1} sur 8`)
    // Le guide ignore un appui trop rapproché du précédent.
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: 'Pièce posée' }).click()
  }
  const cadre = page.locator('.avis.bravo').filter({ hasText: 'Circuit terminé' })
  await expect(cadre).toHaveCSS('background-color', 'rgb(242, 182, 50)')
  const image = cadre.locator('.image-bravo')
  await expect(image).toBeVisible()
  await expect(image).toHaveAttribute('aria-hidden', 'true')
  const boite = (await image.boundingBox())!
  expect(boite.width).toBeGreaterThanOrEqual(48)
  expect(boite.height).toBeGreaterThanOrEqual(40)
})
