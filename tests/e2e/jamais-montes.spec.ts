import { expect, test, type Page } from '@playwright/test'

const ROND = { id: 'rond', nom: 'Notre rond', elements: Array.from({ length: 8 }, () => ({ piece: 'courbe-grande', sens: 1 })) }

async function ouvrir(page: Page, etat: object) {
  await page.addInitScript((e) => {
    if (sessionStorage.getItem('deja')) return
    sessionStorage.setItem('deja', '1')
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: e, version: 0 }))
  }, etat)
  await page.goto('/')
  await expect(page.locator('.idee').first()).toBeVisible()
}
const monte = (fois: number) => [{ circuit: ROND, ajoute: 1, monte: { dernier: 1000, fois } }]

test('« jamais montés » retire des idées le circuit déjà monté, se retient, et s’enlève', async ({ page }) => {
  await ouvrir(page, { inventaire: { 'courbe-grande': 8, 'droite-longue': 2 }, favoris: monte(1) })
  await expect(page.getByText('Déjà monté')).toHaveCount(1)
  await page.getByRole('button', { name: 'Je veux…' }).click()
  await page.getByLabel('Seulement des circuits jamais montés').check()
  await expect(page.getByText('Je veux un circuit jamais monté.')).toBeVisible()
  await expect(page.locator('.idee').first()).toBeVisible()
  await expect(page.getByText('Déjà monté')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.idee').first()).toBeVisible()
  await expect(page.getByText('Déjà monté')).toHaveCount(0)
  await page.getByRole('button', { name: 'Tout autoriser' }).click()
  await expect(page.getByText('Déjà monté')).toHaveCount(1)
})

test('tout est déjà monté : l’écran le dit, et rend les circuits d’un appui', async ({ page }) => {
  await ouvrir(page, { inventaire: { 'courbe-grande': 8 }, favoris: monte(1) })
  await page.getByRole('button', { name: 'Je veux…' }).click()
  await page.getByLabel('Seulement des circuits jamais montés').check()
  await expect(page.getByText(/Vous avez déjà monté tous les circuits/)).toBeVisible()
  await page.getByRole('button', { name: 'Revoir les circuits déjà montés' }).press('Enter')
  // Le bouton s'en va : au clavier, on reste sur « Je veux… ».
  await expect(page.locator('#bouton-je-veux')).toBeFocused()
  await expect(page.locator('.idee')).toHaveCount(1)
})

test('rien de monté : la case n’est pas là', async ({ page }) => {
  await ouvrir(page, { inventaire: { 'courbe-grande': 8 } })
  await page.getByRole('button', { name: 'Je veux…' }).click()
  await expect(page.getByText(/Chaque idée contiendra/)).toBeVisible()
  await expect(page.getByLabel('Seulement des circuits jamais montés')).toHaveCount(0)
})

test('un circuit refait passe en tête de « Mes circuits », parmi les préférés', async ({ page }) => {
  await ouvrir(page, { inventaire: { 'courbe-grande': 8 }, favoris: monte(3) })
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(page.locator('h2').first()).toHaveText('Tes préférés (1)')
  await expect(page.getByRole('list', { name: 'Tes préférés (1)' }).locator('.idee')).toHaveCount(1)
})

test('un circuit qu’on vient de monter quitte les idées « jamais montées »', async ({ page }) => {
  await ouvrir(page, { inventaire: { 'courbe-grande': 8, 'droite-longue': 4 }, favoris: monte(1), neufs: true })
  const combien = await page.locator('.idee').count()
  expect(combien).toBeGreaterThan(1)
  await page.locator('.idee .apercu').nth(1).click()
  await page.getByRole('button', { name: 'On l’a monté !' }).click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(combien - 1)
  await expect(page.getByText('Déjà monté')).toHaveCount(0)
})

test('un circuit écarté vide l’écran : la case « jamais montés » n’est pas accusée', async ({ page }) => {
  await page.addInitScript((e) => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: e, version: 0 })), {
    inventaire: { 'courbe-grande': 8 },
    ecartes: [ROND],
    neufs: true,
    favoris: [{ circuit: { id: 'x', nom: 'Seize', elements: Array.from({ length: 16 }, () => ({ piece: 'courbe-petite', sens: 1 })) }, ajoute: 1, monte: { dernier: 1000, fois: 1 } }],
  })
  await page.goto('/')
  await expect(page.getByText(/Tous les circuits possibles sont écartés/)).toBeVisible()
})

test('caisse vide : la case « jamais montés » n’agit pas en cachette sur le coffret d’essai', async ({ page }) => {
  await ouvrir(page, { inventaire: {}, favoris: monte(1), neufs: true })
  await expect(page.getByText('Déjà monté')).toHaveCount(1)
})
