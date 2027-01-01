import { expect, test, type Page } from '@playwright/test'
import { semerAuPremierChargement } from './memoire'

async function ouvrir(page: Page, inventaire: Record<string, number> = { 'courbe-grande': 12, 'droite-longue': 4, tunnel: 1 }) {
  await semerAuPremierChargement(page, { inventaire })
  await page.goto('/')
  await page.getByRole('button', { name: 'Des défis' }).click()
  await page.getByRole('button', { name: 'Casse-tête' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Casse-tête' })).toBeVisible()
}
const rails = (page: Page) => page.getByRole('group', { name: 'Poser un rail' }).getByRole('button')
const consigne = (page: Page) => page.locator('.casse-tete [role="status"]')
const restants = async (page: Page) => {
  const noms = await rails(page).evaluateAll((b) => b.map((x) => x.getAttribute('aria-label')!))
  // Les deux sens d'une courbe partagent les mêmes rails : on ne les compte qu'une fois.
  return [...new Map(noms.map((n) => [n.replace(/ à (gauche|droite)/, ''), Number(n.split(' ').at(-1))])).values()].reduce((a, b) => a + b, 0)
}

test('casse-tête : quatre rails comptés, un indice à la fois, jusqu’à la boucle fermée', async ({ page }) => {
  await ouvrir(page)
  await page.getByRole('button', { name: '4 rails à trouver' }).click()
  expect(await restants(page)).toBe(4)
  // Un dessin par rail à prendre dans la caisse : ni plus, ni moins.
  await expect(page.locator('.casse-tete-pile .picto')).toHaveCount(4)
  await expect(page.locator('.casse-tete .indice')).toHaveCount(0)
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: 'Un indice' }).click()
    await expect(page.locator('.casse-tete .indice')).toHaveCount(1)
    await page.locator('.casse-tete .indice').click()
    await expect(page.locator('.casse-tete .indice')).toHaveCount(0)
  }
  await expect(consigne(page)).toContainText('La boucle est fermée.')
  await page.getByRole('button', { name: 'Un autre' }).click()
  expect(await restants(page)).toBe(4)
})

test('casse-tête : un rail se retire, et le « retour » remonte d’un écran à la fois', async ({ page }) => {
  await ouvrir(page)
  await page.getByRole('button', { name: '8 rails à trouver' }).click()
  const premier = rails(page).and(page.locator(':not([aria-disabled="true"])')).first()
  await premier.click()
  expect(await restants(page)).toBe(7)
  await page.getByRole('button', { name: 'Retirer' }).click()
  expect(await restants(page)).toBe(8)
  // Sur un petit écran, rien ne déborde sur le côté.
  await page.setViewportSize({ width: 320, height: 640 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  for (const bouton of await rails(page).all()) expect((await bouton.boundingBox())!.height).toBeGreaterThanOrEqual(64)
  await page.goBack()
  await expect(page.getByRole('button', { name: '8 rails à trouver' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Les défis' })).toBeVisible()
})

test('casse-tête : trop peu de courbes, on le dit', async ({ page }) => {
  await ouvrir(page, { 'droite-longue': 3 })
  await expect(consigne(page)).toContainText('il faut plus de courbes')
  await expect(page.getByRole('button', { name: '4 rails à trouver' })).toBeDisabled()
})
