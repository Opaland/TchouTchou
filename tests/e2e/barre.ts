import { expect, type Locator, type Page } from '@playwright/test'

/** Vrai si l'élément est à l'écran et que rien ne le recouvre (barre du bas, menu) : son milieu et ses quatre coins. */
export const degage = (cible: Locator) =>
  cible.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return [[0.5, 0.5], [0.1, 0.15], [0.9, 0.15], [0.1, 0.85], [0.9, 0.85]].every(([fx, fy]) => {
      const dessus = document.elementFromPoint(r.x + r.width * fx!, r.y + r.height * fy!)
      return dessus !== null && (el.contains(dessus) || dessus.contains(el))
    })
  })

/**
 * Amène la cible derrière la barre collée (juste sous son bord haut), puis lui donne le focus à la touche Tab :
 * hors écran, le navigateur la centrerait quelle que soit la place réservée ; déjà à l'écran mais couverte, seule cette place l'en sort.
 */
export async function focusDerriereLaBarre(page: Page, cible: Locator, barre: Locator) {
  await cible.evaluate((el: HTMLElement) => el.focus({ preventScroll: true }))
  await page.keyboard.press('Shift+Tab')
  await expect(cible).not.toBeFocused()
  const poignees = [await cible.elementHandle(), await barre.elementHandle()]
  const ecart = () =>
    page.evaluate(([c, b]) => c!.getBoundingClientRect().top - b!.getBoundingClientRect().top - 4, poignees)
  await expect
    .poll(async () => {
      const e = await ecart()
      if (Math.abs(e) >= 2) await page.evaluate((dy) => window.scrollBy(0, dy), e)
      return Math.abs(e)
    })
    .toBeLessThan(2)
  expect(await degage(cible)).toBe(false)
  await page.keyboard.press('Tab')
  await expect(cible).toBeFocused()
}
