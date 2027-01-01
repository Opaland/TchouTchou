import { expect, test, type Locator, type Page } from '@playwright/test'
import { arriverAvec, jeNeLaTrouvePas, passerLePlateau } from './entree'
import { nombreDePages } from './papier'
import { ouvrirReglages } from './porte'
import { caisses50 } from '../unit/caisses'

/** Les petites retouches d'affichage relevées par les revues, une à une : le geste, puis ce qui est peint. */

const G = { piece: 'courbe-grande', sens: 1 } as const
const ROND = { id: 'a', nom: 'Le rond', elements: Array(8).fill(G) }
const ETAT = { favoris: [{ circuit: ROND, ajoute: 1 }], inventaire: caisses50(1), graine: 1 }
const gros = (page: Page) => page.addStyleTag({ content: 'html { font-size: 200% !important }' })

async function ouvrirLeRond(page: Page) {
  await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le rond' }).click()
}

test('Réglages : la case « Préparer le plateau » fait au moins 60 px, comme ses voisines (issue 1117)', async ({ page }) => {
  await arriverAvec(page, ETAT)
  await ouvrirReglages(page)
  for (const largeur of [320, 820]) {
    await page.setViewportSize({ width: largeur, height: 800 })
    const etiquette = page.locator('label', { has: page.getByRole('checkbox', { name: 'Préparer le plateau avant de monter' }) })
    expect((await etiquette.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  }
})

/** Deux boîtes peintes se marchent-elles dessus ? */
async function seRecouvrent(a: Locator, b: Locator) {
  const [x, y] = [(await a.boundingBox())!, (await b.boundingBox())!]
  return x.x < y.x + y.width && y.x < x.x + x.width && x.y < y.y + y.height && y.y < x.y + x.height
}

// Un rail manque : le plan n'a pas de petit train, celui de la fête passe.
for (const [width, height] of [[568, 320], [667, 375], [844, 390]] as const) {
  test(`fin de guide couché, ${width} × ${height}, texte doublé : « Annuler » ne recouvre ni le drapeau ni le convoi (issue 1116)`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await page.goto('/#circuit=GGGGGGGG&nom=Rond')
    await page.getByRole('button', { name: 'Monter ce circuit' }).click()
    await passerLePlateau(page)
    const posee = page.getByRole('button', { name: 'Pièce posée' })
    for (let i = 0; i < 8; i++) {
      await expect(posee).not.toHaveAttribute('aria-disabled')
      if (i === 2) await jeNeLaTrouvePas(page)
      else await posee.click()
    }
    const marquer = page.getByRole('button', { name: 'On l’a monté' })
    await expect(marquer).not.toHaveAttribute('aria-disabled')
    await marquer.click()
    await gros(page)
    const fete = page.locator('.fete.avis')
    const annuler = fete.getByRole('button', { name: 'Annuler' })
    await expect(fete.locator('.convoi .icone')).toHaveCount(3)
    await fete.screenshot({ path: info.outputPath('fete.png') })
    expect(await seRecouvrent(annuler, fete.locator('.fanion'))).toBe(false)
    for (const wagon of await fete.locator('.convoi .icone').all()) expect(await seRecouvrent(annuler, wagon)).toBe(false)
  })
}

test('la fiche : « On arrête » n’a pas le carré d’« Arrêt », un enfant ne les confond pas (issue 1115)', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  const onArrete = page.getByRole('button', { name: 'On arrête' }).first()
  const dessin = await onArrete.locator('svg path').getAttribute('d')
  // Le carré d'« Arrêt », celui du pupitre et de la vue en relief.
  expect(dessin).not.toBe('M6.5 6.5h11v11h-11z')
})
