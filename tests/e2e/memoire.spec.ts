import { expect, test, type Page } from '@playwright/test'
import { arriverAvec } from './entree'
import { ecrireMemoire, semerAChaqueChargement, semerAuPremierChargement } from './memoire'

const droites = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('tchoutchou-v1')!) as { state: { inventaire: Record<string, number> } }).state.inventaire['droite-longue'])
const TROIS = { inventaire: { 'droite-longue': 3 } }
const CINQ = { inventaire: { 'droite-longue': 5 } }

test('des données semées au premier chargement ne reviennent pas au rechargement', async ({ page }) => {
  await semerAuPremierChargement(page, TROIS)
  await page.goto('/')
  expect(await droites(page)).toBe(3)
  await ecrireMemoire(page, CINQ)
  await page.reload()
  expect(await droites(page)).toBe(5)
})

test('des données semées à chaque chargement reviennent au rechargement', async ({ page }) => {
  await semerAChaqueChargement(page, TROIS)
  await page.goto('/')
  await ecrireMemoire(page, CINQ)
  await page.reload()
  expect(await droites(page)).toBe(3)
})

test('arriver avec des données : l’application les a lues, sur « Mes rails »', async ({ page }) => {
  await arriverAvec(page, TROIS)
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
  await expect(page.getByLabel('Nombre de pièces : Droite longue')).toHaveValue('3')
})
