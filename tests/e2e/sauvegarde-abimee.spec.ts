import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { arriver, recharger } from './entree'
import { ouvrirReglages } from './porte'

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
