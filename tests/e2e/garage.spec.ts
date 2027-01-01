import { expect, test, type Page } from '@playwright/test'
import { arriver, recharger } from './entree'
import { ecrireMemoire } from './memoire'

/** Issue 84 : « Avec une voie de garage », de « Je veux… » jusqu'aux rails à poser. */

const CAISSE = { 'courbe-grande': 12, 'droite-longue': 4, 'droite-courte': 2, rampe: 2, pilier: 2, 'aiguillage-droit': 1 }
const CLE = { name: 'Avec une voie de garage' }

async function jeVeux(page: Page, inventaire: Record<string, number>) {
  await arriver(page)
  await ecrireMemoire(page, { inventaire })
  await recharger(page)
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.idee').first()).toBeVisible()
  await page.getByRole('button', { name: 'Je veux…' }).click()
}

test('sans aiguillage, pas de case ; avec lui mais rien pour porter la rampe, elle est grisée et dit quoi', async ({ page }) => {
  await jeVeux(page, { ...CAISSE, pilier: 0 })
  await expect(page.getByRole('checkbox', CLE)).toBeDisabled()
  await expect(page.locator('#panneau-je-veux')).toContainText('un pilier (ou un tunnel)')
  await jeVeux(page, { ...CAISSE, 'aiguillage-droit': 0 })
  await expect(page.locator('#panneau-je-veux')).toBeVisible()
  await expect(page.getByRole('checkbox', CLE)).toHaveCount(0)
})

for (const [largeur, hauteur, gros] of [[320, 568, false], [740, 360, false], [390, 844, true]] as const) {
  test(`cochée : les idées l’annoncent, et la fiche montre les rails à poser, à ${largeur} × ${hauteur}${gros ? ', texte à 200 %' : ''}`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await jeVeux(page, CAISSE)
    if (gros) await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    await page.getByRole('checkbox', CLE).check()
    await page.getByRole('button', { name: 'Voir les idées' }).click()
    await expect(page.locator('.idee').first()).toContainText('Voie de garage ✓')
    await page.locator('.idee').first().getByRole('button', { name: /Ouvrir le circuit/ }).click()
    await page.getByRole('group', { name: 'Façon de voir le circuit' }).getByRole('button', { name: 'Plan' }).click()
    const entree = page.getByRole('button', { name: 'Voie de garage' })
    expect((await entree.boundingBox())!.height).toBeGreaterThanOrEqual(60)
    await entree.click()
    await expect(page.getByRole('heading', { name: 'Voie de garage' })).toBeFocused()
    const rails = page.getByRole('list', { name: 'Les rails à poser, dans l’ordre' }).getByRole('listitem')
    await expect(rails.last()).toContainText('Rampe de pont')
    await expect(page.locator('.ecran-garage')).toContainText('vérifiez qu’elle a la place')
    await expect(page.getByRole('img', { name: /voie de garage/ })).toBeInViewport({ ratio: 1 })
    // Les numéros du dessin se lisent, sans se recouvrir.
    const numeros = await page.locator('.dessin-garage circle').evaluateAll((cercles) => cercles.map((c) => c.getBoundingClientRect().toJSON() as DOMRect))
    for (const [i, a] of numeros.entries()) {
      expect(a.width, 'rond assez grand').toBeGreaterThanOrEqual(18)
      for (const b of numeros.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(a.width - 1)
    }
    // Le nom d'un rail n'est pas écrasé en colonne étroite.
    for (const rail of await rails.all()) expect((await rail.locator(':scope > span').last().boundingBox())!.width).toBeGreaterThanOrEqual(Math.min(160, largeur / 2))
    if (!gros) for (const rail of await rails.all()) await expect(rail).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
    await page.screenshot({ path: `test-results/garage-${largeur}x${hauteur}${gros ? '-200' : ''}.png`, fullPage: true })
    await page.screenshot({ path: `test-results/garage-${largeur}x${hauteur}${gros ? '-200' : ''}-ecran.png` })
    await page.getByRole('button', { name: 'Retour au circuit' }).click()
    await expect(entree).toBeFocused()
  })
}
