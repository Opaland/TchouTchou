import { expect, test } from '@playwright/test'
import { passerLePlateau } from './entree'

/** Au bout du guide, le bravo se voit sans lire : un fond jaune et une locomotive, comme à l'atelier (issue 498). */
test('le cadre « Circuit terminé » a son image et son fond jaune, train en marche compris', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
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

test('au bout du guide, le train du plan roulant : le drapeau de la fête est au milieu, sans vide à sa droite', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  for (let i = 0; i < 8; i++) {
    await expect(page.locator('.rang')).toHaveText(`Pièce ${i + 1} sur 8`)
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: 'Pièce posée' }).click()
  }
  // Le second appui d'un doigt qui tape deux fois ne doit pas marquer le circuit : on attend.
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: 'On l’a monté !' }).click()
  await expect(page.locator('.fete')).toContainText('Bravo')
  await expect(page.locator('.fete .convoi .icone')).toHaveCount(0)
  // La place dans la mise en page : le drapeau tombe et flotte, sa boîte à l'écran bouge encore.
  const ecart = await page.locator('.fete .fanion').evaluate((f: HTMLElement) => f.offsetLeft + f.offsetWidth / 2 - f.parentElement!.clientWidth / 2)
  expect(Math.abs(ecart)).toBeLessThan(2)
})

test('après « On l’a monté ! », le cadre de la fête reste jaune (issue 686)', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  for (let i = 0; i < 8; i++) {
    await expect(page.locator('.rang')).toHaveText(`Pièce ${i + 1} sur 8`)
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: 'Pièce posée' }).click()
  }
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: 'On l’a monté !' }).click()
  await expect(page.locator('.fete')).toHaveCSS('background-color', 'rgb(242, 182, 50)')
  // Le wagon jaune du convoi ne se fond pas dans le cadre : ici le train roule, les confettis le disent.
  await expect(page.locator('.fete .confetti.jaune').first()).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await page.locator('.fete').getByRole('button', { name: 'Annuler' }).click()
  await expect(page.locator('.fete')).toHaveCSS('background-color', 'rgb(220, 235, 226)')
})

test('pièces manquantes : le cadre a aussi son image (issue 686)', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  for (let i = 0; i < 8; i++) {
    await expect(page.locator('.rang')).toHaveText(`Pièce ${i + 1} sur 8`)
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: i === 0 ? 'Je ne la trouve pas' : 'Pièce posée' }).click()
  }
  const image = page.locator('.avis.alerte').filter({ hasText: 'il manque' }).locator('.image-bravo')
  await expect(image).toBeVisible()
  await expect(image).toHaveAttribute('aria-hidden', 'true')
})
