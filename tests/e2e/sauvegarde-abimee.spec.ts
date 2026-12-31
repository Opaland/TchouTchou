import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { arriver, deuxAppuis, recharger } from './entree'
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
  await expect(page.getByRole('heading', { name: 'Une copie de secours' })).toBeInViewport()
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

test('des étoiles et des airs abîmés sont mis de côté avant d’être remplacés, et Réglages les rend', async ({ page }) => {
  const jeu = '{"courant":"panda","etoiles":{"panda":{"depart":'
  const train = '{"mesAirs":[[1'
  await page.goto('/')
  await page.evaluate(([j, t]) => {
    localStorage.setItem('tchoutchou-jeu-joueurs-v1', j!)
    localStorage.setItem('tchoutchou-train-v1', t!)
  }, [jeu, train])
  await page.reload()
  // Un enfant choisit son animal, un parent touche un réglage : les deux places sont réécrites.
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await page.getByRole('group', { name: 'Qui joue ?' }).getByRole('button', { name: 'Grenouille' }).click()
  await page.getByRole('button', { name: 'Retour' }).click()
  await ouvrirReglages(page)
  await page.getByRole('checkbox', { name: 'La locomotive à vapeur fume' }).click()
  await page.reload()
  await page.locator('h1').first().waitFor()
  await expect(page.getByRole('status').filter({ hasText: 'mise de côté' })).toBeVisible()
  await ouvrirReglages(page)
  for (const [bouton, fichier, texte] of [
    ['Enregistrer les étoiles abîmées', 'tchoutchou-etoiles-abimees.txt', jeu],
    ['Enregistrer les réglages du train abîmés', 'tchoutchou-train-abime.txt', train],
  ] as const) {
    const attente = page.waitForEvent('download')
    await page.getByRole('button', { name: bouton }).click()
    const rendu = await attente
    expect(rendu.suggestedFilename()).toBe(fichier)
    expect(await readFile(await rendu.path(), 'utf8')).toBe(texte)
  }
})

test('les sauvegardes abîmées s’effacent en deux appuis, se remettent, et l’avis revient pour une nouvelle', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('tchoutchou-v1', '{abime'))
  await page.reload()
  await page.getByRole('status').filter({ hasText: 'mise de côté' }).getByRole('button', { name: 'Voir dans les Réglages' }).click()
  await franchirLaPorte(page)
  const copie = page.getByRole('button', { name: 'Enregistrer la sauvegarde abîmée' })
  const effacer = page.getByRole('button', { name: 'Effacer la sauvegarde abîmée' })
  await effacer.click()
  // Un seul appui ne fait rien.
  await expect(copie).toBeVisible()
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Oui, effacer' }).click()
  await expect(copie).toHaveCount(0)
  await expect(page.locator('.retour-copie')).toContainText('effacée')
  await page.getByRole('button', { name: 'Annuler l’effacement' }).click()
  await expect(copie).toBeVisible()
  await page.waitForTimeout(500)
  await deuxAppuis(effacer)
  await expect(copie).toHaveCount(0)
  await page.reload()
  await page.locator('h1').first().waitFor()
  await expect(page.getByRole('status').filter({ hasText: 'mise de côté' })).toHaveCount(0)
  await page.evaluate(() => localStorage.setItem('tchoutchou-v1', '{autre'))
  await page.reload()
  await expect(page.getByRole('status').filter({ hasText: 'mise de côté' })).toBeVisible()
})

test('la sauvegarde mise de côté se reprend : ce qui se lit s’ajoute, rien n’est retiré, et cela s’annule', async ({ page }) => {
  // Coupée en route, au milieu d’un second circuit.
  const rond = JSON.stringify({ circuit: { id: 'rond', nom: 'Mon rond', elements: Array(8).fill({ piece: 'courbe-grande', sens: 1 }) }, ajoute: 1 })
  const abime = `{"state":{"inventaire":{"droite-longue":12,"courbe-grande":16},"favoris":[${rond},{"circuit":{"id":"b","nom":"B","elements":[{"pie`
  await page.goto('/')
  await page.evaluate((t) => localStorage.setItem('tchoutchou-v1', t), abime)
  await recharger(page)
  await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  await ouvrirReglages(page)
  const attente = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Enregistrer la sauvegarde abîmée' }).click()
  const fichier = await attente
  const choix = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Reprendre une copie' }).click()
  const selecteur = await choix
  // Sur un téléphone, un fichier .txt grisé ne se choisit pas.
  expect(await selecteur.element().getAttribute('accept')).toContain('.txt')
  await selecteur.setFiles({ name: fichier.suggestedFilename(), mimeType: 'text/plain', buffer: await readFile(await fichier.path()) })
  const question = page.getByRole('group', { name: 'Reprendre cette sauvegarde abîmée ?' })
  await expect(question).toContainText('Sans rien retirer de cet appareil, elle y ajoutera : 27 rails et 1 circuit gardé.')
  await question.getByRole('button', { name: 'Ajouter ce qui a été relu' }).click()
  await expect(page.locator('.retour-copie')).toContainText('C’est ajouté')
  const caisse = () => page.evaluate(() => (JSON.parse(localStorage.getItem('tchoutchou-v1')!) as { state: { inventaire: object } }).state.inventaire)
  expect(await caisse()).toEqual({ 'courbe-grande': 16, 'droite-longue': 12 })
  await page.getByRole('button', { name: 'Annuler cet ajout' }).click()
  expect(await caisse()).toEqual({ 'courbe-grande': 1 })
})
