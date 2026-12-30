import { expect, test, type Page } from '@playwright/test'
import { arriverAvec, deuxAppuis } from './entree'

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

test('un circuit qu’on vient de ne plus garder est compté comme retiré, pas comme absent (issue 220)', async ({ page }) => {
  await ouvrir(page, boite(2))
  await expect(page.getByRole('heading', { name: 'Déjà montés (1)' })).toBeVisible()
  await deuxAppuis(page.getByRole('button', { name: 'Ne plus garder le circuit Circuit 0' }))
  await expect(page.getByRole('heading', { name: 'Déjà montés (1 retiré)' })).toBeVisible()
  await expect(page.locator('.bilan-montes')).toHaveText('Aucun circuit monté pour l’instant, 1 retiré')
  await deuxAppuis(page.getByRole('button', { name: 'Ne plus garder le circuit Circuit 1' }))
  await expect(page.getByRole('heading', { name: 'À monter (1 retiré)' })).toBeVisible()
  await expect(page.locator('.bilan-montes')).toHaveText('Plus aucun circuit gardé, 2 retirés')
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Garder le circuit Circuit 0' }).click()
  await expect(page.getByRole('heading', { name: 'Déjà montés (1)' })).toBeVisible()
})

for (const [largeur, hauteur] of [[390, 844], [320, 568], [1280, 720]] as const) {
  test(`boîte pleine : on va droit à « Déjà montés », et les titres se distinguent des noms, à ${largeur} × ${hauteur} (issue 229)`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await ouvrir(page, boite(60))
    const taille = (s: string) => page.locator(s).first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
    expect(await taille('main h2')).toBeGreaterThanOrEqual((await taille('.idee h3')) * 1.2)
    const saut = page.getByRole('navigation', { name: 'Aller à' }).getByRole('button', { name: 'Déjà montés' })
    expect((await saut.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await saut.focus()
    await page.keyboard.press('Enter')
    const titre = page.getByRole('heading', { name: 'Déjà montés (20)' })
    await expect(titre).toBeInViewport({ ratio: 1 })
    await expect(titre).toBeFocused()
    expect((await titre.boundingBox())!.y).toBeLessThan(hauteur / 2)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
  })
}

test('à 320 × 568, la carte reste sous le doigt quand « 1 retiré » fait passer les titres à la ligne (issue 220)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  // Un navigateur qui ne retient pas la page de lui-même, comme Safari.
  await page.addInitScript(() => addEventListener('DOMContentLoaded', () => (document.documentElement.style.overflowAnchor = 'none')))
  await ouvrir(page, boite(4))
  const coeur = page.locator('[data-carte="c3"] .coeur')
  await coeur.scrollIntoViewIfNeeded()
  const avant = (await coeur.boundingBox())!.y
  await deuxAppuis(coeur)
  await expect(page.getByRole('heading', { name: 'Déjà montés (1, 1 retiré)' })).toBeAttached()
  expect(Math.abs((await coeur.boundingBox())!.y - avant)).toBeLessThanOrEqual(1)
})

test('quelques circuits seulement : pas de raccourci, tout est à portée (issue 229)', async ({ page }) => {
  await ouvrir(page, boite(4))
  await expect(page.getByRole('heading', { name: 'Déjà montés (2)' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Aller à' })).toHaveCount(0)
})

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
