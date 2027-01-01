import { arriver, passerLePlateau } from './entree'
import { expect, test, type Page } from '@playwright/test'
import { degage } from './barre'
import { encoder } from '../../src/domaine/partage'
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
  await page.reload()
  await expect(titre(page, 'Ma pièce')).toBeVisible()
  await expect(page.getByLabel('Largeur', { exact: true })).toHaveValue('300')
  await expect(page.locator('.plan-piece.editable .meuble')).toHaveAttribute('data-x', '900')
  await expect(page).toHaveTitle(/^Ma pièce/)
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

/** Le rapport largeur / hauteur de la voie peinte. */
const allure = (voie: ReturnType<Page['locator']>) =>
  voie.evaluateAll((l) => {
    const b = l.map((e) => e.getBoundingClientRect())
    return (Math.max(...b.map((r) => r.right)) - Math.min(...b.map((r) => r.left))) / (Math.max(...b.map((r) => r.bottom)) - Math.min(...b.map((r) => r.top)))
  })

test('un circuit tourné pour tenir est dessiné dans le même sens sur la carte, la fiche, le guide et la pièce', async ({ page }) => {
  // 86 × 45 cm dans une pièce de 60 × 120 : debout, sinon rien.
  await ouvrir(page, { piece: { largeur: 600, profondeur: 1200, meubles: [] }, favoris: [{ circuit: STADE, ajoute: 1 }] })
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  const carte = page.getByRole('button', { name: 'Ouvrir le circuit Le stade' })
  expect(await allure(carte.locator('[data-rail]'))).toBeLessThan(0.7)
  await carte.click()
  await expect(page.locator('.fiche .chapo')).toContainText(/45\s×\s86\scm au sol/)
  expect(await allure(page.locator('.tapis .plan').first().locator('[data-rail]'))).toBeLessThan(0.7)
  expect(await allure(page.locator('.pose [data-voie]'))).toBeLessThan(0.7)
  // Tout le circuit est dans le cadre.
  const plan = (await page.locator('.tapis .plan').first().boundingBox())!
  for (const r of await page.locator('.tapis .plan').first().locator('[data-rail]').all()) {
    const b = (await r.boundingBox())!
    expect(b.y).toBeGreaterThanOrEqual(plan.y)
    expect(b.y + b.height).toBeLessThanOrEqual(plan.y + plan.height)
  }
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  await expect(page.getByRole('heading', { level: 1, name: /^On monte/ })).toBeVisible()
  expect(await allure(page.locator('.tapis .plan [data-rail]'))).toBeLessThan(0.7)
})

test('une table dans la pièce : une des idées en fait le tour, et le dit', async ({ page }) => {
  await ouvrir(page, { piece: { largeur: 3000, profondeur: 4000, meubles: [meuble('m1', 'table', 1300, 900, 1200, 800)] } })
  const idee = page.locator('.idee', { hasText: 'Il fait le tour de la table.' }).first()
  await expect(idee).toBeVisible()
  // La table peinte est dans le cadre de la voie peinte, sans la toucher.
  const voie = (await idee.locator('[data-voie]').boundingBox())!
  const table = (await idee.locator('[data-meuble] .contour').boundingBox())!
  expect(voie.x).toBeLessThan(table.x)
  expect(voie.y).toBeLessThan(table.y)
  expect(voie.x + voie.width).toBeGreaterThan(table.x + table.width)
  expect(voie.y + voie.height).toBeGreaterThan(table.y + table.height)
  await idee.locator('.apercu').click()
  await expect(page.locator('.pose')).toContainText('Il fait le tour de la table.')
})

test('un rail échangé pendant le montage : le plan garde le sens du circuit d’origine', async ({ page }) => {
  // 86 cm de long dans 80 : debout. Échangé contre des droites courtes, il tiendrait aussi en travers.
  const C = { piece: 'droite-courte' }
  const montage = { circuit: encoder(STADE), etape: 2, absentes: [], adapte: encoder({ ...STADE, elements: [G, G, G, G, C, C, G, G, G, G, C, C] }) }
  await ouvrir(page, { piece: { largeur: 800, profondeur: 1200, meubles: [] }, favoris: [{ circuit: STADE, ajoute: 1 }], montage })
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  const carte = page.getByRole('button', { name: 'Ouvrir le circuit Le stade' })
  expect(await allure(carte.locator('[data-rail]'))).toBeLessThan(0.8)
  await carte.click()
  expect(await allure(page.locator('.tapis .plan').first().locator('[data-rail]'))).toBeLessThan(0.8)
  expect(await allure(page.locator('.pose [data-voie]'))).toBeLessThan(0.8)
  await page.getByRole('button', { name: /^Reprendre/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: /^On monte/ })).toBeVisible()
  expect(await allure(page.locator('.tapis .plan [data-rail]'))).toBeLessThan(0.8)
})

test('le deuxième circuit trouvé reste sur la fiche après un passage par « Ma pièce » ; la pièce changée, il est à chercher de nouveau', async ({ page }) => {
  await ouvrir(page, { piece: { largeur: 3000, profondeur: 4000, meubles: [] }, favoris: [{ circuit: STADE, ajoute: 1 }] })
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le stade' }).click()
  await page.getByRole('button', { name: 'Un deuxième circuit avec le reste' }).click()
  await expect(page.locator('.second h3')).toBeVisible()
  const nom = (await page.locator('.second h3').textContent())!
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await expect(titre(page, 'Ma pièce')).toBeFocused()
  await page.getByRole('button', { name: 'Revoir le circuit' }).click()
  await expect(page.locator('.second h3')).toHaveText(nom)
  await expect(page.getByRole('button', { name: 'Modifier ma pièce' })).toBeFocused()
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  const largeur = page.getByLabel('Largeur', { exact: true })
  await largeur.fill('')
  await largeur.pressSequentially('250')
  await page.getByRole('button', { name: 'Revoir le circuit' }).click()
  await expect(page.getByRole('button', { name: 'Un deuxième circuit avec le reste' })).toBeVisible()
  await expect(page.locator('.second')).toHaveCount(0)
})
