import { arriver, remplirCaisse } from './entree'
import { expect, test, type Page } from '@playwright/test'

/** Un petit téléphone, texte à 200 % : les idées et la fiche ne défilent pas de côté (issues 745 et 734). */

const largeurDePage = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth)

async function ouvrir(page: Page, largeur: number) {
  await page.setViewportSize({ width: largeur, height: 700 })
  await arriver(page)
  await remplirCaisse(page, 1, { 'aiguillage-y': 2, 'aiguillage-y-boutons': 2 })
}

for (const largeur of [320, 390]) {
  test(`à ${largeur} px, les idées et leurs cartes restent dans la largeur`, async ({ page }) => {
    await ouvrir(page, largeur)
    // La page d'accueil, ce sont les idées.
    await page.goto('/')
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    await expect(page.locator('.idee')).toHaveCount(6)
    await expect.poll(() => largeurDePage(page)).toBeLessThanOrEqual(largeur)
    const debordent = await page.locator('.idee').evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth).map((e) => `${e.scrollWidth} pour ${e.clientWidth}`))
    expect(debordent).toEqual([])
  })
}

test('à 320 px, la fiche, ses listes et la vue en relief restent dans la largeur', async ({ page }) => {
  await ouvrir(page, 320)
  await page.goto('/#circuit=LHFGGGGLHFGGGG&nom=Rond')
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  await page.getByRole('button', { name: 'Je ne l’ai pas : Y à un bouton' }).click()
  await expect.poll(() => largeurDePage(page)).toBeLessThanOrEqual(320)
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.getByRole('button', { name: 'Vite' })).toBeVisible()
  await expect.poll(() => largeurDePage(page)).toBeLessThanOrEqual(320)
  // Rien dans la scène ne sort de la scène, et le levier ne couvre ni « Gare » ni les boutons ronds.
  const boites = await page.locator('.scene').evaluate((scene) => {
    const b = (e: Element) => e.getBoundingClientRect()
    const s = b(scene)
    const boutons = [...scene.querySelectorAll('button, .voyage')].filter((e) => e.getClientRects().length > 0)
    const sortis = boutons.filter((e) => b(e).left < s.left || b(e).right > s.right).map((e) => e.textContent || e.getAttribute('aria-label'))
    const levier = b(scene.querySelector('.levier')!)
    const couverts = [...scene.querySelectorAll('.rond, .va-gare, .voyage')]
      .filter((e) => b(e).bottom > levier.top && b(e).top < levier.bottom && b(e).right > levier.left && b(e).left < levier.right)
      .map((e) => e.textContent || e.getAttribute('aria-label'))
    return { sortis, couverts }
  })
  expect(boites).toEqual({ sortis: [], couverts: [] })
})

test('à 320 px, le tableau empilé garde ses rôles et dit chaque nombre', async ({ page }) => {
  await ouvrir(page, 320)
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  const ligne = page.getByRole('row', { name: /Grande courbe/ })
  await expect(ligne.getByRole('cell')).toHaveText(['16', '8', '8'])
  expect(await ligne.getByRole('cell').evaluateAll((l) => l.map((e) => getComputedStyle(e, '::before').content))).toEqual(['"J’ai"', '"Il prend"', '"Il reste"'])
})

test('à 320 px, « Mes rails » reste dans la largeur et le menu répond', async ({ page }) => {
  await ouvrir(page, 320)
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
  await expect.poll(() => largeurDePage(page)).toBeLessThanOrEqual(320)
  // Chaque compteur tient dans sa ligne, et ses deux boutons restent assez grands pour un doigt.
  const compteurs = await page.locator('.piece, .vehicule').evaluateAll((l) =>
    l.filter((e) => e.scrollWidth > e.clientWidth || [...e.querySelectorAll('button')].some((b) => Math.min(b.offsetWidth, b.offsetHeight) < 44)).map((e) => e.textContent),
  )
  expect(compteurs).toEqual([])
  await page.locator('nav.train button', { hasText: 'Idées' }).click({ timeout: 5000 })
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
})
