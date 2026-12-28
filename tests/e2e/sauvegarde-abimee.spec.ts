import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { arriver, recharger } from './entree'
import { franchirLaPorte, ouvrirReglages } from './porte'

test('une sauvegarde abîmée est mise de côté, et Réglages la rend dans un fichier', async ({ page }) => {
  const abime = '{"state":{"inventaire":{"droite-longue":12'
  await arriver(page)
  await page.evaluate((t) => localStorage.setItem('tchoutchou-v1', t), abime)
  await recharger(page)
  await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  await ouvrirReglages(page)
  const attente = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Enregistrer la sauvegarde abîmée' }).click()
  const fichier = await attente
  expect(fichier.suggestedFilename()).toBe('tchoutchou-sauvegarde-abimee.txt')
  expect(await readFile(await fichier.path(), 'utf8')).toBe(abime)
  await expect(page.locator('.retour-copie')).toContainText('part avec vos téléchargements')
})

test('sans sauvegarde abîmée, Réglages n’en parle pas', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  await recharger(page)
  await ouvrirReglages(page)
  await expect(page.getByRole('button', { name: 'Enregistrer la sauvegarde abîmée' })).toHaveCount(0)
})

test('un avis le dit dès l’ouverture, mène aux Réglages, et ne revient pas une fois fermé', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('tchoutchou-v1', '{abime'))
  await page.reload()
  const avis = page.getByRole('status').filter({ hasText: 'mise de côté' })
  await expect(avis).toBeInViewport({ ratio: 1 })
  await avis.getByRole('button', { name: 'Voir dans les Réglages' }).click()
  await franchirLaPorte(page)
  await expect(page.getByRole('button', { name: 'Enregistrer la sauvegarde abîmée' })).toBeVisible()
  await page.reload()
  await page.locator('h1').first().waitFor()
  await expect(avis).toHaveCount(0)
})

test('« Fermer » retire l’avis pour de bon', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('tchoutchou-v1', '{abime'))
  await page.reload()
  const avis = page.getByRole('status').filter({ hasText: 'mise de côté' })
  await avis.getByRole('button', { name: 'Fermer' }).click()
  await expect(avis).toHaveCount(0)
  await page.reload()
  await page.locator('h1').first().waitFor()
  await expect(avis).toHaveCount(0)
})
