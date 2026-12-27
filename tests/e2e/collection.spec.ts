import { expect, test, type Page } from '@playwright/test'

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
  await page.getByRole('button', { name: 'On l’a monté !' }).click()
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

test('il manque des rails : la planche dit lesquels, et se feuillette quand même', async ({ page }) => {
  await ouvrir(page, { 'courbe-grande': 10, 'droite-longue': 2 })
  await expect(page.getByText(/Pour les faire tous, il te manque 2\sgrandes courbes\./)).toBeVisible()
  await expect(page.getByText(/il te manque 2\sgrandes courbes et 2\sdroites longues/)).toBeVisible()
  await expect(page.locator('.vignette-collection')).toHaveCount(34)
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
