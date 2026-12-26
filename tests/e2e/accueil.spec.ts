import { expect, test, type Locator, type Page } from '@playwright/test'

const LILLABO_45 = { 'courbe-grande': 12, 'courbe-petite': 4, 'droite-longue': 6, 'droite-courte': 4, rampe: 2, pilier: 2, tunnel: 1, gare: 1, arbre: 4 }

/** Dépose des données sur l'appareil avant le premier chargement, une seule fois. */
async function semer(page: Page, state: Record<string, unknown>) {
  await page.addInitScript((s) => {
    if (sessionStorage.getItem('deja')) return
    sessionStorage.setItem('deja', '1')
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: s, version: 0 }))
  }, state)
}

/** Où est la locomotive du plan : la copie affichée, sous les ponts ou par-dessus. */
const locomotive = (dans: Locator) => dans.locator('.train-plan [data-voiture="locomotive"]:not([style*="none"])')
const position = (dans: Locator) => locomotive(dans).getAttribute('transform')
const memoire = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.dejaVus as string[]).length)

async function immobile(dans: Locator) {
  const avant = await position(dans)
  await dans.page().waitForTimeout(400)
  expect(await position(dans)).toBe(avant)
}

async function roule(dans: Locator) {
  const avant = await position(dans)
  await expect.poll(() => position(dans)).not.toBe(avant)
}

test('à la première visite, on arrive devant des circuits et un train qui roule, pas devant un formulaire', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
  await expect(page.locator('.idee')).toHaveCount(6)
  // La caisse est vide : on dit pour quel coffret ces circuits sont faits, et où dire ce qu'on a vraiment.
  await expect(page.locator('.chapo')).toContainText('Votre caisse est encore vide')
  await expect(page.locator('.chapo')).toContainText('coffret Lillabo 45 pièces')
  await expect(page.getByRole('button', { name: 'Remplir ma caisse' })).toBeVisible()
  // Le premier circuit est en vedette : un petit train y roule, et un bouton mène droit au relief.
  const vedette = page.locator('.idee').first()
  await expect(vedette).toHaveClass(/vedette/)
  await expect(page.locator('.idee.vedette')).toHaveCount(1)
  await expect(locomotive(vedette)).toHaveCount(1)
  await roule(vedette)
  // Sans défiler : le plan entier et le bouton sont sous les yeux, au-dessus du menu.
  const voir = vedette.getByRole('button', { name: /^Voir le train rouler/ })
  const bouton = (await voir.boundingBox())!
  const menu = (await page.locator('nav.train').boundingBox())!
  expect(bouton.y).toBeGreaterThan(0)
  expect(bouton.y + bouton.height).toBeLessThanOrEqual(menu.y)
  await voir.click()
  // La fiche s'ouvre en relief, train compris, sans passer par le plan.
  await expect(page.getByRole('button', { name: 'En relief' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.scene canvas')).toBeVisible()
  // Une fiche ouverte par sa carte s'ouvre toujours sur le plan.
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.locator('.idee').nth(1).locator('.apercu').click()
  await expect(page.getByRole('button', { name: 'Plan', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('le petit train du plan s’arrête et repart avec son bouton', async ({ page }) => {
  await page.goto('/')
  const vedette = page.locator('.idee').first()
  await roule(vedette)
  await vedette.getByRole('button', { name: 'Arrêter le petit train' }).click()
  await immobile(vedette)
  // Arrêter le train n'ouvre pas le circuit : on est toujours sur les idées.
  await expect(page.locator('.idee')).toHaveCount(6)
  await vedette.getByRole('button', { name: 'Faire rouler le petit train' }).click()
  await roule(vedette)
  // Sur la fiche aussi, le plan a son train et son bouton.
  await vedette.locator('.apercu').click()
  const tapis = page.locator('.fiche .tapis').first()
  await roule(tapis)
  await tapis.getByRole('button', { name: 'Arrêter le petit train' }).click()
  await immobile(tapis)
})

test('si l’appareil demande moins d’animations, le train attend qu’on le lance', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const vedette = page.locator('.idee').first()
  await expect(locomotive(vedette)).toHaveCount(1)
  await expect(vedette.getByRole('button', { name: 'Faire rouler le petit train' })).toBeVisible()
  await immobile(vedette)
  await vedette.getByRole('button', { name: 'Faire rouler le petit train' }).click()
  await roule(vedette)
})

test('les idées du coffret d’essai ne passent pas pour « déjà vues » quand la vraie caisse arrive', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.idee')).toHaveCount(6)
  expect(await memoire(page)).toBe(0)
  await page.getByRole('button', { name: 'D’autres idées' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  expect(await memoire(page)).toBe(0)
  await page.getByRole('button', { name: 'Remplir ma caisse' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
  await page.getByRole('button', { name: /Ajouter Lillabo 45/ }).click()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  // La vraie caisse : on ne parle plus de coffret d'essai, rien n'est marqué « Déjà vu », et ce lot-ci est retenu.
  await expect(page.locator('.chapo')).toContainText('28 rails de votre caisse')
  await expect(page.getByRole('button', { name: 'Remplir ma caisse' })).toHaveCount(0)
  await expect(page.locator('.idee .marque')).toHaveCount(0)
  expect(await memoire(page)).toBe(6)
})

test('une famille qui revient retrouve ses idées, faites avec sa caisse', async ({ page }) => {
  await semer(page, { inventaire: LILLABO_45 })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
  await expect(page.locator('.chapo')).toContainText('28 rails de votre caisse')
  await expect(page.locator('.idee')).toHaveCount(6)
  await expect(page.getByRole('button', { name: 'Idées', exact: true })).toHaveAttribute('aria-current', 'page')
})

test('une caisse qui n’a que des arbres : on le dit, et les circuits d’essai sont là', async ({ page }) => {
  await semer(page, { inventaire: { arbre: 3 } })
  await page.goto('/')
  await expect(page.locator('.chapo')).toContainText('Il n’y a pas encore de rails dans votre caisse')
  await expect(page.locator('.idee')).toHaveCount(6)
  // La fiche d'un circuit d'essai n'accuse pas la caisse : « il manque des pièces » ne se dit que pour une caisse avec des rails.
  await page.locator('.idee').first().locator('.apercu').click()
  await expect(page.getByRole('heading', { name: 'Les pièces à sortir' })).toBeVisible()
  await expect(page.getByText('Il manque des pièces dans la caisse')).toHaveCount(0)
})

test('sur un circuit à pont, chaque véhicule est dessiné une seule fois, et le train au sol passe sous le pont', async ({ page }) => {
  await page.goto('/#circuit=MLNDDCDDCDDLLLGGCGGCGG&nom=Le%20huit%20de%20Tom')
  const tapis = page.locator('.fiche .tapis').first()
  await expect(tapis.locator('.train-plan')).toHaveCount(2)
  await expect(tapis.locator('.train-plan [data-voiture]:not([style*="none"])')).toHaveCount(3)
  // Dans le dessin, la couche basse du train vient après toutes les pièces au sol et avant la première rampe.
  const ordre = await tapis.locator('svg.plan').evaluate((svg) =>
    [...svg.children].map((g) => (g.matches('.train-plan') ? `train-${g.getAttribute('data-couche')}` : g.querySelector('path[d^="M-9 -13"]') ? 'rampe' : g.tagName === 'g' ? 'rail' : 'autre')),
  )
  const bas = ordre.indexOf('train-bas')
  expect(bas).toBeGreaterThan(0)
  expect(ordre.indexOf('rampe')).toBeGreaterThan(bas)
  expect(ordre.slice(0, bas)).not.toContain('rampe')
  expect(ordre.at(-1)).toBe('train-haut')
})

test('le petit train ne gêne ni le guide de montage ni la page imprimée', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await expect(page.locator('.fiche .train-plan').first()).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.train-plan [data-voiture]:visible')).toHaveCount(0)
  await expect(page.locator('.bouton-train')).toBeHidden()
  await page.emulateMedia({ media: 'screen' })
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await expect(page.locator('svg.plan')).toBeVisible()
  await expect(page.locator('.train-plan')).toHaveCount(0)
})

test('sans pièce dessinée, « Dessiner ma pièce » vient après les idées', async ({ page }) => {
  await semer(page, { inventaire: LILLABO_45 })
  await page.goto('/')
  await expect(page.locator('.idee')).toHaveCount(6)
  const dessiner = (await page.getByRole('button', { name: 'Dessiner ma pièce' }).boundingBox())!
  const derniere = (await page.locator('.idee').last().boundingBox())!
  expect(dessiner.y).toBeGreaterThan(derniere.y + derniere.height)
  await expect(page.locator('.bloc-piece')).toHaveCount(1)
})

test('une pièce déjà dessinée est rappelée en tête, avant les idées', async ({ page }) => {
  await semer(page, { inventaire: LILLABO_45, piece: { largeur: 3000, profondeur: 4000, meubles: [] } })
  await page.goto('/')
  await expect(page.locator('.idee').first()).toBeVisible()
  const rappel = (await page.locator('.bloc-piece').boundingBox())!
  const premiere = (await page.locator('.idee').first().boundingBox())!
  expect(rappel.y + rappel.height).toBeLessThanOrEqual(premiere.y)
  await expect(page.locator('.bloc-piece')).toContainText('Ma pièce')
  await expect(page.getByRole('button', { name: 'Modifier ma pièce' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Dessiner ma pièce' })).toHaveCount(0)
})
