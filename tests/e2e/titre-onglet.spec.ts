import { expect, test } from '@playwright/test'
import { semerAuPremierChargement } from './memoire'

/** L'onglet du navigateur dit aussi qu'on décore, ou qu'on regarde l'image du circuit (issue 1043). */

const G = { piece: 'courbe-grande', sens: 1 }
const ROND = { id: 'a', nom: 'Le rond', elements: Array(8).fill(G) }

test('le titre de la page dit « Décorer » et l’image du circuit, puis de nouveau la fiche', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: { 'courbe-grande': 8 }, favoris: [{ circuit: ROND, ajoute: 1 }] })
  await page.goto('/')
  await page.getByRole('button', { name: 'Mes circuits', exact: true }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le rond' }).click()
  await expect(page).toHaveTitle('Le rond · TchouTchou')
  await page.getByRole('button', { name: 'Décorer' }).click()
  await expect(page).toHaveTitle('Décorer : Le rond · TchouTchou')
  await page.goBack()
  await expect(page).toHaveTitle('Le rond · TchouTchou')
  await page.getByRole('button', { name: 'Image et coloriage' }).click()
  await expect(page).toHaveTitle('Image : Le rond · TchouTchou')
  await page.goBack()
  await expect(page).toHaveTitle('Le rond · TchouTchou')
})
