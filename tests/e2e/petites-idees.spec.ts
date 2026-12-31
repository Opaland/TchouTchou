import { expect, test, type Locator, type Page } from '@playwright/test'
import { arriver, deuxAppuis, remplirCaisse } from './entree'
import { ecrireMemoire, semerAuPremierChargement } from './memoire'

/** Petites issues des écrans « Idées », fiche, « Mes circuits », « Ma pièce » et « Circuits de rêve ». */

const G = { piece: 'courbe-grande', sens: 1 }
const L = { piece: 'droite-longue' }
const CAISSE = { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10, rampe: 2, pilier: 2, tunnel: 3 }
const bouton = (page: Page, nom: string | RegExp) => page.getByRole('button', { name: nom })
const cadre = async (l: Locator) => (await l.boundingBox())!

async function ouvrir(page: Page, etat: object, adresse = '/') {
  await semerAuPremierChargement(page, etat)
  await page.goto(adresse)
}

test('fiche : « Continuer le mien / Le remplacer » s’ouvre entière à l’écran, le focus sur la réponse sûre (issue 156)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const brouillon = { elements: [L, L, G], nom: '' }
  await ouvrir(page, { inventaire: CAISSE, brouillon, brouillonAvant: { elements: [L, G], nom: '' } }, '/#circuit=GGGGGGGG&nom=Rond')
  await bouton(page, 'Modifier ce circuit').click()
  await expect(bouton(page, 'Continuer le mien')).toBeFocused()
  await expect(page.locator('.fiche .demande')).toBeInViewport({ ratio: 1 })
  // Une touche Entrée de trop ne répond pas à sa place.
  await page.keyboard.press('Enter')
  await expect(page.locator('.fiche .demande')).toBeVisible()
  await page.waitForTimeout(1100)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'L’atelier' })).toBeVisible()
})

test('fiche et « Mes circuits » : le sous-titre compte les tunnels, comme la carte et la liste (issue 866)', async ({ page }) => {
  await ouvrir(page, { inventaire: CAISSE, favoris: [{ circuit: { id: 'ovale', nom: 'Ovale', elements: [G, G, G, G, L, L, G, G, G, G, L, L] }, ajoute: 1 }] })
  await bouton(page, 'Mes circuits').click()
  await expect(page.locator('.idee .resume')).toContainText(/12\srails et 1\stunnel/)
  await bouton(page, 'Ouvrir le circuit Ovale').click()
  await expect(page.locator('.fiche .chapo')).toContainText(/12\srails et 1\stunnel/)
  await expect(page.locator('.fiche > .liste-pieces li').filter({ hasText: 'Tunnel' }).locator('strong')).toHaveText('1')
})

test('la marque « Monté » n’a pas le bord d’un bouton (issue 228)', async ({ page }) => {
  await ouvrir(page, { inventaire: CAISSE, favoris: [{ circuit: { id: 'rond', nom: 'Rond', elements: Array(8).fill(G) }, ajoute: 1, monte: { dernier: 1, fois: 1 } }] })
  await bouton(page, 'Mes circuits').click()
  await expect(page.locator('.marque-monte')).toHaveCSS('border-top-width', '0px')
})

test('lien abîmé : l’avis s’aligne sur le titre de la page (issue 275)', async ({ page }) => {
  for (const largeur of [1280, 390, 320]) {
    await page.setViewportSize({ width: largeur, height: 800 })
    await page.goto('/#circuit=abime')
    const avis = page.locator('.lien-abime .avis')
    await expect(avis).toBeVisible()
    expect(Math.abs((await cadre(avis)).x - (await cadre(page.locator('h1'))).x), `${largeur} px`).toBeLessThanOrEqual(1)
  }
})

test('au clavier, le contour du plan d’une carte reste dans la carte (issue 368)', async ({ page }) => {
  await ouvrir(page, { inventaire: CAISSE })
  const plan = page.locator('.idee .apercu').first()
  await expect(plan).toBeVisible()
  await page.keyboard.press('Tab')
  await plan.focus()
  expect(await plan.evaluate((e) => e.matches(':focus-visible'))).toBe(true)
  await expect(plan).toHaveCSS('outline-offset', '-3px')
})

test('« Ne plus garder » un circuit déjà monté laisse sa carte à sa place (issue 415)', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  await bouton(page, 'Idées').click()
  await expect(page.locator('.idee').nth(1)).toBeVisible()
  // Le premier circuit est monté : au retour dans les idées, sa carte passe après les autres.
  await page.locator('.idee .apercu').first().click()
  await bouton(page, 'On l’a monté !').click()
  await bouton(page, 'Retour aux circuits').click()
  const ordre = () => page.locator('.idee').evaluateAll((l) => l.map((x) => x.getAttribute('data-signature')))
  await expect(page.locator('.idee').last().locator('.marque-monte')).toBeVisible()
  const avant = await ordre()
  await deuxAppuis(page.locator('.idee').last().locator('.coeur'))
  await expect(page.locator('.idee .marque-monte')).toHaveCount(0)
  expect(await ordre()).toEqual(avant)
})

test('« Je veux… » : le premier choix ne fait pas descendre le panneau, et un rayon ouvert ne répète pas ses nombres (issues 442 et 884)', async ({ page }) => {
  // Assez haut pour que « + » soit à l'écran sans défiler, « Combien de rails ? » au-dessus.
  await page.setViewportSize({ width: 390, height: 1100 })
  await ouvrir(page, { inventaire: CAISSE })
  await expect(page.locator('.idee').first()).toBeVisible()
  await bouton(page, 'Je veux…').click()
  const rayon = page.locator('.je-veux details').first()
  await rayon.locator('summary').click()
  const plus = rayon.getByRole('button', { name: /^En vouloir davantage/ }).first()
  await page.evaluate(() => window.scrollTo(0, 0))
  const titre = (await rayon.locator('summary').textContent())!
  const avant = await cadre(plus)
  await plus.click()
  await expect(page.locator('.demande-posee')).toBeVisible()
  expect(Math.abs((await cadre(plus)).y - avant.y)).toBeLessThanOrEqual(1)
  await expect(rayon.locator('summary')).toHaveText(titre)
  // Replié, il dit de nouveau ce qu'on y a demandé.
  await rayon.locator('summary').click()
  await expect(rayon.locator('summary')).toHaveText(new RegExp(`^${titre}\\s: 1\\s`))
  // Panneau refermé, la demande se lit en tête, avant le premier circuit.
  await bouton(page, /^Fermer/).click()
  expect((await cadre(page.locator('.demande-posee'))).y).toBeLessThan((await cadre(bouton(page, 'Je veux…'))).y)
})

test('« Ma pièce » : après un rechargement, l’écran s’ouvre sur son titre, sans filet quand rien ne défile (issues 280 et 289)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 1200 })
  await ouvrir(page, { inventaire: CAISSE, pieceAvant: { largeur: 3000, profondeur: 4000, meubles: [] } })
  await bouton(page, 'Dessiner ma pièce').click()
  await expect(bouton(page, 'Remettre la pièce')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Ma pièce' })).toBeFocused()
  const barre = page.locator('.barre-bas')
  const filet = 'rgb(213, 228, 218)'
  await expect(barre).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)')
  // Des meubles à défiler : le filet détache la barre, puis s'efface quand elle a repris sa place en bas de page.
  await bouton(page, 'Remettre la pièce').click()
  for (const genre of ['Canapé', 'Table']) await bouton(page, `Ajouter : ${genre}`).click()
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(barre).toHaveCSS('border-top-color', filet)
  await expect(barre).toHaveCSS('border-top-width', '2px')
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(barre).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)')
  // Effacée ici, le clavier va au bouton qui la rend.
  await bouton(page, 'Effacer la pièce').click()
  await expect(bouton(page, 'Remettre la pièce')).toBeFocused()
})

test('« Ma pièce » : aucun deux-points ne passe seul à la ligne (issue 288)', async ({ page }) => {
  await ouvrir(page, { inventaire: CAISSE, piece: { largeur: 3000, profondeur: 4000, meubles: [] } })
  await bouton(page, 'Modifier ma pièce').click()
  for (const genre of ['Canapé', 'Table', 'Lit']) await bouton(page, `Ajouter : ${genre}`).click()
  const champ = page.getByLabel('Largeur du meuble')
  await champ.fill('')
  await champ.pressSequentially('1')
  await expect(page.locator('.champ-cm small')).toBeVisible()
  expect(await page.locator('.ma-piece').evaluate((e) => e.textContent)).not.toMatch(/\u0020:/)
  for (let i = 0; i < 3; i++) {
    if (i > 0) await page.locator('.meubles .bouton').first().click()
    await bouton(page, 'Retirer ce meuble').click()
  }
  await bouton(page, 'Remettre le meuble').click()
  expect(await page.locator('.suivi p').textContent()).toContain('Encore 2\u00a0meubles')
})

test('circuits de rêve : la taille s’écrit comme ailleurs, et un rêve gardé le dit (issues 365 et 801)', async ({ page }) => {
  await arriver(page)
  await ecrireMemoire(page, { inventaire: CAISSE })
  await page.reload()
  await bouton(page, 'Mes rails').click()
  await bouton(page, 'Circuits de rêve').click()
  const premier = page.locator('.reve').first()
  await expect(premier).toContainText(/\d+\s×\s\d+\scm/)
  await expect(page.getByText('Déjà gardé')).toHaveCount(0)
  await premier.getByRole('button', { name: /^Voir ce circuit/ }).click()
  const taille = /\d+\s×\s\d+\scm/.exec((await page.locator('.fiche .chapo').textContent())!)![0]
  await bouton(page, 'Garder ce circuit').click()
  await bouton(page, 'Retour aux rêves').click()
  await expect(page.getByText('Déjà gardé')).toHaveCount(1)
  await expect(page.locator('.reve').filter({ hasText: 'Déjà gardé' })).toContainText(taille)
})
