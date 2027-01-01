import { arriver, recharger, remplirCaisse, passerLePlateau } from './entree'
import { expect, test } from '@playwright/test'

/** La flèche du guide ne cache pas la pièce de 5 cm qu'elle désigne. */
test('sur une très petite droite, la flèche se pose devant la pièce et la laisse voir', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page, 1, { 'droite-72': 3 })
  await recharger(page)
  await page.goto('/#circuit=GGGGTTTGGGGC&nom=Ovale')
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  // On avance jusqu’à la première très petite droite.
  await expect(async () => {
    await expect(page.locator('.consigne')).toContainText('Très petite droite', { timeout: 300 }).catch(async (e) => {
      await page.getByRole('button', { name: 'Pièce posée' }).click()
      throw e
    })
  }).toPass()
  await expect(page.locator('svg.plan [data-fleche]').first()).toBeVisible()
  // La part de la pièce (le long de son axe) que la flèche recouvre, lue à l'écran à partir des coordonnées du plan.
  const cache = await page.evaluate(() => {
    const fleche = document.querySelector<SVGGraphicsElement>('svg.plan [data-fleche]')!
    const voie = document.querySelector<SVGPathElement>('svg.plan [data-etat="en-cours"] path')!
    const ecran = (e: SVGGraphicsElement, x: number, y: number) => new DOMPoint(x, y).matrixTransform(e.getScreenCTM()!)
    const a = voie.getPointAtLength(0)
    const b = voie.getPointAtLength(voie.getTotalLength())
    const [de, vers] = [ecran(voie, a.x, a.y), ecran(voie, b.x, b.y)]
    const [ux, uy] = [vers.x - de.x, vers.y - de.y]
    const boite = fleche.getBBox()
    const sur = [boite.x, boite.x + boite.width].map((x) => {
      const p = ecran(fleche, x, 0)
      return ((p.x - de.x) * ux + (p.y - de.y) * uy) / (ux * ux + uy * uy)
    })
    return Math.max(0, Math.min(1, Math.max(...sur)) - Math.max(0, Math.min(...sur)))
  })
  expect(cache).toBeLessThan(0.3)
})
