import { expect, test, type Page } from '@playwright/test'
import { arriver } from './entree'
import { franchirLaPorte, ouvrirReglages } from './porte'

/** L'appareil refuse toute écriture de la sauvegarde, comme quand sa mémoire est pleine. */
const boucher = (page: Page) =>
  page.addInitScript(() => {
    const ecrire = Storage.prototype.setItem
    Storage.prototype.setItem = function (cle, valeur) {
      if (cle === 'tchoutchou-v1') throw new DOMException('plein', 'QuotaExceededError')
      ecrire.call(this, cle, valeur)
    }
  })

const phrase = (page: Page) => page.getByRole('alert').filter({ hasText: 'n’enregistre pas' })

test('mémoire pleine : une phrase le dit une fois, et mène à « Enregistrer une copie »', async ({ page }) => {
  await boucher(page)
  await arriver(page)
  const courbes = page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' })
  await courbes.click()
  await expect(phrase(page)).toContainText('Enregistrer une copie')
  await expect(phrase(page)).toBeInViewport({ ratio: 1 })
  await phrase(page).getByRole('button', { name: 'Compris' }).click()
  await courbes.click()
  await expect(page.getByLabel('Nombre de pièces : Grande courbe')).toHaveValue('2')
  await expect(phrase(page)).toHaveCount(0)
})

test('le bouton de la phrase mène aux Réglages', async ({ page }) => {
  await boucher(page)
  await arriver(page)
  await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  await phrase(page).getByRole('button', { name: 'Aller aux Réglages' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible()
  // La phrase parle de la copie : c'est là qu'on arrive.
  await franchirLaPorte(page)
  await expect(page.getByRole('heading', { name: 'Une copie de secours' })).toBeFocused()
  await expect(page.getByRole('button', { name: /Enregistrer une copie/ })).toBeInViewport()
})

test('déjà dans Réglages, le bouton de la phrase mène quand même à la copie de secours (issue 1046)', async ({ page }) => {
  await boucher(page)
  await arriver(page)
  await ouvrirReglages(page)
  const aller = phrase(page).getByRole('button', { name: 'Aller aux Réglages' })
  await aller.click()
  await expect(page.getByRole('heading', { name: 'Une copie de secours' })).toBeFocused()
  await expect(page.getByRole('button', { name: /Enregistrer une copie/ })).toBeInViewport()
})

test('quand l’appareil enregistre, rien n’est dit', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  await expect(page.getByLabel('Nombre de pièces : Grande courbe')).toHaveValue('1')
  await expect(phrase(page)).toHaveCount(0)
})

test('au clavier, « Compris » ramène là où l’on en était (issue 609)', async ({ page }) => {
  await boucher(page)
  await arriver(page)
  const courbes = page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' })
  await courbes.focus()
  await page.keyboard.press('Enter')
  await phrase(page).getByRole('button', { name: 'Compris' }).focus()
  await page.keyboard.press('Enter')
  await expect(phrase(page)).toHaveCount(0)
  await expect(courbes).toBeFocused()
})

test('en 320 px, la phrase laisse voir plus de la moitié de l’écran (issue 612)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await boucher(page)
  await arriver(page)
  await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  await expect(phrase(page)).toBeInViewport({ ratio: 1 })
  const boite = (await phrase(page).boundingBox())!
  expect(boite.height).toBeLessThanOrEqual(568 * 0.4)
  for (const b of await phrase(page).getByRole('button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44)
})
