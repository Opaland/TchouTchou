import { expect, test, type Page } from '@playwright/test'
import { encoder } from '../../src/domaine/partage'
import { arriverAvec } from './entree'
import { ouvrirReglages } from './porte'
import { caisses50 } from '../unit/caisses'

/** Les parents mettent en pause le relief et « Chef de gare » (issue 1078) : plus un bouton n'y mène, rien ne s'efface. */

const G = { piece: 'courbe-grande', sens: 1 } as const
const ROND = { id: 'a', nom: 'Le rond', elements: Array(8).fill(G) }
const ETAT = { favoris: [{ circuit: ROND, ajoute: 1 }], inventaire: caisses50(1), graine: 1 }
const SANS_RELIEF = 'tchoutchou-sans-relief-v1'
const SANS_JEU = 'tchoutchou-sans-jeu-v1'

const menu = (page: Page) => page.getByRole('navigation', { name: 'Menu principal' })
const onglet = (page: Page, nom: string) => menu(page).getByRole('button', { name: nom }).click()
const modes = (page: Page) => page.getByRole('group', { name: 'Façon de voir le circuit' })
const retour = (page: Page) => page.getByRole('button', { name: 'Retour aux circuits' }).click()

async function mettreEnPause(page: Page, ...cles: string[]) {
  await page.evaluate((c) => c.forEach((cle) => localStorage.setItem(cle, 'oui')), cles)
  await page.reload()
  await page.locator('h1').first().waitFor()
}

/** La fiche ouverte montre le plan, et rien qui mène au relief. */
async function ficheEnPlan(page: Page) {
  await expect(page.locator('.fiche .tapis svg').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  await expect(modes(page)).toHaveCount(0)
  await expect(page.locator('.fiche canvas')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /En relief|Dans la locomotive|Voir dans ma pièce|casque|Comparer/i })).toHaveCount(0)
  await expect(page.locator('.fiche')).not.toContainText(/relief|3D/i)
}

test('les deux cases, allumées au départ, se décochent dans Réglages ; 60 px, 320 px, texte doublé ; rien n’est effacé', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await arriverAvec(page, ETAT)
  await page.evaluate(() => localStorage.setItem('tchoutchou-nouvelle-vue', 'oui'))
  await ouvrirReglages(page)
  const relief = page.getByRole('checkbox', { name: 'Vues en relief (3D)' })
  const jeu = page.getByRole('checkbox', { name: 'Chef de gare' })
  for (const c of [relief, jeu]) {
    await expect(c).toBeChecked()
    expect((await page.locator('label', { has: c }).boundingBox())!.height).toBeGreaterThanOrEqual(60)
  }
  await expect(relief).toHaveAccessibleDescription(/Rien n’est effacé/)
  const garde = await page.evaluate(() => localStorage.getItem('tchoutchou-v1'))
  await relief.focus()
  await page.keyboard.press('Space')
  await jeu.uncheck()
  await expect(relief).not.toBeChecked()
  await expect(menu(page).getByRole('button', { name: 'Jouer' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'La nouvelle vue en relief' })).toHaveCount(0)
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.locator('.pause-relief').screenshot({ path: info.outputPath('reglages-320-texte-double.png') })
  await page.reload()
  await ouvrirReglages(page)
  await expect(relief).not.toBeChecked()
  await expect(jeu).not.toBeChecked()
  await page.locator('.pause-relief').screenshot({ path: info.outputPath('reglages-320.png') })
  expect((await page.evaluate(() => localStorage.getItem('tchoutchou-v1')))!).toContain('Le rond')
  expect(garde).toContain('Le rond')
  await relief.check()
  await jeu.check()
  await expect(menu(page).getByRole('button', { name: 'Jouer' })).toBeVisible()
  expect(await page.evaluate((c) => c.map((k) => localStorage.getItem(k)), [SANS_RELIEF, SANS_JEU])).toEqual([null, null])
})

test('relief en pause : les idées, la surprise, mes circuits, un lien et un rechargement ouvrent le plan', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await arriverAvec(page, ETAT)
  await page.evaluate(() => localStorage.setItem('tchoutchou-nouvelle-vue', 'oui'))
  await mettreEnPause(page, SANS_RELIEF)
  await onglet(page, 'Idées')
  await expect(page.locator('li.idee').first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Voir le train rouler/ })).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('idees-320.png') })
  // Aucune carte n'annonce un relief qui n'est plus là.
  await expect(page.locator('li.idee [aria-description*="relief"]')).toHaveCount(0)
  // La carte vedette : son gros bouton mène au circuit, en plan.
  await page.getByRole('button', { name: /^Voir le circuit / }).click()
  await ficheEnPlan(page)
  await page.screenshot({ path: info.outputPath('fiche-320.png') })
  await retour(page)
  await page.locator('li.idee').nth(1).locator('.apercu').click()
  await ficheEnPlan(page)
  await retour(page)
  await page.getByRole('button', { name: 'Surprends-moi' }).click()
  await ficheEnPlan(page)
  await retour(page)
  await onglet(page, 'Mes circuits')
  await page.getByRole('button', { name: 'Ouvrir le circuit Le rond' }).click()
  await ficheEnPlan(page)
  await page.reload()
  await ficheEnPlan(page)
  // Le jeu, lui, n'est pas en pause.
  await expect(page.getByRole('button', { name: 'Piloter dans le jeu' })).toBeVisible()
  await page.goto('about:blank')
  await page.goto(`/#circuit=${encoder(ROND)}`)
  await ficheEnPlan(page)
})

test('relief en pause : « Mes rails » ne parle plus du relief', async ({ page }) => {
  await arriverAvec(page, ETAT)
  await onglet(page, 'Mes rails')
  const note = page.getByText(/En relief, ce compte dit/)
  await expect(note).toBeVisible()
  await mettreEnPause(page, SANS_RELIEF)
  await onglet(page, 'Mes rails')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('list', { name: /train/i })).toBeVisible()
  await expect(note).toHaveCount(0)
})

test('« Chef de gare » en pause : ni wagon « Jouer » ni bouton sur la fiche, le relief reste', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await arriverAvec(page, ETAT)
  await mettreEnPause(page, SANS_JEU)
  await onglet(page, 'Mes circuits')
  await expect(menu(page).getByRole('button', { name: 'Jouer' })).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('menu-320.png') })
  await page.getByRole('button', { name: 'Ouvrir le circuit Le rond' }).click()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Piloter dans le jeu' })).toHaveCount(0)
  await expect(modes(page).getByRole('button', { name: 'En relief' })).toBeVisible()
})

test('mis en pause depuis un autre onglet : la vue en relief et la partie ouvertes retombent sur le plan', async ({ page, context }) => {
  await arriverAvec(page, ETAT)
  await onglet(page, 'Mes circuits')
  await page.getByRole('button', { name: 'Ouvrir le circuit Le rond' }).click()
  await modes(page).getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('.fiche canvas')).toBeVisible()
  const autre = await context.newPage()
  await autre.goto('/')
  await autre.evaluate((cle) => localStorage.setItem(cle, 'oui'), SANS_RELIEF)
  await ficheEnPlan(page)
  // Rallumé, l'écran ne repart pas tout seul en relief.
  await autre.evaluate((cle) => localStorage.removeItem(cle), SANS_RELIEF)
  await expect(modes(page).getByRole('button', { name: 'Plan', exact: false }).first()).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Piloter dans le jeu' }).click()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toHaveCount(0)
  await autre.evaluate((cle) => localStorage.setItem(cle, 'oui'), SANS_JEU)
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  await autre.evaluate((cle) => localStorage.removeItem(cle), SANS_JEU)
  await expect(page.getByRole('button', { name: 'Piloter dans le jeu' })).toBeVisible()
})
