import { expect, test, type Page } from '@playwright/test'
import { deuxAppuis } from './entree'

async function ouvrir(page: Page, inventaire: Record<string, number>) {
  await page.addInitScript((i) => {
    if (sessionStorage.getItem('deja')) return
    sessionStorage.setItem('deja', '1')
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: i }, version: 0 }))
  }, inventaire)
  await page.goto('/')
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ma collection' }).click()
}

test('la collection montre les 34 circuits, et une étoile s’allume quand on en monte un', async ({ page }) => {
  await ouvrir(page, { 'courbe-grande': 12, 'droite-longue': 4 })
  await expect(page.getByRole('heading', { level: 1, name: 'Ma collection' })).toBeFocused()
  await expect(page.locator('.vignette-collection')).toHaveCount(34)
  await expect(page.getByText(/Il existe 7 circuits à plat/)).toBeVisible()
  await expect(page.locator('.vignette-collection.faite')).toHaveCount(0)
  await page.getByRole('button', { name: /^Circuit n°\s2,/ }).click()
  await expect(page.getByText(/N°\s2 de ta collection/)).toBeVisible()
  await page.getByRole('button', { name: 'On l’a monté !' }).click()
  // La fête montre l'étoile promise, pas un drapeau.
  await expect(page.getByText(/Ton étoile est allumée/)).toBeVisible()
  await expect(page.locator('.fete .fanion.gagnee')).toBeVisible()
  await page.getByRole('button', { name: 'Retour à la collection' }).click()
  await expect(page.locator('.vignette-collection.faite')).toHaveCount(1)
  await expect(page.getByRole('button', { name: /^Circuit n°\s2, \d+ rails, monté/ })).toBeVisible()
  await expect(page.getByText(/1 sur 7 monté/)).toBeVisible()
  // Le retour du téléphone quitte la planche ; l'étoile est gardée.
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes circuits' })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ma collection' }).click()
  await expect(page.locator('.vignette-collection.faite')).toHaveCount(1)
})

test('au bout du guide, « Voir mon étoile » ramène droit sur la vignette gagnée, même tout en bas', async ({ page }) => {
  await ouvrir(page, { 'courbe-grande': 12, 'droite-longue': 4 })
  const vignette = page.getByRole('button', { name: /^Circuit n°\s28,/ })
  await vignette.click()
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  const posee = page.getByRole('button', { name: 'Pièce posée' })
  while (await posee.isVisible()) {
    await posee.click()
    await page.waitForTimeout(450)
  }
  // « On l'a monté ! » n'obéit pas dans la seconde qui suit la dernière pièce.
  await page.waitForTimeout(650)
  await page.getByRole('button', { name: 'On l’a monté !' }).click()
  await page.waitForTimeout(800)
  await page.getByRole('button', { name: 'Voir mon étoile' }).click()
  await expect(vignette).toHaveClass(/faite vient/)
  await expect(vignette).toBeFocused()
  await expect(vignette).toBeInViewport({ ratio: 1 })
  // Un seul retour du téléphone quitte la planche : le guide et la fiche sont bien refermés.
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes circuits' })).toBeVisible()
})

test('ne plus garder un circuit monté laisse son étoile allumée', async ({ page }) => {
  await ouvrir(page, { 'courbe-grande': 12, 'droite-longue': 2 })
  await page.getByRole('button', { name: /^Circuit n°\s2,/ }).click()
  await page.getByRole('button', { name: 'On l’a monté !' }).click()
  await page.getByRole('button', { name: 'Retour à la collection' }).click()
  await page.getByRole('button', { name: 'Retour', exact: true }).click()
  await deuxAppuis(page.getByRole('button', { name: /^Ne plus garder/ }))
  await page.reload()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ma collection' }).click()
  await expect(page.locator('.vignette-collection.faite')).toHaveCount(1)
})

test('il manque des rails : la planche dit lesquels, et se feuillette quand même', async ({ page }) => {
  await ouvrir(page, { 'courbe-grande': 10, 'droite-longue': 2 })
  await expect(page.getByText(/Pour les faire tous, il te manque 2\sgrandes courbes\./)).toBeVisible()
  await expect(page.getByText(/il te manque 2\sgrandes courbes et 2\sdroites longues/)).toBeVisible()
  await expect(page.locator('.vignette-collection')).toHaveCount(34)
  // Chaque vignette dit ce qui lui manque ; celles qu'on peut faire gardent leur étoile.
  await expect(page.getByRole('button', { name: /^Circuit n°\s1, 8\srails$/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Circuit n°\s7, .*il manque 2\sgrandes courbes$/ })).toBeVisible()
})

for (const largeur of [320, 390, 1280])
  test(`${largeur} px : la planche tient dans l’écran, les vignettes sont assez grandes pour un doigt`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 740 })
    await ouvrir(page, { 'courbe-grande': 12, 'droite-longue': 4 })
    await expect(page.locator('.vignette-collection')).toHaveCount(34)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
    const boite = (await page.locator('.vignette-collection').first().boundingBox())!
    expect(Math.min(boite.width, boite.height)).toBeGreaterThanOrEqual(80)
  })

test('deux sortes de rails manquent : la vignette montre les deux, sans déborder', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('tchoutchou-v1', JSON.stringify({ version: 0, state: { inventaire: { 'courbe-grande': 6, 'droite-longue': 1 }, cotesRevues: true } })))
  await page.goto('/')
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: /collection/i }).first().click()
  const vignettes = page.locator('.vignette-collection')
  await expect(vignettes.nth(1).locator('.trous .picto')).toHaveCount(2)
  for (const largeur of [320, 360, 390, 1280]) {
    await page.setViewportSize({ width: largeur, height: 844 })
    const deborde = await vignettes.evaluateAll((l) => Math.max(...l.map((v) => {
      const bord = v.getBoundingClientRect()
      return Math.max(...[...v.querySelectorAll('.pied, .trous, .trous > *')].map((e) => e.getBoundingClientRect().right - bord.right))
    })))
    expect(deborde, `à ${largeur} de large`).toBeLessThanOrEqual(0)
  }
})
