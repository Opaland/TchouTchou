import { expect, test, type Page } from '@playwright/test'
import { arriver, arriverAvec } from './entree'
import { nombreDePages } from './papier'

const TOUTES = {
  'droite-240': 5, 'droite-longue': 12, 'droite-courte': 9, 'droite-108': 5, 'droite-72': 2, 'droite-54-trous': 2, 'droite-54-tenons': 2, 'courbe-grande': 28, 'courbe-petite': 10,
  rampe: 10, pilier: 4, 'pont-arcs': 1, 'grand-pont': 1, tunnel: 20, 'aiguillage-gauche': 1, 'aiguillage-droit': 1, 'aiguillage-y': 4, 'aiguillage-y-boutons': 4,
  'passage-a-niveau': 1, 'clochette-brio': 1, 'plaque-tournante': 1, gare: 1, arbre: 6,
}
const etiquette = (page: Page, id: string) => page.locator(`[data-etiquette="${id}"]`)

async function ouvrir(page: Page, inventaire: Record<string, number>) {
  await arriverAvec(page, { inventaire })
  await page.getByRole('button', { name: 'Étiquettes pour les bacs' }).click()
  await expect(page.getByRole('heading', { name: 'Étiquettes pour les bacs' })).toBeFocused()
}

/** La longueur sur le papier, en millimètres, d'un élément de la page. */
const enMm = (page: Page, selecteur: string, cote: 'width' | 'height') => page.locator(selecteur).first().evaluate((el, c) => (el as SVGGraphicsElement).getBoundingClientRect()[c] / (96 / 25.4), cote)

test('sans rail, pas d’étiquettes à proposer ; un nombre tapé en fait apparaître une', async ({ page }) => {
  await arriver(page)
  const bouton = page.getByRole('button', { name: 'Étiquettes pour les bacs' })
  await expect(bouton).toHaveCount(0)
  const champ = page.getByRole('textbox', { name: 'Nombre de pièces : Droite courte' })
  await champ.focus()
  await champ.press('ControlOrMeta+a')
  await champ.pressSequentially('14')
  await champ.press('Tab')
  await bouton.click()
  await expect(etiquette(page, 'droite-courte')).toContainText('× 14')
  await expect(page.locator('[data-etiquette]')).toHaveCount(1)
  // Le « retour » du téléphone referme la planche, et le clavier retrouve le bouton.
  await page.goBack()
  await expect(bouton).toBeFocused()
})

test('une étiquette par sorte de rail, et une feuille de papier par feuille à l’écran, debout comme couché', async ({ page }) => {
  await ouvrir(page, TOUTES)
  for (const [id, n] of Object.entries(TOUTES)) await expect(etiquette(page, id)).toContainText(`× ${n}`)
  const feuilles = await page.locator('.etiquettes-feuille').count()
  for (const landscape of [false, true]) expect(await nombreDePages(page, { landscape })).toBe(feuilles)
})

test('sur le papier, les dessins et la règle ont leur vraie taille', async ({ page }) => {
  await ouvrir(page, TOUTES)
  await page.emulateMedia({ media: 'print' })
  await page.setViewportSize({ width: 733, height: 1062 })
  expect(await enMm(page, '[data-regle]', 'width')).toBeCloseTo(100, 0)
  // Le bois d'une droite courte (146 mm) ; celui d'une longue (205 mm), couchée le long de la feuille.
  expect(await enMm(page, '[data-etiquette="droite-courte"] [data-dessin] path', 'width')).toBeCloseTo(146, 0)
  expect(await enMm(page, '[data-etiquette="droite-longue"] [data-dessin] path', 'height')).toBeCloseTo(205, 0)
})

test('un rail plus long que la page garde ses deux bouts, et l’étiquette le dit', async ({ page }) => {
  await arriverAvec(page, { inventaire: { 'droite-longue': 3 }, cotes: { droiteLongue: 390, droiteCourte: 146, rayon: 205, angleGrande: 45, anglePetite: 22.5, rampe: 390, hauteurPont: 64, largeur: 40 } })
  await page.getByRole('button', { name: 'Étiquettes pour les bacs' }).click()
  const e = etiquette(page, 'droite-longue')
  await expect(e).toContainText('39 cm, milieu retiré')
  await expect(e.locator('[data-morceau]')).toHaveCount(2)
  expect(await nombreDePages(page)).toBe(2)
})

test('à 320 px et en texte doublé, rien ne déborde', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await ouvrir(page, TOUTES)
  await page.addStyleTag({ content: ':root { font-size: 225% !important; }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})
