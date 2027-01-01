import { expect, test, type Page } from '@playwright/test'
import { arriverAvec, passerLePlateau } from './entree'

/** Plusieurs montées de suite (issue 242) : deux étages dans l'atelier, sur le plan et dans le guide. */
const CAISSE = { 'courbe-grande': 16, 'droite-longue': 20, rampe: 12, pilier: 40 }
/** Un ovale dont les deux grands côtés montent de deux étages. */
const DEUX_ETAGES = '/#circuit=MLMLNNGGGGMLMLNNGGGG&nom=Deux'

const geste = (page: Page, nom: string) => page.getByRole('button', { name: new RegExp(`^${nom}`) })
const etat = (page: Page) => page.locator('.atelier .etat')
const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom })
const rang = (page: Page) => page.locator('.etape .rang')

test('dans l’atelier, deux montées de suite puis deux descentes', async ({ page }) => {
  await arriverAvec(page, { inventaire: CAISSE })
  await bouton(page, 'Mes circuits').click()
  await bouton(page, 'Inventer un circuit').click()
  await geste(page, 'Rampe qui monte').click()
  await expect(etat(page)).toContainText('La voie est en haut')
  await expect(geste(page, 'Rampe qui monte')).toBeEnabled()
  await geste(page, 'Rampe qui monte').click()
  await expect(etat(page)).toContainText('Il reste 2 étages à descendre.')
  await geste(page, 'Droite longue').click()
  const plan = page.getByRole('img', { name: /^Plan du circuit en construction/ })
  await expect(plan.locator('[data-pile="2"]').first()).toBeVisible()
  await geste(page, 'Rampe qui descend').click()
  await expect(etat(page)).toContainText('La voie est en haut')
  await geste(page, 'Rampe qui descend').click()
  await expect(geste(page, 'Grande courbe à gauche')).toBeEnabled()
})

test('le troisième étage est le dernier', async ({ page }) => {
  await arriverAvec(page, { inventaire: CAISSE })
  await bouton(page, 'Mes circuits').click()
  await bouton(page, 'Inventer un circuit').click()
  for (let i = 0; i < 3; i++) await geste(page, 'Rampe qui monte').click()
  await expect(geste(page, 'Rampe qui monte')).toBeDisabled()
  await expect(geste(page, 'Rampe qui monte')).toHaveAccessibleName(/Pas plus de 3 étages$/)
})

test('à 320 px et texte à 200 %, le circuit à deux étages reste dans la largeur', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await arriverAvec(page, { inventaire: CAISSE })
  await page.goto(DEUX_ETAGES)
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  const legende = page.getByRole('list', { name: 'Code couleur des hauteurs' })
  await expect(legende).toContainText('Au 1er étage')
  await expect(legende).toContainText('Au 2e étage')
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.screenshot({ path: info.outputPath('fiche.png'), fullPage: true })
  await bouton(page, 'Monter ce circuit').click()
  await passerLePlateau(page)
  await expect(rang(page)).toHaveText('Pièce 1 sur 30')
  for (let i = 2; i <= 5; i++) {
    await bouton(page, 'Pièce posée').click()
    await expect(rang(page)).toHaveText(`Pièce ${i} sur 30`)
    await page.waitForTimeout(500)
  }
  await expect(page.locator('.consigne')).toHaveText(/^2\s+piliers l’un sur l’autre/)
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  const gros = await bouton(page, 'Pièce posée').boundingBox()
  expect(gros!.height).toBeGreaterThanOrEqual(60)
  await page.screenshot({ path: info.outputPath('guide.png') })
})

test('une pile de piliers introuvable compte tous ses piliers', async ({ page }) => {
  await arriverAvec(page, { inventaire: CAISSE })
  await page.goto(DEUX_ETAGES)
  await bouton(page, 'Monter ce circuit').click()
  await passerLePlateau(page)
  for (let i = 2; i <= 30; i++) {
    await page.waitForTimeout(400)
    // La première pile de deux, à la pièce 5, n'est pas trouvée.
    await bouton(page, i === 6 ? 'Je ne la trouve pas' : 'Pièce posée').click()
    await expect(rang(page)).toHaveText(`Pièce ${i} sur 30`)
  }
  await page.waitForTimeout(400)
  await bouton(page, 'Pièce posée').click()
  await expect(page.locator('.avis.alerte')).toContainText('il manque 2 pièces')
})

// Issue 1061 : sur un grand plan, le chiffre d'une pile ne doit pas devenir un point.
test('sur un grand circuit à étages, le nombre de piliers d’une pile reste lisible', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await arriverAvec(page, { inventaire: { ...CAISSE, 'droite-longue': 40 } })
  await page.goto('/#circuit=MLMLNNGGGGGGGGGGGGMLMLNNGGGGGGGGGGGG&nom=Grand')
  const chiffre = page.getByRole('img', { name: /^Plan du circuit Grand/ }).locator('[data-pile="2"] text').first()
  await expect(chiffre).toBeVisible()
  // La taille du chiffre à l'écran, en pixels : celle du dessin, réduite comme le plan l'est.
  const taille = await chiffre.evaluate((t: SVGTextElement) => Number(t.getAttribute('font-size')) * t.getScreenCTM()!.a)
  expect(taille).toBeGreaterThanOrEqual(9)
})
