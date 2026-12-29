import { expect, test } from '@playwright/test'
import { arriver } from './entree'
import { ouvrirReglages } from './porte'

/** Une clé inventée, au format attendu : elle n'ouvre rien. */
const CLE_FAUSSE = 'sk-ant-essai-0000000000000000'

test('une mesure tapée sans enregistrer se retrouve en revenant, et l’écran dit qu’elle ne compte pas encore', async ({ page }) => {
  await arriver(page)
  await ouvrirReglages(page)
  const champ = page.getByLabel(/Droite longue/)
  await champ.press('ControlOrMeta+a')
  await champ.pressSequentially('14,5')
  await expect(page.getByText('Mesures pas encore enregistrées.')).toBeVisible()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await ouvrirReglages(page)
  await expect(champ).toHaveValue('14,5')
  await expect(page.getByText('Mesures pas encore enregistrées.')).toBeVisible()
  // Rien n'est écrit : un rechargement rend les mesures enregistrées.
  await page.reload()
  await ouvrirReglages(page)
  await expect(champ).toHaveValue('20,5')
  await expect(page.getByText('Mesures pas encore enregistrées.')).toHaveCount(0)
})

test('les mesures d’origine effacent la saisie en attente', async ({ page }) => {
  await arriver(page)
  await ouvrirReglages(page)
  await page.getByLabel(/Droite longue/).fill('14,5')
  await page.getByRole('button', { name: 'Remettre les mesures d’origine' }).click()
  await expect(page.getByLabel(/Droite longue/)).toHaveValue('20,5')
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await ouvrirReglages(page)
  await expect(page.getByLabel(/Droite longue/)).toHaveValue('20,5')
})

test('une clé collée sans enregistrer se retrouve, sans être écrite sur l’appareil', async ({ page }) => {
  await arriver(page)
  await ouvrirReglages(page)
  await page.getByLabel('Clé Anthropic').pressSequentially(CLE_FAUSSE)
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await ouvrirReglages(page)
  await expect(page.getByLabel('Clé Anthropic')).toHaveValue(CLE_FAUSSE)
  await expect(page.getByText('Pas encore enregistrée.')).toBeVisible()
  const ecrit = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }))
  expect(ecrit).not.toContain('sk-ant-')
})

test('une clé retrouvée garde aussi le choix de ne pas l’écrire sur l’appareil', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('tchoutchou-cle', 'sk-ant-ancienne-000000000000'))
  await arriver(page)
  await ouvrirReglages(page)
  const seSouvenir = page.getByLabel('Se souvenir de la clé sur cet appareil')
  await expect(seSouvenir).toBeChecked()
  await seSouvenir.uncheck()
  await page.getByLabel('Clé Anthropic').pressSequentially(CLE_FAUSSE)
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await ouvrirReglages(page)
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

test('deux fenêtres : enregistrer une mesure ne remet pas l’ancienne valeur d’une autre', async ({ context }) => {
  const a = await context.newPage()
  await arriver(a)
  await ouvrirReglages(a)
  const longue = a.getByLabel(/Droite longue/)
  await longue.press('ControlOrMeta+a')
  await longue.pressSequentially('20,7')

  const b = await context.newPage()
  await arriver(b)
  await ouvrirReglages(b)
  const courte = b.getByLabel(/Droite courte/)
  await courte.press('ControlOrMeta+a')
  await courte.pressSequentially('14,8')
  await b.getByRole('button', { name: 'Enregistrer mes mesures' }).click()
  await expect(b.getByText(/Mesures enregistrées/)).toBeVisible()

  // La première fenêtre suit la mesure venue de l'autre, et garde celle qu'on y tape.
  await a.bringToFront()
  await expect(a.getByLabel(/Droite courte/)).toHaveValue('14,8')
  await expect(longue).toHaveValue('20,7')
  // Personne ne passe d'une fenêtre à l'autre en moins d'une demi-seconde : en deçà, elles se croient simultanées.
  await a.waitForTimeout(600)
  await a.getByRole('button', { name: 'Enregistrer mes mesures' }).click()
  await expect(a.getByText(/Mesures enregistrées/)).toBeVisible()
  await a.reload()
  await ouvrirReglages(a)
  await expect(a.getByLabel(/Droite courte/)).toHaveValue('14,8')
  await expect(a.getByLabel(/Droite longue/)).toHaveValue('20,7')
})

test('une mesure refusée revient avec la raison du refus, qui part dès qu’on la corrige', async ({ page }) => {
  await arriver(page)
  await ouvrirReglages(page)
  const champ = page.getByLabel(/Droite longue/)
  await champ.press('ControlOrMeta+a')
  await champ.pressSequentially('900')
  await page.getByRole('button', { name: 'Enregistrer mes mesures' }).click()
  const refus = page.locator('.mesures .avis.alerte')
  await expect(champ).toBeFocused()
  await expect(refus).toContainText('Rien n’a été changé.')
  const texte = (await refus.textContent())!
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await ouvrirReglages(page)
  await expect(champ).toHaveValue('900')
  await expect(refus).toHaveText(texte)
  // Lue sans défiler : au-dessus du menu, pas dessous.
  const bas = (await refus.boundingBox())!
  expect(bas.y + bas.height).toBeLessThanOrEqual((await page.locator('nav.train').boundingBox())!.y)
  await expect(champ).toHaveAccessibleDescription(texte)
  await expect(champ).toHaveAttribute('aria-invalid', 'true')
  await champ.press('End')
  await champ.press('Backspace')
  await expect(champ).toHaveValue('90')
  await expect(refus).toHaveCount(0)
  await expect(champ).toHaveAttribute('aria-invalid', 'false')
})

test('une raison de refus que l’autre fenêtre a rendue fausse s’efface', async ({ context }) => {
  const a = await context.newPage()
  await arriver(a)
  await ouvrirReglages(a)
  const longue = a.getByLabel(/Droite longue/)
  await longue.press('ControlOrMeta+a')
  await longue.pressSequentially('13')
  await longue.press('Enter')
  await expect(a.locator('.mesures .avis.alerte')).toContainText('plus petite que la droite longue')
  const b = await context.newPage()
  await arriver(b)
  await ouvrirReglages(b)
  const courte = b.getByLabel(/Droite courte/)
  await courte.press('ControlOrMeta+a')
  await courte.pressSequentially('9')
  await courte.press('Enter')
  await expect(b.getByText(/Mesures enregistrées/)).toBeVisible()
  await a.bringToFront()
  await expect(a.getByLabel(/Droite courte/)).toHaveValue('9')
  await expect(a.locator('.mesures .avis.alerte')).toHaveCount(0)
  await expect(a.getByText('Mesures pas encore enregistrées.')).toBeVisible()
})

test('un demi-millimètre mesuré reste, même quand on enregistre ensuite une autre mesure', async ({ page }) => {
  await arriver(page)
  await ouvrirReglages(page)
  const longue = page.getByLabel(/Droite longue/)
  await longue.press('ControlOrMeta+a')
  await longue.pressSequentially('20,55')
  await longue.press('Enter')
  await expect(page.getByText(/Mesures enregistrées/)).toBeInViewport()
  await expect(longue).toHaveValue('20,55')
  const courte = page.getByLabel(/Droite courte/)
  await courte.press('ControlOrMeta+a')
  await courte.pressSequentially('14,8')
  await courte.press('Enter')
  await expect(page.getByText(/Mesures enregistrées/)).toBeVisible()
  const cotes = await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.cotes)
  expect([cotes.droiteLongue, cotes.droiteCourte]).toEqual([205.5, 148])
})
