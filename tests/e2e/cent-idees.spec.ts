import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { COFFRETS } from '../../src/domaine/pieces'
import { CAISSE_50, caisses50 } from '../unit/caisses'
import { degage } from './barre'
import { semerAuPremierChargement } from './memoire'

/** Les anciens constats bas du groupe « idées » : ce qui se voit à l'écran. */

const contenu = (id: string) => COFFRETS.find((c) => c.id === id)!.contenu
const additionner = (...ids: string[]) =>
  ids.map(contenu).reduce((a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, (a[k] ?? 0) + (b[k] ?? 0)])))

const { version: VERSION } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }

async function ouvrir(page: Page, etat: object, taille?: [number, number]) {
  if (taille) await page.setViewportSize({ width: taille[0], height: taille[1] })
  await semerAuPremierChargement(page, etat)
  // « Quoi de neuf » a déjà été lu : sa carte pousserait tout plus bas.
  await page.addInitScript((v) => localStorage.setItem('tchoutchou-version-vue', v), VERSION)
  await page.goto('/')
  await expect(page.locator('h1').first()).toBeVisible()
}
const haut = (page: Page, selecteur: string) => page.locator(selecteur).first().evaluate((e) => e.getBoundingClientRect().top)
const bouton = (page: Page, nom: string | RegExp) => page.getByRole('button', { name: nom })

test('« Chercher environ N rails » : les circuits trouvés arrivent à l’écran (issue 998)', async ({ page }) => {
  await ouvrir(page, { inventaire: additionner('lillabo-45', 'lillabo-50'), taille: 60 }, [1536, 695])
  await bouton(page, /^Chercher environ \d+ rails$/).click()
  await expect(page.locator('.idee').first()).toBeVisible()
  await expect(page.locator('#bilan')).toBeFocused()
  await expect.poll(() => haut(page, '.idee')).toBeLessThan(250)
  expect(await haut(page, '#bilan')).toBeGreaterThanOrEqual(0)
})

for (const [l, h] of [[1280, 800], [390, 844]] as const)
  test(`${l} px : ouvrir « Je veux… » ne déplace pas ses voisins (issue 382)`, async ({ page }) => {
    await ouvrir(page, { inventaire: CAISSE_50 }, [l, h])
    const places = () => page.locator('.je-veux > .actions .bouton').evaluateAll((b) => b.map((x) => [Math.round(x.getBoundingClientRect().left), Math.round(x.getBoundingClientRect().top)]))
    const avant = await places()
    expect(avant.length).toBeGreaterThan(1)
    await bouton(page, 'Je veux…').click()
    await expect(bouton(page, 'Fermer « Je veux… »')).toHaveAttribute('aria-expanded', 'true')
    expect(await places()).toEqual(avant)
  })

for (const [l, h] of [[1280, 800], [390, 844], [320, 640]] as const)
  test(`${l} px : « Tout utiliser » est sur la ligne des boutons − et + (issue 382)`, async ({ page }) => {
    await ouvrir(page, { inventaire: CAISSE_50, voulu: { tunnel: 1 } }, [l, h])
    await bouton(page, 'Je veux…').click()
    const ligne = page.locator('.je-veux .piece[data-sorte="tunnel"]')
    const milieu = (s: string) => ligne.locator(s).evaluate((e) => e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2)
    expect(Math.abs((await milieu('.toutes')) - (await milieu('.compteur')))).toBeLessThan(4)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  })

test('« Garder », « Annuler » et « Enlever le drapeau » : 60 px de haut (issue 227)', async ({ page }) => {
  await ouvrir(page, { inventaire: CAISSE_50 }, [390, 844])
  const hauteur = async (nom: string | RegExp) => (await bouton(page, nom).first().boundingBox())!.height
  expect(await hauteur(/^Garder le circuit/)).toBeGreaterThanOrEqual(60)
  await bouton(page, /^Garder le circuit/).first().click()
  expect(await hauteur(/^Ne plus garder/)).toBeGreaterThanOrEqual(60)
  await bouton(page, /^Ouvrir le circuit/).first().click()
  await bouton(page, 'On l’a monté !').click()
  await expect(bouton(page, 'Annuler')).toBeVisible()
  expect(await hauteur('Annuler')).toBeGreaterThanOrEqual(60)
  await page.reload()
  await expect(bouton(page, 'Enlever le drapeau')).toBeVisible()
  expect(await hauteur('Enlever le drapeau')).toBeGreaterThanOrEqual(60)
})

test('« Annuler ce changement » vient après la phrase qui dit lequel (issue 889)', async ({ page }) => {
  await ouvrir(page, { inventaire: { 'courbe-grande': 12, 'droite-longue': 2, rampe: 2, tunnel: 1 } }, [1280, 800])
  await expect(page.locator('.idee')).toHaveCount(6)
  await bouton(page, 'D’autres idées').click()
  await page.locator('.renfort').getByRole('button', { name: 'Je les ai' }).click()
  const ecart = await page.locator('.annulation').evaluate((p) => {
    const texte = document.createRange()
    texte.selectNodeContents(p.firstChild!)
    const [t, b] = [texte.getBoundingClientRect(), p.querySelector('button')!.getBoundingClientRect()]
    return b.left >= t.right || b.top >= t.bottom
  })
  expect(ecart).toBe(true)
})

const SALON = {
  largeur: 3000, profondeur: 2500,
  meubles: [
    { id: 'a', genre: 'canape', x: 0, y: 0, largeur: 1800, profondeur: 900 },
    { id: 'b', genre: 'table', x: 2000, y: 1500, largeur: 800, profondeur: 800 },
    { id: 'c', genre: 'autre', x: 0, y: 1900, largeur: 500, profondeur: 500 },
  ],
}
async function maPiece(page: Page, taille: [number, number]) {
  await ouvrir(page, { inventaire: CAISSE_50, piece: SALON }, taille)
  await bouton(page, 'Modifier ma pièce').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ma pièce' })).toBeVisible()
}

test('Ma pièce, bas de page : la barre revenue à sa place ne réserve plus rien au focus (issue 281)', async ({ page }) => {
  await maPiece(page, [390, 844])
  const reserve = () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom))
  const barre = (await page.locator('.barre-bas').boundingBox())!.height
  await expect(page.locator('.barre-bas')).toHaveAttribute('data-collee')
  const collee = await reserve()
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(page.locator('.barre-bas')).not.toHaveAttribute('data-collee')
  expect(collee - (await reserve())).toBeCloseTo(barre, 0)
})

test('Ma pièce, ordinateur : « Retirer ce meuble » se voit sans défiler (issue 290)', async ({ page }) => {
  await maPiece(page, [1280, 800])
  await page.locator('.plan-piece.editable [data-meuble="a"]').click()
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  expect(await degage(bouton(page, 'Retirer ce meuble'))).toBe(true)
})

test('Ma pièce : une pièce effacée s’oublie pour de bon, en deux appuis (issue 286)', async ({ page }) => {
  await maPiece(page, [390, 844])
  const gardee = () => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.pieceAvant)
  await bouton(page, 'Effacer la pièce').click()
  await expect(bouton(page, 'Remettre la pièce')).toBeFocused()
  await bouton(page, 'L’oublier pour de bon').click()
  expect(await gardee()).not.toBeNull()
  await page.waitForTimeout(600)
  await bouton(page, 'Oui, l’oublier pour de bon').click()
  await expect(bouton(page, 'Remettre la pièce')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1, name: 'Ma pièce' })).toBeFocused()
  expect(await gardee()).toBeNull()
})

test('le huit de la boîte se dit, sur la carte et sur la fiche (issue 401)', async ({ page }) => {
  await ouvrir(page, { inventaire: contenu('lillabo-20') }, [390, 844])
  const carte = page.locator('.idee').filter({ hasText: 'Le huit dessiné sur la boîte' })
  await expect(carte).toHaveCount(1)
  await carte.getByRole('button', { name: /^Ouvrir le circuit/ }).click()
  await expect(page.getByText('C’est le huit dessiné sur la boîte des coffrets')).toBeVisible()
})

for (const [cote, dit] of [[4000, 'Il tient dans votre pièce.'], [1000, 'Trop grand pour votre pièce']] as const)
  test(`pièce de ${cote / 1000} m : les circuits de rêve disent s’ils y tiennent (issue 801)`, async ({ page }) => {
    await ouvrir(page, { inventaire: CAISSE_50, piece: { largeur: cote, profondeur: cote, meubles: [] } })
    await bouton(page, 'Mes rails').click()
    await bouton(page, 'Circuits de rêve').click()
    await expect(page.locator('.reve .dans-piece').first()).toContainText(dit)
    await expect(page.locator('.reve .dans-piece')).toHaveCount(await page.locator('.reve').count())
  })

test('trop de rampes pour un circuit ordinaire : l’écran propose un très grand circuit, qui les a, et sa fiche dit quels ponts enjambent (issues 861 et 863)', async ({ page }) => {
  await ouvrir(page, { inventaire: { ...caisses50(4), rampe: 12, pilier: 12 }, voulu: { rampe: 12 } })
  await bouton(page, 'Chercher un très grand circuit').click()
  await expect(page.locator('.idee .contient').first()).toContainText(/12.rampes de pont/)
  await bouton(page, /^Ouvrir le circuit/).first().click()
  await expect(page.getByText(/enjambe(nt)? la voie/)).toBeVisible()
})

test('un géant déjà monté garde sa marque, et n’est pas annoncé comme un échec dans une grande pièce (issue 666)', async ({ page }) => {
  await ouvrir(page, { inventaire: caisses50(4), grand: true })
  await bouton(page, /^Garder le circuit/).first().click()
  await bouton(page, /^Ouvrir le circuit/).first().click()
  const nom = await page.locator('h1').first().innerText()
  await bouton(page, 'On l’a monté !').click()
  await bouton(page, 'Retour aux circuits').click()
  const carte = page.locator('.idee').filter({ has: page.getByRole('heading', { name: nom, exact: true }) })
  await expect(carte).toContainText('Déjà monté')
  await expect(page.getByText('Je n’ai pas trouvé de plus grand circuit')).toHaveCount(0)
})
