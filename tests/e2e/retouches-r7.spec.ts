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

test('texte doublé à 390 : « C’est parti » de « Transforme-le » est sur le premier écran (issue 1099)', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await arriverAvec(page, { ...ETAT, favoris: [{ circuit: ROND, ajoute: 1, monte: { fois: 1, le: 1, dernier: 1 } }] })
  await ouvrirLeRond(page)
  await page.getByRole('button', { name: 'Transforme-le' }).click()
  const partir = page.getByRole('button', { name: /C’est parti/ })
  await partir.waitFor()
  await gros(page)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: info.outputPath('transforme.png') })
  await expect(partir).toBeInViewport({ ratio: 1 })
})

test('texte doublé à 390 : cinq sortes de rails sur le plateau, la consigne reste sur le premier écran (issue 1099)', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  // Cinq sortes de rails : trois rangées à deux par rangée, deux à trois.
  await page.goto('/#circuit=GGGGLCTUGGGGLCTU&nom=Cinq')
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await expect(page.locator('.plateau li')).toHaveCount(5)
  await gros(page)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: info.outputPath('plateau.png') })
  await expect(page.locator('.plateau-consigne')).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

test('Réglages à 320 : « Revenir au circuit en bois » s’atteint du haut de l’écran (issue 1093)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await arriverAvec(page, ETAT)
  await ouvrirReglages(page)
  const raccourci = page.getByRole('button', { name: 'Revenir au circuit en bois' })
  await expect(raccourci).toBeInViewport({ ratio: 1 })
  expect((await raccourci.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  await raccourci.click()
  const titre = page.getByRole('heading', { level: 2, name: 'Revenir au circuit en bois' })
  await expect(titre).toBeFocused()
  await expect(page.getByRole('checkbox', { name: 'Vues en relief (3D)' })).toBeInViewport()
})

test('à trois au guide à 320 : un long prénom reste à 13 px au moins, sur une ligne (issue 1118)', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await arriverAvec(page, ETAT)
  await ouvrirLeRond(page)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  await page.getByText('Monter à deux ou à trois').click()
  await page.getByLabel('Premier prénom').fill('Marguerite M')
  await page.getByLabel('Deuxième prénom').fill('Maximilienne')
  await page.getByLabel(/Troisième prénom/).fill('Wolfgang-Max')
  await page.getByRole('button', { name: 'Jouer les rôles' }).click()
  const prenoms = page.locator('.equipe strong')
  await expect(prenoms).toHaveCount(3)
  await page.screenshot({ path: info.outputPath('equipe.png') })
  for (const p of await prenoms.all()) {
    const m = await p.evaluate((e) => ({ taille: parseFloat(getComputedStyle(e).fontSize), hauteur: e.getBoundingClientRect().height }))
    expect(m.taille).toBeGreaterThanOrEqual(13)
    expect(m.hauteur).toBeLessThan(m.taille * 2)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('sur ordinateur, les vignettes des rêves sont assez hautes pour suivre la voie du géant (issue 1119)', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await arriverAvec(page, ETAT)
  await page.getByRole('button', { name: 'Circuits de rêve' }).click()
  const geant = page.locator('.reve').filter({ hasText: 'Le géant du salon' }).locator('.apercu .plan')
  await geant.scrollIntoViewIfNeeded()
  await geant.screenshot({ path: info.outputPath('geant.png') })
  expect((await geant.boundingBox())!.height).toBeGreaterThanOrEqual(340)
})

test('cartes d’action : la planche écrit les cinq gestes sur sa seule feuille, et l’escargot se voit (issue 1114)', async ({ page }, info) => {
  await page.goto('/#circuit=GGGGLGGGGL&nom=Ovale')
  await page.getByRole('button', { name: 'Cartes d’action à imprimer' }).click()
  // La largeur peinte du dessin, en part de la carte.
  const escargot = await page.locator('.cartes-gestes [data-carte="doucement"]').evaluate((svg) => {
    const dessin = svg.querySelectorAll('path')[1]!
    return dessin.getBoundingClientRect().width / svg.getBoundingClientRect().width
  })
  expect(escargot).toBeGreaterThanOrEqual(0.36)
  await page.emulateMedia({ media: 'print' })
  await page.setViewportSize({ width: 794, height: 1123 })
  const feuille = page.locator('.cartes-feuille')
  for (const geste of ['jusqu’à ce qu’on dise', 'tchou tchou', 'dans l’autre sens', 'comme un escargot', 'un, deux, trois']) await expect(feuille.getByText(geste)).toBeVisible()
  await page.screenshot({ path: info.outputPath('cartes-papier.png'), fullPage: true })
  expect(await nombreDePages(page, { preferCSSPageSize: true })).toBe(1)
  expect(await nombreDePages(page, { format: 'Letter' })).toBe(1)
})
