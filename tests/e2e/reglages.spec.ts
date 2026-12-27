import { expect, test } from '@playwright/test'
import { arriver } from './entree'

/** Une clé inventée, au format attendu : elle n'ouvre rien. */
const CLE_FAUSSE = 'sk-ant-essai-0000000000000000'

test('une mesure tapée sans enregistrer se retrouve en revenant, et l’écran dit qu’elle ne compte pas encore', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: 'Réglages' }).click()
  const champ = page.getByLabel(/Droite longue/)
  await champ.press('ControlOrMeta+a')
  await champ.pressSequentially('14,5')
  await expect(page.getByText(/les circuits suivent toujours les anciennes mesures/)).toBeVisible()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Réglages' }).click()
  await expect(champ).toHaveValue('14,5')
  await expect(page.getByText(/les circuits suivent toujours les anciennes mesures/)).toBeVisible()
  // Rien n'est écrit : un rechargement rend les mesures enregistrées.
  await page.reload()
  await page.getByRole('button', { name: 'Réglages' }).click()
  await expect(champ).toHaveValue('21,6')
  await expect(page.getByText(/les circuits suivent toujours les anciennes mesures/)).toHaveCount(0)
})

test('les mesures d’origine effacent la saisie en attente', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: 'Réglages' }).click()
  await page.getByLabel(/Droite longue/).fill('14,5')
  await page.getByRole('button', { name: 'Remettre les mesures d’origine' }).click()
  await expect(page.getByLabel(/Droite longue/)).toHaveValue('21,6')
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Réglages' }).click()
  await expect(page.getByLabel(/Droite longue/)).toHaveValue('21,6')
})

test('une clé collée sans enregistrer se retrouve, sans être écrite sur l’appareil', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: 'Réglages' }).click()
  await page.getByLabel('Clé Anthropic').pressSequentially(CLE_FAUSSE)
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Réglages' }).click()
  await expect(page.getByLabel('Clé Anthropic')).toHaveValue(CLE_FAUSSE)
  await expect(page.getByText(/cette clé ne sert pas/)).toBeVisible()
  const ecrit = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }))
  expect(ecrit).not.toContain('sk-ant-')
})
