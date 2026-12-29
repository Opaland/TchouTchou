import { expect, test, type Page } from '@playwright/test'

/** De quoi monter « L'étoile aux ponts », à un petit pont à arcs près. */
const PRESQUE = { 'courbe-grande': 16, 'droite-longue': 8, 'droite-courte': 6, 'droite-72': 1, 'grand-pont': 1, 'pont-arcs': 1 }

async function avec(page: Page, inventaire: Record<string, number>) {
  await page.goto('/')
  await page.evaluate((inventaire) => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire }, version: 0 })), inventaire)
  await page.reload()
  await page.getByRole('button', { name: 'Mes rails' }).click()
}

test('depuis « Mes rails », les circuits de rêve disent ce qui manque, le plus proche en tête', async ({ page }) => {
  await avec(page, PRESQUE)
  await page.getByRole('button', { name: 'Circuits de rêve' }).click()
  await expect(page.getByRole('heading', { name: 'Circuits de rêve', level: 1 })).toBeFocused()
  await expect(page.locator('.reve')).toHaveCount(4)
  const premier = page.locator('.reve').first()
  await expect(premier.getByRole('heading', { name: 'L’étoile aux ponts' })).toBeVisible()
  await expect(premier.locator('.manque')).toHaveText(/^Il ne manque que\s: 1\spetit pont à arcs\.$/)
  await expect(page.locator('.reve').filter({ hasText: 'passe-dessous' }).locator('.manque')).toHaveText(/^Il manque\s: .*rampes de pont.*pilier/)
  // La fiche dit la même chose, et on revient aux rêves.
  await premier.getByRole('button', { name: /^Voir ce circuit/ }).click()
  await expect(page.locator('.avis.alerte', { hasText: 'Il manque des pièces dans la caisse' })).toContainText('1 Petit pont à arcs')
  await page.getByRole('button', { name: 'Retour aux rêves' }).click()
  await expect(page.getByRole('heading', { name: 'Circuits de rêve', level: 1 })).toBeVisible()
  // Le bouton « retour » du téléphone referme l'écran.
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Mes rails' })).toBeVisible()
})

test('les circuits de rêve : aucune marque, aucun lien, et rien ne déborde à 320 px en très grand texte', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await avec(page, PRESQUE)
  await page.addStyleTag({ content: 'html { font-size: 32px !important; }' })
  await page.getByRole('button', { name: 'Circuits de rêve' }).click()
  await expect(page.locator('.reve')).toHaveCount(4)
  await expect(page.locator('main')).not.toContainText(/ikea|lillabo|brio/i)
  await expect(page.locator('main a')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})

test('sans caisse, « Mes rails » ne propose pas de rêve : tout manquerait', async ({ page }) => {
  await avec(page, {})
  await expect(page.getByRole('heading', { name: 'Mes rails' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Circuits de rêve' })).toHaveCount(0)
})
