import { expect, test, type Page } from '@playwright/test'

async function ouvrir(page: Page, inventaire: Record<string, number>) {
  await page.addInitScript((i) => {
    if (sessionStorage.getItem('deja')) return
    sessionStorage.setItem('deja', '1')
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: i }, version: 0 }))
  }, inventaire)
  await page.goto('/')
  await expect(page.locator('.idee').first()).toBeVisible()
}

test('un circuit écarté quitte les idées, n’y revient pas après rechargement, et se rétablit depuis « Mes circuits »', async ({ page }) => {
  await ouvrir(page, { 'courbe-grande': 12, 'droite-longue': 4, 'droite-courte': 4 })
  const nom = (await page.locator('.idee h2').nth(1).textContent())!
  const combien = await page.locator('.idee').count()
  await page.locator('.idee .apercu').nth(1).click()
  await page.getByRole('button', { name: 'Ne plus le proposer' }).click()
  await expect(page.getByText(/Circuit écarté/)).toBeVisible()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(combien - 1)
  await page.reload()
  await expect(page.locator('.idee')).toHaveCount(combien - 1)
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByText('Circuits écartés (1)').click()
  await page.getByRole('button', { name: `Proposer de nouveau : ${nom}` }).click()
  await expect(page.getByText(/peut de nouveau être proposé/)).toBeVisible()
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.idee')).toHaveCount(combien)
})

test('le seul circuit possible écarté : l’écran dit pourquoi il est vide et mène à la liste', async ({ page }) => {
  await ouvrir(page, { 'courbe-grande': 8 })
  await page.locator('.idee .apercu').first().click()
  await page.getByRole('button', { name: 'Ne plus le proposer' }).click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.getByText(/Tous les circuits possibles sont écartés/)).toBeVisible()
  await page.getByRole('button', { name: 'Voir les circuits écartés' }).click()
  await expect(page.getByText('Circuits écartés (1)')).toBeVisible()
})

test('un circuit gardé ne propose pas de l’écarter', async ({ page }) => {
  await ouvrir(page, { 'courbe-grande': 8 })
  await page.locator('.idee .apercu').first().click()
  await page.getByRole('button', { name: 'Garder ce circuit' }).click()
  await expect(page.getByRole('button', { name: 'Ne plus garder ce circuit' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ne plus le proposer' })).toHaveCount(0)
})
