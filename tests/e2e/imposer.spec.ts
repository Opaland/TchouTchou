import { expect, test, type Page } from '@playwright/test'

/** Lot 188 : « Je veux… », au moins tant de pièces de chaque sorte dans chaque idée. */

const CAISSE = { 'courbe-grande': 12, 'courbe-petite': 4, 'droite-longue': 6, 'droite-courte': 4, rampe: 2, pilier: 2, tunnel: 5 }
const COFFRET_20 = { 'courbe-grande': 8, 'droite-longue': 2, 'droite-courte': 2, rampe: 2, pilier: 2, tunnel: 6 }

async function idees(page: Page, inventaire: Record<string, number>) {
  await page.goto('/')
  await page.evaluate((s) => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: s, version: 0 })), { inventaire })
  await page.reload()
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.idee').first()).toBeVisible()
}

const cartes = (page: Page) => page.locator('.idee')
const signatures = (page: Page) => cartes(page).evaluateAll((c) => c.map((x) => x.getAttribute('data-signature')))
const plus = (page: Page, nom: string) => page.getByRole('button', { name: `En vouloir une de plus : ${nom}` })
const toutes = (page: Page, nom: string) => page.getByRole('button', { name: `Utiliser toutes mes pièces de cette sorte : ${nom}` })

/** Chaque carte annonce la demande, et il n'y en a pas une sans. */
async function toutesAnnoncent(page: Page, texte: RegExp) {
  await expect(async () => {
    const n = await cartes(page).count()
    expect(n).toBeGreaterThan(0)
    await expect(page.locator('.idee .contient').filter({ hasText: texte })).toHaveCount(n, { timeout: 500 })
  }).toPass()
}

test('cinq tunnels : chaque idée les porte, « D’autres idées » aussi, et la fiche les montre', async ({ page }) => {
  await idees(page, CAISSE)
  await page.getByRole('button', { name: 'Je veux…' }).click()
  await toutes(page, 'Tunnel').click()
  await expect(page.getByLabel('Nombre voulu : Tunnel')).toHaveText('5')
  // Jamais plus que la caisse.
  await expect(plus(page, 'Tunnel')).toBeDisabled()
  await toutesAnnoncent(page, /5.tunnels ✓/)
  await expect(cartes(page).first().locator('[data-habit="tunnel"]')).toHaveCount(5)
  await page.getByRole('button', { name: 'D’autres idées' }).click()
  await toutesAnnoncent(page, /5.tunnels ✓/)
  await cartes(page).first().getByRole('button', { name: /^Ouvrir le circuit/ }).click()
  await expect(page.locator('.fiche .plan [data-habit="tunnel"]')).toHaveCount(5)
  await expect(page.locator('.liste-pieces li').filter({ hasText: 'Tunnel' }).first()).toContainText('5')
  await expect(page.getByText('Les toits violets, sur le plan')).toBeVisible()
})

test('la demande reste après un rechargement, et se retire d’un geste', async ({ page }) => {
  await idees(page, CAISSE)
  const avant = await signatures(page)
  await page.getByRole('button', { name: 'Je veux…' }).click()
  await plus(page, 'Droite longue').click()
  await plus(page, 'Droite longue').click()
  await toutesAnnoncent(page, /droites longues ✓/)
  await page.reload()
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.demande-posee')).toContainText(/Je veux au moins.: 2.droites longues/)
  await toutesAnnoncent(page, /droites longues ✓/)
  await page.getByRole('button', { name: 'Tout autoriser' }).click()
  await expect(page.locator('.demande-posee')).toHaveCount(0)
  await expect(cartes(page).first()).toBeVisible()
  await expect(page.locator('.idee .contient')).toHaveCount(0)
  expect(avant.length).toBe(6)
})

test('rien ne convient : l’écran dit pourquoi et propose le plus proche', async ({ page }) => {
  await idees(page, COFFRET_20)
  await page.getByRole('button', { name: 'Je veux…' }).click()
  await toutes(page, 'Tunnel').click()
  const avis = page.locator('.rien .avis')
  await expect(avis).toContainText(/je n’ai pas trouvé de circuit avec au moins 6.tunnels/i)
  await expect(avis).toContainText(/Le plus proche que j’arrive à faire.: \d.tunnels/)
  await expect(page.getByRole('button', { name: /D’autres idées|Revoir les idées/ })).toHaveCount(0)
  await page.getByRole('button', { name: /^Chercher avec \d.tunnels/ }).click()
  await toutesAnnoncent(page, /tunnels ✓/)
})

for (const largeur of [320, 390, 1280]) {
  test(`à ${largeur} de large : des boutons d’au moins 44 px, rien ne déborde`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 800 })
    await idees(page, CAISSE)
    await page.getByRole('button', { name: 'Je veux…' }).click()
    await plus(page, 'Tunnel').click()
    const boutons = page.locator('.je-veux button')
    for (const boite of await boutons.evaluateAll((b) => b.map((x) => x.getBoundingClientRect().toJSON() as DOMRect))) {
      expect(boite.height).toBeGreaterThanOrEqual(44)
      expect(boite.width).toBeGreaterThanOrEqual(44)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  })
}
