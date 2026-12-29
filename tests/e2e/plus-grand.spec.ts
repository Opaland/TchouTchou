import { expect, test, type Page } from '@playwright/test'
import { CAISSE_500, caisses50 } from '../unit/caisses'

async function ouvrir(page: Page, etat: object) {
  await page.addInitScript((e) => {
    if (sessionStorage.getItem('deja')) return
    sessionStorage.setItem('deja', '1')
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: e, version: 0 }))
  }, etat)
  await page.goto('/')
  await expect(page.locator('.idee').first()).toBeVisible()
}

/** Le nombre de rails annoncé sur la première carte. */
const rails = async (page: Page) => Number(/(\d+)\s+rails\s+sur/.exec(await page.locator('.idee .mesures-idee').first().innerText())![1])

async function demander(page: Page) {
  await page.getByRole('button', { name: 'Je veux…' }).click()
  await page.getByLabel('Le plus grand circuit possible').check()
  await page.getByRole('button', { name: 'Voir les idées' }).click()
  await expect(page.getByText('Je veux le plus grand circuit possible.')).toBeVisible()
  await expect(page.locator('.idee').first()).toBeVisible()
}

for (const [nom, inventaire, voie] of [['200', caisses50(4), 192], ['500', CAISSE_500, 480]] as const) {
  test(`caisse de ${nom} pièces : « le plus grand possible » emploie au moins les trois quarts, se retient et s’enlève`, async ({ page }) => {
    await ouvrir(page, { inventaire })
    const avant = await rails(page)
    await demander(page)
    await expect.poll(() => rails(page)).toBeGreaterThanOrEqual(Math.max(avant, 0.75 * voie))
    // La page ne déborde pas en largeur.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    await page.reload()
    await expect(page.getByText('Je veux le plus grand circuit possible.')).toBeVisible()
    await expect.poll(() => rails(page)).toBeGreaterThanOrEqual(0.75 * voie)
    await page.getByRole('button', { name: 'Tout autoriser' }).click()
    await expect(page.getByText('Je veux le plus grand circuit possible.')).toHaveCount(0)
    await expect(page.locator('.idee').filter({ hasText: 'Le géant' })).toHaveCount(0)
  })
}

test('caisse énorme : le géant n’est pas annoncé comme un échec', async ({ page }) => {
  await ouvrir(page, { inventaire: caisses50(21) })
  await demander(page)
  await expect.poll(() => rails(page)).toBeGreaterThanOrEqual(450)
  await expect(page.getByText('Je n’ai pas trouvé de plus grand circuit')).toHaveCount(0)
})

test('dans une petite pièce, l’écran dit qu’il n’a pas trouvé plus grand', async ({ page }) => {
  await ouvrir(page, { inventaire: CAISSE_500, piece: { largeur: 3500, profondeur: 3500, meubles: [] } })
  await demander(page)
  await expect(page.getByText('Je n’ai pas trouvé de plus grand circuit qui tienne dans cette pièce.')).toBeVisible()
})

test('209 rails : dix rampes et vingt tunnels demandés, le plus grand circuit les a', async ({ page }) => {
  const voulu = {
    rampe: 10, 'pont-arcs': 1, 'grand-pont': 1, tunnel: 20, 'aiguillage-y': 4, 'aiguillage-y-boutons': 4,
    'passage-a-niveau': 1, 'clochette-brio': 1, 'plaque-tournante': 1,
  }
  const inventaire = {
    ...voulu, 'courbe-grande': 64, 'courbe-petite': 20, 'droite-longue': 50, 'droite-courte': 30, pilier: 10, 'aiguillage-gauche': 2,
    'aiguillage-droit': 2, 'droite-240': 5, 'droite-108': 5, 'droite-72': 4, 'droite-54-trous': 2, 'droite-54-tenons': 2,
  }
  await ouvrir(page, { inventaire, voulu, grand: true })
  const premiere = page.locator('.idee').first()
  await expect(premiere.locator('.contient')).toContainText(/10\srampes de pont ✓/)
  await expect(premiere.locator('.contient')).toContainText(/20\stunnels ✓/)
  expect(await rails(page)).toBeGreaterThanOrEqual(0.75 * 209)
})
