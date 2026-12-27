import { expect, test, type Page } from '@playwright/test'

/** Le contenu du premier coffret : douze courbes, deux droites, un pont et le tunnel qui le porte. */
const COFFRET_20 = { 'courbe-grande': 12, 'droite-longue': 2, rampe: 2, tunnel: 1 }

async function ouvrir(page: Page, state: Record<string, unknown> = { inventaire: COFFRET_20 }) {
  await page.addInitScript((s) => {
    if (sessionStorage.getItem('deja')) return
    sessionStorage.setItem('deja', '1')
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: s, version: 0 }))
  }, state)
  await page.goto('/')
  await page.getByRole('button', { name: 'Des défis' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Les défis' })).toBeVisible()
}
const relever = (page: Page, titre: string) => page.getByRole('button', { name: new RegExp(`^${titre}.*Relever ce défi$`) })
const poser = async (page: Page, nom: RegExp, fois: number) => {
  for (let i = 0; i < fois; i++) await page.getByRole('group', { name: 'Pièces à poser' }).getByRole('button', { name: nom }).click()
}
const etat = (page: Page) => page.locator('.etat')

test('un défi raté dit ce qui manque ; réussi, il gagne son étoile, gardée après rechargement', async ({ page }) => {
  await ouvrir(page)
  await relever(page, 'Tourne des deux côtés').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Défi\s: Tourne des deux côtés/)
  await poser(page, /^Grande courbe à gauche/, 8)
  await expect(etat(page)).toContainText('Le défi n’est pas encore réussi.')
  await expect(etat(page)).toContainText('Il tourne d’un seul côté.')
  await page.getByRole('button', { name: 'Tout effacer' }).click()
  // Le défi reste : D, cinq G, D, cinq G.
  await page.waitForTimeout(800)
  for (let k = 0; k < 2; k++) {
    await poser(page, /^Grande courbe à droite/, 1)
    await poser(page, /^Grande courbe à gauche/, 5)
  }
  await expect(etat(page)).toContainText('Défi réussi !')
  await page.getByRole('button', { name: 'Retour aux défis' }).click()
  await expect(page.getByText('1 défi réussi sur 5.')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Des défis' }).click()
  await expect(relever(page, 'Tourne des deux côtés, réussi')).toContainText('Réussi !')
})

test('« La solution » ouvre un circuit qui se monte, et revient aux défis', async ({ page }) => {
  await ouvrir(page)
  await page.getByRole('button', { name: /^La solution : Passe sous ton pont$/ }).click()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  await expect(page.getByText('Il manque des pièces')).toHaveCount(0)
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Les défis' })).toBeVisible()
})

test('le bouton « retour » du téléphone remonte d’un écran à la fois : atelier, défis, idées', async ({ page }) => {
  await ouvrir(page)
  await relever(page, 'Fais un pont').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Défi\s: Fais un pont/)
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Les défis' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
})

test('caisse vide : les défis sont ceux du coffret d’essai ; trop peu de rails : on le dit', async ({ page }) => {
  await ouvrir(page, {})
  await expect(page.locator('.defi').first()).toBeVisible()
  await page.getByRole('button', { name: 'Retour' }).click()
  await page.evaluate(() => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: { 'droite-longue': 3 } }, version: 0 })))
  await page.reload()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Des défis' }).click()
  await expect(page.getByText(/Pas de défi pour l’instant/)).toBeVisible()
  await expect(page.locator('.defi')).toHaveCount(0)
})
