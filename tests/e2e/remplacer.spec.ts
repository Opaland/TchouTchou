import { expect, test, type Page } from '@playwright/test'
import { decoder } from '../../src/domaine/partage'
import { semerAuPremierChargement } from './memoire'

/** « Remplace ce rail par… » dans l'atelier (issue 67) : la boucle reste fermée. */

const CAISSE = { 'droite-longue': 4, 'droite-108': 4, 'courbe-grande': 8, rampe: 2, pilier: 4 }
const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true })
const etat = (page: Page) => page.locator('.atelier .etat')
const panneau = (page: Page) => page.getByRole('region', { name: 'Remplacer par…' })
const choix = (page: Page) => panneau(page).getByRole('listitem').getByRole('button')
const pieces = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.brouillon.elements as Array<{ piece: string }>).map((e) => e.piece))

async function ouvrir(page: Page, plus: object = {}) {
  await semerAuPremierChargement(page, { inventaire: CAISSE, atelier: true, brouillon: { elements: decoder('LLGGGGLLGGGG')!, nom: '', ...plus } })
  await page.goto('/')
  await expect(page.locator('.atelier')).toBeVisible()
  // « Changer un rail » choisit le rail du milieu ; on remonte au premier.
  await bouton(page, 'Changer un rail').click()
  for (let i = 0; i < 5; i++) await bouton(page, 'Rail d’avant').click()
  await expect(etat(page)).toContainText('Rail 1 sur 12')
}

for (const [nom, width, height] of [['320', 320, 568], ['couche', 700, 390]] as const) {
  test(`une droite devient un pont, la boucle reste fermée, et cela s’annule (${nom})`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await ouvrir(page)
    await bouton(page, 'Remplacer par…').click()
    await expect(page.getByRole('heading', { name: 'Remplacer par…' })).toBeFocused()
    for (const c of await choix(page).all()) expect((await c.boundingBox())!.height).toBeGreaterThanOrEqual(60)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.screenshot({ path: info.outputPath(`remplacer-${nom}.png`), fullPage: true })
    await choix(page).filter({ hasText: 'Un pont' }).click()
    await expect(etat(page)).toContainText('La boucle est fermée')
    await expect(etat(page)).toContainText('Un pont ! Cale-le : il bouge.')
    expect((await pieces(page)).filter((p) => p === 'rampe')).toHaveLength(2)
    await bouton(page, 'Annuler').click()
    await expect(etat(page)).toContainText('Annulé : « Remplacer par ».')
    expect(await pieces(page)).not.toContain('rampe')
  })
}

test('une longue devient deux droites de 10 cm ; sur une courbe, rien n’est proposé', async ({ page }) => {
  await ouvrir(page)
  await bouton(page, 'Remplacer par…').click()
  await choix(page).filter({ hasNotText: 'Un pont' }).first().click()
  await expect(etat(page)).toContainText('La boucle est fermée')
  expect((await pieces(page)).filter((p) => p === 'droite-108')).toHaveLength(2)
  await bouton(page, 'Rail d’après').click()
  await bouton(page, 'Rail d’après').click()
  await expect(etat(page)).toContainText('Rail 4 sur 13')
  await expect(bouton(page, 'Remplacer par…')).toHaveCount(0)
})

test('pas dans un défi : il a ses propres règles', async ({ page }) => {
  await ouvrir(page, { defi: 'virages' })
  await expect(bouton(page, 'Remplacer par…')).toHaveCount(0)
})

test('après le choix, le focus revient dans l’atelier, jamais au corps de la page', async ({ page }) => {
  await ouvrir(page)
  await bouton(page, 'Remplacer par…').click()
  await choix(page).filter({ hasText: 'Un pont' }).press('Enter')
  await expect(etat(page)).toContainText('Un pont !')
  await expect(page.locator('.atelier [data-aide="remplacer"], .atelier button:has-text("Rail d’avant")').and(page.locator(':focus'))).toHaveCount(1)
})

test('la tuile « Un pont » montre une rampe qui monte, puis une qui descend', async ({ page }) => {
  await ouvrir(page)
  await bouton(page, 'Remplacer par…').click()
  const dessins = choix(page).filter({ hasText: 'Un pont' }).locator('.picto > g')
  await expect(dessins).toHaveCount(2)
  expect(await dessins.first().getAttribute('transform')).toBeNull()
  await expect(dessins.last()).toHaveAttribute('transform', /scale\(-1 1\)/)
})
