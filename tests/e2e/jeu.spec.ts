import { expect, test, type Page } from '@playwright/test'

interface Etat {
  images: number
  vue: string
  livres: number
  gagnee: boolean
  aiguilles: Record<string, number>
  aiguillages: Record<string, { x: number; y: number }>
  rames: Array<{ id: string; vitesse: number; cran: number; chemin: string[] }>
}

const toile = (page: Page) => page.getByRole('img', { name: 'La table de rails en trois dimensions' })
const etat = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sonde: () => unknown }).sonde()) as Promise<Etat>
const devant = (page: Page, gare: string) => toile(page).evaluate((c, g) => (c as unknown as { devant: () => Record<string, number | null> }).devant()[g], gare)

async function ouvrirLeJeu(page: Page, etoiles?: Record<string, number>) {
  await page.goto('/')
  if (etoiles) {
    await page.evaluate((e) => localStorage.setItem('tchoutchou-jeu-v1', JSON.stringify(e)), etoiles)
    await page.reload()
  }
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Chef de gare' })).toBeVisible()
}

/** Roule vite jusqu'à l'approche de la gare, puis demande l'arrêt : le train vient se ranger tout seul. */
async function arreterA(page: Page, gare: string) {
  await page.getByRole('button', { name: 'Vite' }).click()
  await expect.poll(async () => {
    const d = await devant(page, gare)
    return d !== null && d !== undefined && d > 120 && d < 420
  }, { timeout: 40_000, intervals: [50] }).toBe(true)
  await page.getByRole('button', { name: 'Arrêt' }).click()
  await expect.poll(async () => (await etat(page)).rames[0]!.vitesse, { timeout: 30_000 }).toBe(0)
}

test('le premier niveau se joue jusqu’à la victoire et ouvre le suivant', async ({ page }) => {
  test.setTimeout(150_000)
  await ouvrirLeJeu(page)
  await expect(page.getByRole('button', { name: /^Niveau 2, .*fermé/ })).toBeDisabled()
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  await arreterA(page, 'ville')
  await arreterA(page, 'plage')
  const fini = page.getByRole('dialog', { name: 'Bravo !' })
  await expect(fini).toBeVisible()
  await expect(page.getByTestId('livres')).toHaveText('2/2')
  await fini.getByRole('button', { name: 'Niveau suivant' }).click()
  await expect(page.getByRole('heading', { name: '2. Trois gares' })).toBeVisible()
  await page.getByRole('button', { name: 'Retour' }).click()
  await expect(page.getByRole('button', { name: /^Niveau 2, Trois gares, 0 étoiles/ })).toBeEnabled()
})

test('un aiguillage se bascule au doigt sur la table, au clavier et avec son bouton', async ({ page }) => {
  await ouvrirLeJeu(page, { depart: 1, 'trois-gares': 1, colline: 1 })
  await page.getByRole('button', { name: /^Niveau 4,/ }).click()
  await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(2)
  const point = (await etat(page)).aiguillages['p:avant']!
  const cadre = (await toile(page).boundingBox())!
  await page.mouse.click(cadre.x + point.x, cadre.y + point.y)
  await expect.poll(async () => (await etat(page)).aiguilles['p:avant']).toBe(1)
  await page.keyboard.press('1')
  await expect.poll(async () => (await etat(page)).aiguilles['p:avant']).toBe(0)
  await page.getByRole('button', { name: /^Aiguillage 1 :/ }).click()
  await expect.poll(async () => (await etat(page)).aiguilles['p:avant']).toBe(1)
})

test('trois vues, et les deux trains se choisissent', async ({ page }) => {
  await ouvrirLeJeu(page, { depart: 1, 'trois-gares': 1, colline: 1, aiguillage: 1, 'wagon-oublie': 1, 'deux-boucles': 1, 'train-lent': 1, croisement: 1 })
  await page.getByRole('button', { name: /^Niveau 9,/ }).click()
  for (const [nom, vue] of [['Vue d’en haut', 'suivre'], ['Suivre le train', 'cabine'], ['Dans la cabine', 'table']] as const) {
    await page.getByRole('button', { name: `Changer de vue (${nom})` }).click()
    await expect.poll(async () => (await etat(page)).vue).toBe(vue)
  }
  await page.getByRole('button', { name: 'Train bleu' }).click()
  await page.getByRole('button', { name: 'Doucement' }).click()
  await expect.poll(async () => (await etat(page)).rames.find((r) => r.id === 'bleu')!.vitesse).toBeGreaterThan(20)
  expect((await etat(page)).rames.find((r) => r.id === 'rouge')!.vitesse).toBe(0)
})

test('on pilote le circuit d’une fiche, et « retour » ramène à la fiche', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /^Voir le train rouler/ }).first().click()
  const nom = await page.locator('h1').innerText()
  await page.getByRole('button', { name: 'Piloter dans le jeu' }).click()
  await expect(toile(page)).toBeVisible()
  await page.getByRole('button', { name: 'Vite' }).click()
  await expect.poll(async () => (await etat(page)).rames[0]!.vitesse).toBeGreaterThan(50)
  await page.getByRole('button', { name: 'Un train qui roule tout seul' }).click()
  await expect.poll(async () => (await etat(page)).rames.length).toBe(2)
  await page.goBack()
  await expect(page.locator('h1')).toHaveText(nom)
})

test('les commandes du jeu tiennent à l’écran d’un petit téléphone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrirLeJeu(page, { depart: 1, 'trois-gares': 1, colline: 1, aiguillage: 1, 'wagon-oublie': 1, 'deux-boucles': 1, 'train-lent': 1, croisement: 1, 'deux-trains': 1 })
  await page.getByRole('button', { name: /^Niveau 10,/ }).click()
  for (const nom of ['Arrêt', 'Doucement', 'Vite', 'Changer de sens', 'Klaxon']) await expect(page.getByRole('button', { name: nom, exact: true })).toBeInViewport({ ratio: 1 })
  // Il reste de quoi voir la table.
  expect((await toile(page).boundingBox())!.height).toBeGreaterThan(200)
})

test('au retour du jeu, le menu ne recouvre pas le bas de l’écran', async ({ page }) => {
  await ouvrirLeJeu(page)
  await page.getByRole('button', { name: 'Retour' }).click()
  const menu = page.getByRole('navigation', { name: 'Menu principal' })
  await expect(menu).toBeVisible()
  const haut = (await menu.boundingBox())!.height
  await expect.poll(() => page.locator('main').evaluate((m) => parseFloat(getComputedStyle(m).paddingBottom))).toBeGreaterThanOrEqual(haut)
})
