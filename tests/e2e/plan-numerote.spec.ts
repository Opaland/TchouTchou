import { expect, test, type Page } from '@playwright/test'
import { arriver, passerLePlateau } from './entree'
import { ecrireMemoire } from './memoire'
import { nombreDePages } from './papier'

const HUIT = 'CCDDCDDCDDMCCNGGCGGCGGLL'
const L9 = 'L'.repeat(9)
const C17 = 'C'.repeat(17)
/** Les soixante-huit rails de l'issue 30, près de trois mètres de long. */
const GRAND = `${L9}gggg${C17}gggg${L9}gggg${C17}gggg`

async function ouvrir(page: Page, code: string, etat: object = {}) {
  await arriver(page)
  await ecrireMemoire(page, etat)
  await page.goto('about:blank')
  await page.goto(`/#circuit=${code}&nom=Le%20circuit`)
  await expect(page.getByRole('heading', { name: 'Les pièces à sortir' })).toBeVisible()
}
const enMm = (px: number) => px / (96 / 25.4)

test('la feuille porte les numéros du guide et une échelle ; à l’écran, le plan reste comme avant', async ({ page }) => {
  await ouvrir(page, HUIT)
  // Il ne se calcule qu'à l'impression : la fiche s'ouvre sans l'attendre.
  await expect(page.locator('.plan-imprime')).toHaveCount(0)
  await expect(page.getByRole('img', { name: 'Plan du circuit Le circuit' })).toBeVisible()
  // Le guide annonce le même nombre de pièces que le dernier numéro de la feuille.
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.plan-imprime')).toBeVisible()
  const numeros = await page.locator('.plan-imprime [data-etape]').evaluateAll((l) => l.map((e) => Number(e.getAttribute('data-etape'))))
  await page.emulateMedia({ media: 'screen' })
  await expect(page.locator('.plan-imprime')).toHaveCount(0)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  await expect(page.getByText(new RegExp(`Pièce 1 sur ${Math.max(...numeros)}`)).first()).toBeVisible()
  await page.goBack()
  await page.emulateMedia({ media: 'print' })
  const plan = page.getByRole('img', { name: 'Plan numéroté du circuit Le circuit' })
  await expect(plan).toBeVisible()
  await expect(page.getByRole('img', { name: 'Plan du circuit Le circuit' })).toBeHidden()
  await expect(plan).toContainText(/\d+\u00a0(cm|m) au sol/)
  await expect(page.getByText('Un numéro carré : un appui du pont')).toBeVisible()
  expect(await nombreDePages(page)).toBe(1)
})

test('soixante-huit rails : une feuille pour la liste, une pour le plan numéroté, voie de trois millimètres et rien d’orphelin', async ({ page }) => {
  await ouvrir(page, GRAND)
  expect(await nombreDePages(page)).toBe(2)
  expect(await nombreDePages(page, { format: 'Letter' })).toBe(2)
  await page.setViewportSize({ width: 703, height: 1032 })
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByText('Le plan numéroté, en grand, est sur la feuille suivante.')).toBeVisible()
  const feuille = page.locator('.feuille-plan')
  await expect(feuille.locator('[data-etape]')).toHaveCount(68)
  // Un chiffre d'au moins cinq points, une voie d'au moins trois millimètres : la largeur d'une droite couchée ou debout.
  const chiffres = await feuille.locator('[data-etape] rect').evaluateAll((l) => Math.min(...l.map((e) => e.getBoundingClientRect().height)))
  expect(enMm(chiffres)).toBeGreaterThan(2.2)
  const echelle = await feuille.locator('[data-echelle]').evaluate((g) => g.querySelector('path')!.getBoundingClientRect().width / Number(g.getAttribute('data-echelle')))
  expect(enMm(echelle * 40)).toBeGreaterThan(3)
})

test('avec le tableau de la caisse, ce qui manque n’est imprimé qu’une fois et le plan garde sa place', async ({ page }) => {
  await ouvrir(page, HUIT, { piece: { largeur: 3000, profondeur: 2500, meubles: [] }, inventaire: { 'courbe-grande': 2, 'droite-longue': 1 } })
  const manque = page.getByRole('heading', { name: 'Il manque des pièces dans la caisse' })
  await page.getByRole('checkbox', { name: 'Imprimer aussi ce tableau' }).check()
  await expect(manque).toBeVisible()
  await page.setViewportSize({ width: 703, height: 1032 })
  await page.emulateMedia({ media: 'print' })
  await expect(manque).toBeHidden()
  await expect(page.locator('.compte')).toContainText('manque 10')
  expect(enMm((await page.locator('.plan-imprime').boundingBox())!.height)).toBeGreaterThan(50)
  expect(await nombreDePages(page)).toBe(1)
})

// Ctrl+P prévient la page par le même événement ; le navigateur de test, sans fenêtre, ne sait pas l'essayer.
test('le plan est prêt quand le navigateur met la feuille en page, par le bouton comme pour un PDF', async ({ page }) => {
  await ouvrir(page, HUIT)
  // Ce que la page contient quand elle rend la main au navigateur : cet écouteur, posé le dernier, passe après elle.
  await page.evaluate(() => {
    const vus: number[] = []
    Object.assign(window, { vus })
    window.addEventListener('beforeprint', () => vus.push(document.querySelectorAll('.plan-imprime [data-etape]').length))
  })
  const vus = () => page.evaluate(() => (window as unknown as { vus: number[] }).vus)
  await page.pdf({ format: 'A4' })
  expect(await vus()).toEqual([27])
  await expect(page.locator('.plan-imprime')).toHaveCount(0)
  await page.getByRole('button', { name: 'Imprimer le plan et la liste des pièces' }).click()
  await expect.poll(vus).toEqual([27, 27])
})
