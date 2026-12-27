import { expect, test } from '@playwright/test'
import { arriver, remplirCaisse } from './entree'

test('deux appuis rapprochés sur « Garder » gardent le circuit ; un appui posé, plus tard, le retire', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Idées' }).click()
  const coeur = page.locator('.idee .coeur').first()
  await coeur.dblclick()
  await expect(coeur).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(500)
  await coeur.click()
  await expect(coeur).toHaveAttribute('aria-pressed', 'false')
})

test('sur la fiche aussi, un double appui sur « Garder ce circuit » le garde', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Idées' }).click()
  await page.locator('.idee .apercu').nth(1).click()
  await page.getByRole('button', { name: 'Garder ce circuit' }).dblclick()
  await expect(page.getByRole('button', { name: 'Ne plus garder ce circuit' })).toHaveAttribute('aria-pressed', 'true')
  // Dans « Mes circuits », le double appui le retire, sans le remettre aussitôt.
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  const coeur = page.locator('.idee .coeur')
  await coeur.dblclick()
  await expect(coeur).toHaveAttribute('aria-pressed', 'false')
})
