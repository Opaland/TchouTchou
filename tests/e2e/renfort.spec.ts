import { expect, test, type Page } from '@playwright/test'

/** Le coffret de vingt pièces : huit circuits en tout, vite montrés. */
const COFFRET_20 = { 'courbe-grande': 12, 'droite-longue': 2, rampe: 2, tunnel: 1 }

async function epuiser(page: Page) {
  await page.goto('/')
  await page.evaluate((inventaire) => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire }, version: 0 })), COFFRET_20)
  await page.reload()
  await expect(page.locator('.idee')).toHaveCount(6)
  await expect(page.locator('.renfort')).toHaveCount(0)
  await page.getByRole('button', { name: 'D’autres idées' }).click()
  await expect(page.locator('.idee .marque').first()).toBeVisible()
}

test('quand la caisse a presque tout donné, l’écran dit quelles deux pièces ouvriraient de nouveaux circuits, et en montre un', async ({ page }) => {
  await epuiser(page)
  const renfort = page.locator('.renfort')
  await expect(renfort.getByRole('heading', { name: 'Avec 2 droites longues de plus' })).toBeVisible()
  await expect(renfort).toContainText(/Au moins \d+ circuits nouveaux, dont celui-ci\./)
  // L'exemple s'ouvre comme un autre circuit, et sa fiche dit ce qu'il manque.
  await renfort.getByRole('button', { name: 'Voir ce circuit' }).click()
  const manque = page.locator('.avis.alerte', { hasText: 'Il manque des pièces dans la caisse' })
  await expect(manque).toContainText('2 Droite longue')
})

test('« Je les ai » les met dans la caisse, montre aussitôt des circuits jamais vus, et se rattrape', async ({ page }) => {
  await epuiser(page)
  const longues = () => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.inventaire['droite-longue'])
  await page.locator('.renfort').getByRole('button', { name: 'Je les ai' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Dans la caisse' })).toContainText('2 droites longues de plus')
  expect(await longues()).toBe(4)
  await expect(page.locator('.idee')).toHaveCount(6)
  await expect(page.locator('.chapo')).toContainText('18 rails de votre caisse')
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  expect(await longues()).toBe(2)
  await expect(page.getByRole('button', { name: 'Annuler ce changement' })).toHaveCount(0)
})
