import { expect, test } from '@playwright/test'

// La réalité augmentée ne tourne pas ici : on fait croire au navigateur qu'il sait la faire. Une fois la caméra accordée,
// la carte graphique n'est jamais prête pour elle : l'écran reste donc à « je cherche le sol ».
test('sol introuvable : le conseil se compte à partir de la caméra ouverte, et un bouton ramène au circuit', async ({ page }) => {
  await page.addInitScript(() => {
    for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) Object.assign(C.prototype, { makeXRCompatible: () => new Promise(() => undefined) })
  })
  await page.clock.install()
  await ouvrirLaCamera(page)
  // Le téléphone demande encore la permission : ce temps-là ne compte pas (issue 826).
  await expect(page.getByText('La caméra s’ouvre.')).toBeVisible()
  await page.clock.fastForward(16_000)
  await expect(page.getByText('La caméra s’ouvre.')).toBeVisible()
  await page.evaluate(() => (window as unknown as { accorder: () => void }).accorder())
  await expect(page.getByText('Je cherche le sol.')).toBeVisible()
  await expect(page.getByText('bien éclairé')).toHaveCount(0)
  await page.clock.fastForward(16_000)
  await expect(page.getByText('bien éclairé')).toBeVisible()
  await page.getByRole('button', { name: 'Quitter la caméra' }).click()
  await expect(page.getByRole('button', { name: 'Voir dans ma pièce' })).toBeVisible()
  await expect(page.getByText('bien éclairé')).toHaveCount(0)
})

/** La demande de caméra reste en attente jusqu'à ce que le test l'accorde. */
async function ouvrirLaCamera(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    const fenetre = window as unknown as { accorder?: () => void; fermee?: boolean }
    Object.defineProperty(navigator, 'xr', {
      configurable: true,
      value: {
        isSessionSupported: async () => true,
        requestSession: () =>
          new Promise((oui) => {
            fenetre.accorder = () => oui({ end: async () => void (fenetre.fermee = true), addEventListener: () => undefined })
          }),
      },
    })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Voir le train rouler' }).click()
  await page.getByRole('button', { name: 'Voir dans ma pièce' }).click()
}

test('quitter avant que la caméra s’ouvre : accordée ensuite, elle se referme aussitôt', async ({ page }) => {
  await ouvrirLaCamera(page)
  await page.getByRole('button', { name: 'Quitter la caméra' }).click()
  await page.evaluate(() => (window as unknown as { accorder: () => void }).accorder())
  await expect.poll(() => page.evaluate(() => (window as unknown as { fermee?: boolean }).fermee)).toBe(true)
  await expect(page.getByText('La caméra n’a pas pu démarrer')).toHaveCount(0)
})

test('sur un écran étroit, la consigne de la caméra reste lisible', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.addInitScript(() => {
    for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) Object.assign(C.prototype, { makeXRCompatible: () => new Promise(() => undefined) })
  })
  await ouvrirLaCamera(page)
  await expect(page.getByText('La caméra s’ouvre.')).toBeVisible()
  await page.evaluate(() => (window as unknown as { accorder: () => void }).accorder())
  await expect(page.getByText('Je cherche le sol.')).toBeVisible()
})

test('changer de vue pendant que la caméra s’ouvre : accordée ensuite, elle se referme aussitôt', async ({ page }) => {
  await ouvrirLaCamera(page)
  await page.getByRole('button', { name: 'Plan', exact: true }).click()
  await expect(page.locator('canvas')).toHaveCount(0)
  await page.evaluate(() => (window as unknown as { accorder: () => void }).accorder())
  await expect.poll(() => page.evaluate(() => (window as unknown as { fermee?: boolean }).fermee)).toBe(true)
})
