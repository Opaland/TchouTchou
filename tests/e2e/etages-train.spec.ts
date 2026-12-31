import { expect, test } from '@playwright/test'
import { arriverAvec } from './entree'

// Un train au 1er étage était peint par-dessus la voie du 2e (issue 1062).
const CAISSE = { 'courbe-grande': 16, 'droite-longue': 20, rampe: 12, pilier: 40 }
const DEUX_ETAGES = '/#circuit=MLMLNNGGGGMLMLNNGGGG&nom=Deux'

test('sur le plan animé, le train du 1er étage passe sous la voie du 2e, et celui du 2e par-dessus', async ({ page }) => {
  await arriverAvec(page, { inventaire: CAISSE })
  await page.goto(DEUX_ETAGES)
  const plan = page.getByRole('img', { name: 'Plan du circuit Deux' })
  await expect(plan.locator('.train-plan[data-couche="etage-1"]')).toHaveCount(1)
  // L'ordre de peinture : le sol, puis le train du 1er étage, puis les rails du 2e, puis le train du 2e.
  const ordre = await plan.evaluate((svg) =>
    [...svg.querySelectorAll('.train-plan, [data-rail]')].map((g) =>
      g.matches('.train-plan') ? g.getAttribute('data-couche')! : g.querySelector('path[stroke="#b01cb0"]') ? 'rail-2' : 'rail',
    ),
  )
  expect(ordre.indexOf('etage-1')).toBeGreaterThan(ordre.indexOf('bas'))
  expect(ordre.indexOf('etage-1')).toBeLessThan(ordre.indexOf('rail-2'))
  expect(ordre.lastIndexOf('rail-2')).toBeLessThan(ordre.indexOf('haut'))
  // La locomotive passe par les trois couches, et n'est peinte que dans une à la fois.
  const vues = new Set<string>()
  await expect
    .poll(
      async () => {
        const la = await plan.locator('.train-plan:has([data-voiture="locomotive"]:not([style*="none"]))').evaluateAll((l) => l.map((g) => g.getAttribute('data-couche')!))
        expect(la).toHaveLength(1)
        vues.add(la[0]!)
        return [...vues].sort().join()
      },
      { timeout: 50_000, intervals: [200] },
    )
    .toBe('bas,etage-1,haut')
})
