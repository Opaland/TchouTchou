import { expect, test } from '@playwright/test'

/** La 3D se charge après la fiche : ce qui est sous l'image ne doit pas bouger quand elle arrive (issue 1076). */
for (const [largeur, hauteur] of [[412, 839], [320, 568], [640, 360]] as const) {
  test(`à ${largeur} × ${hauteur}, « On l’a monté ! » ne bouge pas quand la 3D arrive`, async ({ page }) => {
    let livrer = () => {}
    const attente = new Promise<void>((r) => (livrer = r))
    await page.route('**/assets/Vue3D-*.js', async (route) => {
      await attente
      await route.continue()
    })
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.goto('/#circuit=GGGGGGGG&nom=Rond')
    await page.getByRole('button', { name: 'En relief' }).click()
    await expect(page.getByText('On pose les rails…')).toBeVisible()
    const monte = page.getByRole('button', { name: 'On l’a monté !' })
    // Dans la page, pas dans la fenêtre : un défilement ne compte pas.
    const haut = () => monte.evaluate((b) => Math.round(b.getBoundingClientRect().top + window.scrollY))
    const avant = await haut()
    livrer()
    await expect(page.locator('.scene canvas')).toBeVisible({ timeout: 30_000 })
    expect(await haut()).toBe(avant)
  })
}
