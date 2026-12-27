import { expect, test } from '@playwright/test'

/** Le tunnel qui porte le pont : le petit train du plan y entre, puis roule par-dessus. */
test('sur le plan, le petit train entre dans le tunnel, puis passe au-dessus', async ({ page }) => {
  await page.goto('/#circuit=LLGGGGGGMNDDDDDD&nom=Le%20papillon')
  const plan = page.locator('.tapis:not(.pour-impression) svg.plan').first()
  await expect(plan.locator('[data-appui="tunnel"] [data-toit]')).toHaveCount(1)
  // L'ordre de peinture : le train du sol, le tunnel, les rampes, le train du haut.
  const ordre = await plan.evaluate((svg) =>
    [...svg.querySelectorAll('[data-couche], [data-appui="tunnel"], path[d^="M-9 -13"]')].map((n) => n.getAttribute('data-couche') ?? n.getAttribute('data-appui') ?? 'rampe'),
  )
  expect([...new Set(ordre)]).toEqual(['bas', 'tunnel', 'rampe', 'haut'])
})
