import { arriver, remplirCaisse } from './entree'
import { expect, test, type Page } from '@playwright/test'
import { degage } from './barre'
import { ecrireMemoire } from './memoire'

// Lot 250 : « Ma pièce » se retrouve, et le circuit posé se montre dans le même sens partout.

const CAISSE = { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10, rampe: 2, pilier: 2, tunnel: 1 }
const G = { piece: 'courbe-grande', sens: 1 }
const L = { piece: 'droite-longue' }
/** Un stade de 86 × 45 cm. */
const STADE = { id: 'stade', nom: 'Le stade', elements: [G, G, G, G, L, L, G, G, G, G, L, L] }
const meuble = (id: string, genre: string, x: number, y: number, largeur: number, profondeur: number) => ({ id, genre, x, y, largeur, profondeur })

async function ouvrir(page: Page, etat: object) {
  await arriver(page)
  await ecrireMemoire(page, { inventaire: CAISSE, graine: 1, ...etat })
  await page.reload()
}
const titre = (page: Page, nom: string) => page.getByRole('heading', { level: 1, name: nom })

test('recharger sur « Ma pièce » y ramène, pièce et meubles intacts ; le bouton retour ramène aux idées', async ({ page }) => {
  const piece = { largeur: 3000, profondeur: 4000, meubles: [meuble('m1', 'table', 900, 1600, 1200, 800)] }
  await ouvrir(page, { piece })
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await expect(titre(page, 'Ma pièce')).toBeFocused()
  await expect(page).toHaveTitle(/^Ma pièce/)
  await page.reload()
  await expect(titre(page, 'Ma pièce')).toBeVisible()
  await expect(page.getByLabel('Largeur', { exact: true })).toHaveValue('300')
  await expect(page.locator('.plan-piece.editable .meuble')).toHaveAttribute('data-x', '900')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.piece)).toEqual(piece)
  await page.goBack()
  await expect(titre(page, 'Idées de circuits')).toBeFocused()
  // Refermée, elle ne revient pas au rechargement suivant.
  await page.reload()
  await expect(titre(page, 'Idées de circuits')).toBeVisible()
})

test('le wagon « Idées » referme « Ma pièce », et une visite neuve ne s’y rouvre pas', async ({ page, context }) => {
  await ouvrir(page, { piece: { largeur: 3000, profondeur: 4000, meubles: [] } })
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await expect(titre(page, 'Ma pièce')).toBeVisible()
  const autre = await context.newPage()
  await autre.goto('/')
  await expect(titre(autre, 'Idées de circuits')).toBeVisible()
  await autre.close()
  await page.locator('nav.train').getByRole('button', { name: 'Idées' }).click()
  await expect(titre(page, 'Idées de circuits')).toBeVisible()
})

test('de la fiche d’un circuit qui ne tient pas, on règle la pièce et on revient à la fiche', async ({ page }) => {
  await ouvrir(page, { piece: { largeur: 600, profondeur: 600, meubles: [] }, favoris: [{ circuit: STADE, ajoute: 1 }] })
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le stade' }).click()
  await expect(page.getByText(/^Ce circuit ne tient pas/)).toBeVisible()
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await expect(titre(page, 'Ma pièce')).toBeFocused()
  // Rechargée là, la page y revient, la fiche toujours dessous.
  await page.reload()
  await expect(titre(page, 'Ma pièce')).toBeVisible()
  const largeur = page.getByLabel('Largeur', { exact: true })
  await largeur.fill('')
  await largeur.pressSequentially('120')
  await expect(page.getByRole('group', { name: 'Plan de la pièce, 120 × 60 cm' })).toBeVisible()
  const voir = page.getByRole('button', { name: 'Revoir le circuit' })
  await expect.poll(() => degage(voir)).toBe(true)
  await voir.click()
  await expect(titre(page, 'Le stade')).toBeVisible()
  await expect(page.locator('.pose [data-voie]')).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Modifier ma pièce' })).toBeFocused()
  // Retour du téléphone, depuis la pièce : la fiche, pas la liste.
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await expect(titre(page, 'Ma pièce')).toBeVisible()
  await page.goBack()
  await expect(titre(page, 'Le stade')).toBeVisible()
  await page.goBack()
  await expect(titre(page, 'Mes circuits')).toBeVisible()
})
