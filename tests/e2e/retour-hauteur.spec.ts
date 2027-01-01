import { expect, test, type Page } from '@playwright/test'
import { passerLePlateau } from './entree'

/** Les 4-6 ans visent large : le lien « Retour » du haut des écrans offre 60 pixels au doigt (issue 451). */
const hauteur = async (page: Page) => (await page.locator('.retour').first().boundingBox())!.height

test('le lien « Retour » fait au moins 60 px de haut : collection, défis, fiche, montage, atelier', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ma collection' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ma collection' })).toBeVisible()
  expect(await hauteur(page)).toBeGreaterThanOrEqual(60)
  await page.getByRole('button', { name: 'Retour', exact: true }).click()

  await page.getByRole('button', { name: 'Des défis' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Les défis' })).toBeVisible()
  expect(await hauteur(page)).toBeGreaterThanOrEqual(60)

  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  expect(await hauteur(page)).toBeGreaterThanOrEqual(60)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  await expect(page.getByRole('button', { name: 'Quitter le montage' })).toBeVisible()
  expect(await hauteur(page)).toBeGreaterThanOrEqual(60)

  await page.goto('/')
  await page.reload()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'L’atelier' })).toBeVisible()
  expect(await hauteur(page)).toBeGreaterThanOrEqual(60)
})
