import { expect, test, type Page } from '@playwright/test'

/** « Idées de circuits » emploie les pièces de la caisse, et dit lesquelles restent (issue 726). */

/** Dépose des données sur l'appareil avant le premier chargement, une seule fois. */
async function semer(page: Page, state: Record<string, unknown>) {
  await page.addInitScript((s) => {
    if (sessionStorage.getItem('deja')) return
    sessionStorage.setItem('deja', '1')
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: s, version: 0 }))
  }, state)
}

const PONTS = { 'droite-longue': 8, 'droite-courte': 8, 'courbe-grande': 20, 'courbe-petite': 10, rampe: 4, pilier: 4, tunnel: 2 }

test('les cartes dessinent et annoncent leur tunnel, et un lot emploie les piliers', async ({ page }) => {
  await semer(page, { inventaire: PONTS })
  await page.goto('/')
  await expect(page.locator('.idee')).toHaveCount(6)
  await expect(page.locator('.idee .mesures-idee').filter({ hasText: /tunnel/ }).first()).toBeVisible()
  await expect(page.locator('.idee .mesures-idee').filter({ hasText: /pilier/ }).first()).toBeVisible()
  const avecTunnel = page.locator('.idee').filter({ has: page.locator('.mesures-idee', { hasText: /tunnel/ }) }).first()
  await expect(avecTunnel.locator('[data-habit="tunnel"], [data-appui="tunnel"]').first()).toHaveCount(1)
  await expect(page.locator('.laissees')).toHaveCount(0)
})

test('des piliers sans rampes : l’écran dit pourquoi ils restent dans la caisse', async ({ page }) => {
  await semer(page, { inventaire: { ...PONTS, rampe: 0 } })
  await page.goto('/')
  await expect(page.locator('[data-laissee="pilier"]')).toHaveText('Pilier de pont : les piliers tiennent un pont, et un pont demande deux rampes.')
})

test('le grand pont et la très grande droite paraissent dans les idées, et la fiche les sort de la caisse', async ({ page }) => {
  await semer(page, { inventaire: { ...PONTS, 'grand-pont': 1, 'droite-240': 3 } })
  await page.goto('/')
  await expect(page.locator('.idee')).toHaveCount(6)
  await expect(page.locator('.laissees')).toHaveCount(0)
  const avec = page.locator('.idee').filter({ has: page.locator('[data-habit="grand-pont"]') }).first()
  await avec.locator('.apercu').click()
  const ligne = page.locator('.compte tbody tr').filter({ hasText: 'Grand pont' }).locator('td')
  await expect(ligne).toHaveText(['1', '1', '0'])
})
