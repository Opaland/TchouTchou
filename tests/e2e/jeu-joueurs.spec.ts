import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { franchirLaPorte, ouvrirReglages } from './porte'

async function ouvrirLeJeu(page: Page, etoiles?: Record<string, number>) {
  await page.goto('/')
  // Jeu resté ouvert : l'application recule l'historique au démarrage, et ce recul couperait le rechargement (issue 962).
  await page.waitForFunction(() => !(history.state as { tchou?: number } | null)?.tchou)
  if (etoiles) {
    await page.evaluate((e) => localStorage.setItem('tchoutchou-jeu-v1', JSON.stringify(e)), etoiles)
    await page.reload()
  }
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Chef de gare' })).toBeVisible()
}

const joueur = (page: Page, nom: string) => page.getByRole('group', { name: 'Qui joue ?' }).getByRole('button', { name: nom })

test('chacun ses étoiles : la progression d’avant reste au premier joueur, le choix est gardé', async ({ page }) => {
  await ouvrirLeJeu(page, { depart: 3 })
  await expect(joueur(page, 'Renard')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: /^Niveau 1, .*3 étoiles/ })).toBeVisible()
  await joueur(page, 'Grenouille').click()
  await expect(page.getByRole('button', { name: /^Niveau 1, .*0 étoiles/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Niveau 2, .*fermé/ })).toBeDisabled()
  await page.reload()
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await expect(joueur(page, 'Grenouille')).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  await expect(page.getByRole('img', { name: 'Joueur : Grenouille' })).toBeVisible()
  await page.getByRole('button', { name: 'Retour' }).click()
  await joueur(page, 'Renard').click()
  await expect(page.getByRole('button', { name: /^Niveau 2, .*0 étoiles/ })).toBeEnabled()
})

test('à 320 px, les quatre joueurs tiennent et font au moins 60 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrirLeJeu(page)
  const boutons = page.getByRole('group', { name: 'Qui joue ?' }).getByRole('button')
  await expect(boutons).toHaveCount(4)
  const hauts = new Set<number>()
  for (const bouton of await boutons.all()) {
    const b = (await bouton.boundingBox())!
    hauts.add(Math.round(b.y))
    expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(60)
    expect(b.x + b.width).toBeLessThanOrEqual(321)
  }
  // Une seule rangée : le quatrième ne passe pas à la ligne, seul.
  expect(hauts.size).toBeLessThanOrEqual(2)
  expect(Math.max(...hauts) - Math.min(...hauts)).toBeLessThan(10)
})

test('les étoiles partent dans la copie de secours, et la reprendre les rend', async ({ page }) => {
  await ouvrirLeJeu(page, { depart: 3 })
  await page.getByRole('button', { name: 'Retour' }).click()
  await page.getByRole('button', { name: 'Réglages' }).click()
  await franchirLaPorte(page)
  const [telechargement] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Enregistrer une copie' }).click()])
  const texte = await readFile(await telechargement.path(), 'utf8')
  await page.evaluate(() => localStorage.removeItem('tchoutchou-jeu-v1'))
  await page.getByLabel('Fichier de copie').setInputFiles({ name: 'copie.json', mimeType: 'application/json', buffer: Buffer.from(texte, 'utf8') })
  await expect(page.getByRole('group', { name: 'Reprendre cette copie ?' })).toContainText('seulement des mesures de rails et les étoiles du jeu')
  await page.getByRole('button', { name: 'Remplacer par la copie' }).click()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('tchoutchou-jeu-v1'))).toBe('{"depart":3}')
})

test('à 320 px et texte à 200 %, chaque animal reste dans son bouton', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrirLeJeu(page)
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  // Quatre pixels de marge : la coche du joueur choisi dépasse exprès du coin.
  const coupes = await page.getByRole('group', { name: 'Qui joue ?' }).getByRole('button').evaluateAll((bs) => bs.filter((b) => b.scrollWidth > b.clientWidth + 4).map((b) => b.getAttribute('aria-label')))
  expect(coupes).toEqual([])
})

test('le score se voit pendant la partie, aussi sur un petit téléphone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrirLeJeu(page)
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  const score = page.getByRole('img', { name: 'Score : 3 étoiles sur 3' })
  await expect(score).toBeInViewport({ ratio: 1 })
  // La règle qui cache « arrivés » sur petit écran ne doit pas emporter les étoiles.
  await expect(score).toHaveText('★★★')
  // Les étoiles éteintes sont un `span` : à trois sur trois il est vide, le texte seul ne verrait rien.
  expect(await score.locator('span').evaluate((e) => getComputedStyle(e).display)).not.toBe('none')
  await expect(page.getByRole('button', { name: 'Klaxon' })).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: 'test-results/score-320.png' })
})

test('le tableau compare les joueurs de l’appareil, niveau par niveau', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrirLeJeu(page, { depart: 3, 'trois-gares': 2 })
  await joueur(page, 'Grenouille').click()
  await page.getByText('Scores').click()
  const tableau = page.getByRole('table', { name: 'Les étoiles de chaque joueur' })
  await expect(tableau.getByRole('img', { name: 'Renard : 3 étoiles sur 3' })).toBeVisible()
  await expect(tableau.getByRole('img', { name: 'Grenouille : 0 étoiles sur 3' }).first()).toBeVisible()
  await expect(tableau.getByRole('row', { name: /^Total/ })).toContainText('5 ★')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await tableau.scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'test-results/tableau-320.png' })
})

test('remettre un joueur à zéro : dans Réglages, en deux appuis, sans toucher aux autres', async ({ page }) => {
  await ouvrirLeJeu(page, { depart: 3 })
  await joueur(page, 'Grenouille').click()
  await page.evaluate(() => localStorage.setItem('tchoutchou-jeu-joueurs-v1', JSON.stringify({ courant: 'grenouille', etoiles: { grenouille: { depart: 2 } } })))
  await page.getByRole('button', { name: 'Retour' }).click()
  await ouvrirReglages(page)
  const zero = page.getByRole('button', { name: /Remettre Renard à zéro/ })
  // Deux appuis collés, comme un doigt d'enfant qui tapote : rien n'est effacé.
  await zero.dblclick()
  expect(await page.evaluate(() => localStorage.getItem('tchoutchou-jeu-v1'))).toBe('{"depart":3}')
  await page.waitForTimeout(600)
  await page.getByRole('button', { name: /Oui, effacer 3/ }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Renard repart de zéro' })).toBeVisible()
  await expect(zero).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Remettre Grenouille à zéro \(2/ })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('tchoutchou-jeu-v1'))).toBe('{}')
})

const QUATRE = { courant: 'grenouille', etoiles: { grenouille: { depart: 3 }, panda: { depart: 1 }, poussin: { depart: 2 } } }

for (const taille of [100, 200]) {
  test(`à 320 px, texte à ${taille} %, le tableau des quatre joueurs ne fait pas déborder la page`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto('/')
    await page.evaluate((j) => localStorage.setItem('tchoutchou-jeu-joueurs-v1', JSON.stringify(j)), QUATRE)
    await ouvrirLeJeu(page, { depart: 3 })
    await page.addStyleTag({ content: `html { font-size: ${taille}% !important }` })
    await page.getByText('Scores').click()
    await expect(page.getByRole('table', { name: 'Les étoiles de chaque joueur' }).getByRole('columnheader')).toHaveCount(5)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  })
}

test('au clavier, après la remise à zéro, le foyer reste sur la réponse', async ({ page }) => {
  await ouvrirLeJeu(page, { depart: 3 })
  await page.getByRole('button', { name: 'Retour' }).click()
  await ouvrirReglages(page)
  await page.getByRole('button', { name: /Remettre Renard à zéro/ }).press('Enter')
  await page.getByRole('button', { name: /Oui, effacer 3/ }).press('Enter')
  await expect(page.getByRole('status').filter({ hasText: 'Renard repart de zéro' })).toBeFocused()
})

test('reprendre une copie met à jour les étoiles des Réglages, et l’annuler les retire', async ({ page }) => {
  await ouvrirLeJeu(page)
  await page.getByRole('button', { name: 'Retour' }).click()
  await ouvrirReglages(page)
  const copie = { application: 'tchoutchou', format: 1, date: '2026-01-01T00:00:00.000Z', donnees: { jeu: { renard: { depart: 3 } } } }
  await page.getByLabel('Fichier de copie').setInputFiles({ name: 'copie.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(copie), 'utf8') })
  await page.getByRole('button', { name: 'Remplacer par la copie' }).click()
  await expect(page.getByRole('button', { name: /Remettre Renard à zéro \(3/ })).toBeVisible()
  await page.getByRole('button', { name: 'Annuler ce remplacement' }).click()
  await expect(page.getByRole('button', { name: /Remettre Renard/ })).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('tchoutchou-jeu-v1'))).toBe('{}')
})

test('une touche Entrée tenue enfoncée n’efface rien', async ({ page }) => {
  await ouvrirLeJeu(page, { depart: 3 })
  await page.getByRole('button', { name: 'Retour' }).click()
  await ouvrirReglages(page)
  await page.getByRole('button', { name: /Remettre Renard à zéro/ }).focus()
  // La seconde descente sans relâcher est une répétition, comme le fait le clavier.
  await page.keyboard.down('Enter')
  await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
  await expect(page.getByRole('button', { name: /Oui, effacer 3/ })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('tchoutchou-jeu-v1'))).toBe('{"depart":3}')
})
