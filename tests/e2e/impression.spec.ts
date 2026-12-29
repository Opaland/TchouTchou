import { expect, test, type Page } from '@playwright/test'
import { arriver, remplirCaisse } from './entree'

async function ouvrir(page: Page, nom: string) {
  await arriver(page)
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await page.getByRole('button', { name: `Ouvrir le circuit ${nom}` }).click()
  await expect(page.getByRole('heading', { name: 'Les pièces à sortir' })).toBeVisible()
}

/** Nombre de pages du PDF que le navigateur imprimerait. */
async function pages(page: Page): Promise<number> {
  const pdf = (await page.pdf({ format: 'A4' })).toString('latin1')
  return (pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length
}

for (const nom of ['Le huit', 'Le T']) {
  test(`la fiche imprimée de « ${nom} » tient sur une feuille`, async ({ page }) => {
    await ouvrir(page, nom)
    await page.emulateMedia({ media: 'print' })
    expect(await pages(page)).toBe(1)
  })
}

test('imprimée pendant que le relief se charge encore, la fiche tient sur une feuille, sans cadre vide', async ({ page }) => {
  // Le relief n'arrive jamais : c'est le cadre « On pose les rails… » qui est à l'écran.
  await page.route(/Vue3D/, () => {})
  await ouvrir(page, 'Le T')
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.getByText('On pose les rails…')).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByText('On pose les rails…')).toBeHidden()
  await expect(page.locator('.tapis.pour-impression')).toBeVisible()
  expect(await pages(page)).toBe(1)
})

test('la feuille est signée : le nom de l’application et le code pour rouvrir le circuit', async ({ page }) => {
  await ouvrir(page, 'Le huit')
  const pied = page.locator('.pied-impression')
  await expect(pied).toBeHidden()
  await page.emulateMedia({ media: 'print' })
  await expect(pied).toBeVisible()
  await expect(pied).toContainText('TchouTchou')
  await expect(pied.getByRole('img', { name: 'QR code du circuit' })).toBeVisible()
  // Sur le frigo, on veut ce qu'il faut sortir, pas l'état de la caisse.
  await expect(page.getByRole('heading', { name: 'Les pièces à sortir' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Ce qui reste dans la caisse' })).toBeHidden()
})

test('avec une pièce de la maison dessinée, la feuille tient encore sur une page', async ({ page }) => {
  await arriver(page)
  await page.evaluate(() => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { piece: { largeur: 3000, profondeur: 2500, meubles: [] } }, version: 0 })))
  await ouvrir(page, 'Le huit')
  await expect(page.locator('.fiche .pose')).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  expect(await pages(page)).toBe(1)
})

test('pièce dessinée et rails manquants à la fois : toujours une seule page', async ({ page }) => {
  const piece = { G: { piece: 'courbe-grande', sens: 1 }, D: { piece: 'courbe-grande', sens: -1 }, L: { piece: 'droite-longue' }, C: { piece: 'droite-courte' }, M: { piece: 'rampe', sens: 1 }, N: { piece: 'rampe', sens: -1 } }
  const elements = [...'CCDDCDDCDDMCCNGGCGGCGGLL'].map((l) => piece[l as keyof typeof piece])
  await arriver(page)
  await page.evaluate(
    (elements) =>
      localStorage.setItem(
        'tchoutchou-v1',
        JSON.stringify({ state: { piece: { largeur: 3000, profondeur: 2500, meubles: [] }, inventaire: { 'droite-longue': 1, 'courbe-grande': 2 }, favoris: [{ circuit: { id: 'f1', nom: 'Le huit', elements }, ajoute: 1 }] }, version: 0 }),
      ),
    elements,
  )
  await page.reload()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le huit' }).click()
  await expect(page.locator('.fiche .pose')).toBeVisible()
  await expect(page.getByRole('heading', { name: /manque/ })).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  expect(await pages(page)).toBe(1)
})

for (const [cas, caisse] of [
  ['tableau « Ce qui reste »', { arbre: 4, gare: 1, 'droite-72': 2, 'passage-a-niveau': 1 }],
  ['tableau et rails manquants', { arbre: 4, gare: 1, 'droite-72': 2, 'passage-a-niveau': 1, 'courbe-grande': 2, 'droite-longue': 1 }],
] as const) {
  test(`pièce dessinée, ${cas} à la fois : toujours une seule page`, async ({ page }) => {
    await arriver(page)
    await page.evaluate(() => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { piece: { largeur: 3000, profondeur: 2500, meubles: [] } }, version: 0 })))
    await remplirCaisse(page, 1, caisse)
    await page.goto('/#circuit=CCDDCDDCDDMCCNGGCGGCGGLL&nom=Le%20huit')
    await expect(page.locator('.fiche .pose')).toBeVisible()
    await page.getByRole('checkbox', { name: 'Imprimer aussi ce tableau' }).check()
    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('.compte table')).toBeVisible()
    expect(await pages(page)).toBe(1)
  })
}

for (const tableau of [false, true]) {
  test(`décors posés, tunnels en trop et pièce dessinée, ${tableau ? 'avec' : 'sans'} le tableau : toujours une seule page`, async ({ page }) => {
    await arriver(page)
    const pose = (genre: string, plus: object) => ({ genre, x: 0, y: 0, variante: 0, ...plus })
    const decors = { CCDDCDDCDDMCCNGGCGGCGGLL: [pose('tunnel', { rang: 0 }), pose('tunnel', { rang: 22 }), pose('gare', {}), pose('arbre', { x: 300 }), pose('arbre', { x: -300 })] }
    await page.evaluate((decors) => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { decors, piece: { largeur: 3000, profondeur: 2500, meubles: [] } }, version: 0 })), decors)
    await remplirCaisse(page, 1, { 'courbe-grande': 16, 'droite-longue': 10, 'droite-courte': 4, rampe: 2, gare: 1, arbre: 2, tunnel: 1 })
    await page.goto('/#circuit=CCDDCDDCDDMCCNGGCGGCGGLL&nom=Le%20huit')
    await expect(page.locator('.fiche .pose')).toBeVisible()
    await expect(page.locator('.fiche .trop-de-tunnels')).toBeVisible()
    if (tableau) await page.getByRole('checkbox', { name: 'Imprimer aussi ce tableau' }).check()
    await page.emulateMedia({ media: 'print' })
    expect(await pages(page)).toBe(1)
  })
}
