import { expect, test, type Page } from '@playwright/test'
import { arriver } from './entree'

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
