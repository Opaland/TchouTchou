import { expect, test } from '@playwright/test'
import { arriver, deuxAppuis, remplirCaisse } from './entree'

test('deux appuis rapprochés sur « Garder » gardent le circuit ; un appui posé, plus tard, le retire', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Idées' }).click()
  const coeur = page.locator('.idee .coeur').first()
  await coeur.dblclick()
  await expect(coeur).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(500)
  await deuxAppuis(coeur)
  await expect(coeur).toHaveAttribute('aria-pressed', 'false')
})

test('sur la fiche aussi, un double appui sur « Garder ce circuit » le garde', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Idées' }).click()
  await page.locator('.idee .apercu').nth(1).click()
  await page.getByRole('button', { name: 'Garder ce circuit' }).dblclick()
  await expect(page.getByRole('button', { name: 'Ne plus garder ce circuit' })).toHaveAttribute('aria-pressed', 'true')
  // Dans « Mes circuits », le double appui ne le retire pas : il faut un second appui posé.
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  const coeur = page.locator('.idee .coeur')
  await coeur.dblclick()
  await expect(coeur).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(500)
  await coeur.click()
  await expect(coeur).toHaveAttribute('aria-pressed', 'false')
})

test('un coffret martelé n’est ajouté qu’une fois ; un appui posé, plus tard, en ajoute un second', async ({ page }) => {
  await arriver(page)
  const courbes = page.getByLabel('Nombre de pièces : Grande courbe')
  const coffret = page.getByRole('button', { name: /Ajouter Lillabo 50/ })
  // Cinq appuis du même doigt, sans quitter le bouton des yeux ni de la main.
  await coffret.click({ clickCount: 5, delay: 20 })
  await expect(courbes).toHaveValue('10')
  await page.waitForTimeout(500)
  // Deux coffrets différents l'un après l'autre comptent tous les deux, même vite.
  await coffret.click()
  await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).click()
  await expect(page.getByRole('button', { name: 'Annuler ce changement (3)' })).toBeVisible()
  // Au clavier, chaque appui est voulu.
  await coffret.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Annuler ce changement (5)' })).toBeVisible()
})
