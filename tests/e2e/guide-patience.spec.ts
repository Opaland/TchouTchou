import { expect, test, type Page } from '@playwright/test'
import { passerLePlateau } from './entree'

/** Le guide prend son temps : un doigt qui retape ne compte rien, et le bouton le montre. */
const ROND = '/#circuit=GGGGGGGG&nom=Rond'

async function ouvrir(page: Page) {
  await page.goto(ROND)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
}

test('un second appui lent sur « Pièce posée » ne compte pas deux pièces (issue 583)', async ({ page }) => {
  await ouvrir(page)
  // Tout se joue dans la page, pour que l'écart ne dépende pas de la machine : sept dixièmes de seconde.
  const attente = await page.evaluate(async () => {
    const bouton = [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Pièce posée')!
    bouton.click()
    await new Promise((r) => setTimeout(r, 700))
    // Tant qu'il ignore l'appui, il le montre.
    const vu = bouton.getAttribute('aria-disabled')
    bouton.click()
    return vu
  })
  expect(attente).toBe('true')
  await expect(page.locator('.etape .rang')).toHaveText('Pièce 2 sur 8')
  // Voulu, l'appui suivant compte.
  await page.getByRole('button', { name: 'Pièce posée' }).click()
  await expect(page.locator('.etape .rang')).toHaveText('Pièce 3 sur 8')
})

test('« On l’a monté ! » paraît éteint tant qu’il ignore l’appui (issue 582)', async ({ page }) => {
  await ouvrir(page)
  for (let i = 1; i <= 7; i++) {
    await page.getByRole('button', { name: 'Pièce posée' }).click()
    await page.waitForTimeout(500)
    await expect(page.locator('.etape .rang')).toHaveText(`Pièce ${i + 1} sur 8`)
  }
  const vu = await page.evaluate(async () => {
    const trouver = (nom: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.replace(/\s+/g, ' ').trim() === nom)!
    // La septième pièce vient d'être posée : la huitième attend son tour.
    await new Promise((r) => setTimeout(r, 1100))
    trouver('Pièce posée').click()
    await new Promise((r) => setTimeout(r, 500))
    const monte = trouver('On l’a monté !')
    return { eteint: monte.getAttribute('aria-disabled'), opacite: getComputedStyle(monte).opacity }
  })
  expect(vu).toEqual({ eteint: 'true', opacite: '0.45' })
  const monte = page.getByRole('button', { name: 'On l’a monté !' })
  await expect(monte).not.toHaveAttribute('aria-disabled')
  await expect(monte).toHaveCSS('opacity', '1')
})
