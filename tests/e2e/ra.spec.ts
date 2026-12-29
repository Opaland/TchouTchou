import { expect, test } from '@playwright/test'

// La réalité augmentée ne tourne pas ici : on fait croire au navigateur qu'il sait la faire, et la
// session demandée n'arrive jamais. L'écran reste donc à « je cherche le sol ».
test('sol introuvable : le conseil arrive, et un bouton ramène au circuit', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'xr', {
      configurable: true,
      value: { isSessionSupported: async () => true, requestSession: () => new Promise(() => undefined) },
    })
  })
  await page.clock.install()
  await page.goto('/')
  await page.getByRole('button', { name: 'Voir le train rouler' }).click()
  await page.getByRole('button', { name: 'Voir dans ma pièce' }).click()
  await expect(page.getByText('Je cherche le sol.')).toBeVisible()
  await expect(page.getByText('bien éclairé')).toHaveCount(0)
  await page.clock.fastForward(16_000)
  await expect(page.getByText('bien éclairé')).toBeVisible()
  await page.getByRole('button', { name: 'Quitter la caméra' }).click()
  await expect(page.getByRole('button', { name: 'Voir dans ma pièce' })).toBeVisible()
  await expect(page.getByText('bien éclairé')).toHaveCount(0)
})
