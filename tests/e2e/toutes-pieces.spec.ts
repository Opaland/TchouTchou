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

const MAISON = { ...PONTS, 'droite-240': 5, 'droite-108': 5, 'droite-72': 2, 'grand-pont': 1, 'aiguillage-y': 2, 'aiguillage-y-boutons': 2, 'plaque-tournante': 1 }

test('les Y et la plaque tournante : dans les idées, sur la fiche et dans le guide', async ({ page }) => {
  await semer(page, { inventaire: MAISON })
  await page.goto('/')
  await expect(page.locator('.idee')).toHaveCount(6)
  await expect(page.locator('.laissees')).toHaveCount(0)
  await expect(page.locator('.idee [data-dessous="plaque"]').first()).toHaveCount(1)
  const avec = page.locator('.idee').filter({ has: page.locator('[data-habit="y-deux"]') }).first()
  await avec.locator('.apercu').click()
  for (const nom of ['Y à un bouton', 'Y à deux boutons']) {
    await expect(page.locator('.compte tbody tr').filter({ hasText: nom }).locator('td')).toHaveText(['2', '1', '1'])
  }
})

test('un seul genre de Y : l’écran dit qu’il lui faut l’autre', async ({ page }) => {
  await semer(page, { inventaire: { ...PONTS, 'aiguillage-y': 2 } })
  await page.goto('/')
  await expect(page.locator('[data-laissee="aiguillage-y"]')).toHaveText('Y à un bouton : il ne referme la boucle qu’avec un Y à deux boutons, et la caisse n’en a pas.')
})
