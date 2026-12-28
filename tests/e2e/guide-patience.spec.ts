import { expect, test, type Page } from '@playwright/test'

/** Le guide prend son temps : un doigt qui retape ne compte rien, et le bouton le montre. */
const ROND = '/#circuit=GGGGGGGG&nom=Rond'

async function ouvrir(page: Page) {
  await page.goto(ROND)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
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
