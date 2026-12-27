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
  await expect(page.getByText('Mesures pas encore enregistrées.')).toBeVisible()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Réglages' }).click()
  await expect(champ).toHaveValue('14,5')
  await expect(page.getByText('Mesures pas encore enregistrées.')).toBeVisible()
  // Rien n'est écrit : un rechargement rend les mesures enregistrées.
  await page.reload()
  await page.getByRole('button', { name: 'Réglages' }).click()
  await expect(champ).toHaveValue('21,6')
  await expect(page.getByText('Mesures pas encore enregistrées.')).toHaveCount(0)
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
  await expect(page.getByText('Pas encore enregistrée.')).toBeVisible()
  const ecrit = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }))
  expect(ecrit).not.toContain('sk-ant-')
})

test('une clé retrouvée garde aussi le choix de ne pas l’écrire sur l’appareil', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('tchoutchou-cle', 'sk-ant-ancienne-000000000000'))
  await arriver(page)
  await page.getByRole('button', { name: 'Réglages' }).click()
  const seSouvenir = page.getByLabel('Se souvenir de la clé sur cet appareil')
  await expect(seSouvenir).toBeChecked()
  await seSouvenir.uncheck()
  await page.getByLabel('Clé Anthropic').pressSequentially(CLE_FAUSSE)
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Réglages' }).click()
  await expect(seSouvenir).not.toBeChecked()
  await page.getByLabel('Clé Anthropic').press('Enter')
  await expect(page.getByText(/gardée en mémoire jusqu’à la fermeture/)).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('tchoutchou-cle'))).toBeNull()
  // Une autre clé tapée ensuite n'est plus annoncée comme gardée, et le dit sous les yeux.
  await page.getByLabel('Clé Anthropic').pressSequentially('sk')
  await expect(page.getByText(/gardée en mémoire jusqu’à la fermeture/)).toHaveCount(0)
  const ligne = (await page.getByText('Pas encore enregistrée.').boundingBox())!
  const champ = (await page.getByLabel('Clé Anthropic').boundingBox())!
  expect(ligne.y - champ.y - champ.height).toBeLessThan(90)
})
