import { expect, test, type Page } from '@playwright/test'
import { arriverAvec } from './entree'

/** « Mes circuits » : des comptes qui concordent, un raccourci quand la boîte est pleine, et des appuis rapides (lot 241). */

const G = { piece: 'courbe-grande', sens: 1 }
const L = { piece: 'droite-longue' }
const C = { piece: 'droite-courte' }
/** `n` ovales différents ; un sur trois a été monté une fois. */
const boite = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const cote = Array.from({ length: 1 + (i % 12) }, (_, k) => ((i >> k) & 1 ? C : L))
    return { circuit: { id: `c${i}`, nom: `Circuit ${i}`, elements: [...Array(4).fill(G), ...cote, ...Array(4).fill(G), ...cote] }, ajoute: i + 1, ...(i % 3 === 0 ? { monte: { dernier: 1000 + i, fois: 1 } } : {}) }
  })
const ouvrir = async (page: Page, favoris: object[]) => {
  await arriverAvec(page, { favoris })
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(favoris.length)
}

test('200 circuits gardés : un cœur touché ne redessine pas les 199 autres (issue 224)', async ({ page }) => {
  await ouvrir(page, boite(200))
  // Tout se mesure dans la page, contre le temps que la même machine met à dessiner la liste : la charge ne compte pas.
  const { liste, appui } = await page.evaluate(async () => {
    const paint = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)))
    const mesurer = async (geste: () => void) => {
      const t = performance.now()
      geste()
      await paint()
      return performance.now() - t
    }
    const wagon = (nom: string) => [...document.querySelectorAll<HTMLElement>('nav.train button')].find((b) => b.textContent === nom)!
    const listes: number[] = []
    for (let i = 0; i < 3; i++) {
      wagon('Réglages').click()
      await paint()
      listes.push(await mesurer(() => wagon('Mes circuits').click()))
    }
    const appuis: number[] = []
    for (let i = 0; i < 4; i++) {
      const coeur = document.querySelectorAll<HTMLElement>('.idee .coeur')[i * 3]!
      coeur.click()
      await new Promise((r) => setTimeout(r, 500))
      appuis.push(await mesurer(() => coeur.click()))
      if (coeur.getAttribute('aria-pressed') !== 'false') throw new Error('le circuit n’a pas été retiré')
    }
    return { liste: Math.min(...listes), appui: Math.min(...appuis) }
  })
  expect(appui, `liste ${liste} ms, appui ${appui} ms`).toBeLessThan(liste / 3)
})
