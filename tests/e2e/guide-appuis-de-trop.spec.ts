import { expect, test, type Page } from '@playwright/test'
import { passerLePlateau } from './entree'

/** Un appui de trop, même lent, au même point de l'écran : le guide l'ignore, le montre, puis obéit de nouveau. */
const ROND = '/#circuit=GGGGGGGG&nom=Rond'

const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom })

async function monter(page: Page, posees = 0) {
  await page.goto(ROND)
  await bouton(page, 'Monter ce circuit').click()
  await passerLePlateau(page)
  for (let i = 1; i <= posees; i++) {
    await bouton(page, 'Pièce posée').click()
    await expect(page.locator('.etape .rang')).toHaveText(`Pièce ${i + 1} sur 8`)
  }
}

/**
 * Touche ce bouton, puis le même point de l'écran après chacun de ces délais. Tout se joue dans la page :
 * l'écart ne dépend pas de la machine. Rend ce qui se trouvait sous le doigt à chaque appui de trop.
 */
async function tapoter(page: Page, nom: string, delais: number[]) {
  const cible = bouton(page, nom)
  await expect(cible).not.toHaveAttribute('aria-disabled')
  await cible.scrollIntoViewIfNeeded()
  const boite = (await cible.boundingBox())!
  return page.evaluate(
    async ({ x, y, delais }) => {
      const sous = () => document.elementFromPoint(x, y)?.closest('button')
      sous()!.click()
      const vus: Array<{ nom: string | undefined; eteint: string | null | undefined; opacite: string | undefined }> = []
      for (const delai of delais) {
        await new Promise((r) => setTimeout(r, delai))
        const b = sous()
        vus.push({ nom: b?.textContent?.trim(), eteint: b?.getAttribute('aria-disabled'), opacite: b ? getComputedStyle(b).opacity : undefined })
        b?.click()
      }
      return vus
    },
    { x: boite.x + boite.width / 2, y: boite.y + boite.height / 2, delais },
  )
}

const ETEINT = { eteint: 'true', opacite: '0.45' }

// Écran haut : le bilan garde la place de la fête, et le doigt tombe sur lui, sans aucun bouton dessous.
const RIEN = { nom: undefined, eteint: undefined, opacite: undefined }

for (const [width, height, dessous] of [[1180, 820, { nom: 'Retour au circuit', ...ETEINT }], [820, 1180, RIEN]] as const) {
  test(`tablette ${width} × ${height} : à la dernière pièce, tapoter ne quitte pas le guide avant la fête`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await monter(page, 7)
    // Le coin des parents fait défiler un peu le guide ici, et Playwright déplace la page en attendant un bouton éteint : on la remet en haut, comme on la voit.
    await page.evaluate(() => window.scrollTo(0, 0))
    // Le délai repart à chaque appui ignoré : au-delà d'une seconde en tout, le guide tient encore.
    expect(await tapoter(page, 'Pièce posée', [500, 700, 700])).toEqual(Array(3).fill(dessous))
    await expect(page.getByRole('heading', { level: 2, name: /^Circuit terminé/ })).toBeVisible()
    // Voulu, l'appui suivant compte : la fête d'abord, puis la sortie, au clavier aussi.
    const retour = bouton(page, 'Retour au circuit')
    await expect(retour).not.toHaveAttribute('aria-disabled')
    await expect(retour).toHaveCSS('opacity', '1')
    await retour.focus()
    await page.keyboard.press('Enter')
    await expect(bouton(page, 'Monter ce circuit')).toBeVisible()
  })
}

test('à la dernière pièce, « Revenir d’une pièce » attend aussi', async ({ page }) => {
  await monter(page, 7)
  const eteint = await page.evaluate(async () => {
    const trouver = (nom: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === nom)!
    await new Promise((r) => setTimeout(r, 1100))
    trouver('Pièce posée').click()
    await new Promise((r) => setTimeout(r, 700))
    const revenir = trouver('Revenir d’une pièce')
    revenir.click()
    return revenir.getAttribute('aria-disabled')
  })
  expect(eteint).toBe('true')
  await expect(page.getByRole('heading', { level: 2, name: /^Circuit terminé/ })).toBeVisible()
  await bouton(page, 'Revenir d’une pièce').click()
  await expect(page.locator('.etape .rang')).toHaveText('Pièce 8 sur 8')
})

test('sans échange possible, tapoter « Je ne la trouve pas » ne compte qu’une pièce', async ({ page }) => {
  // Sans caisse, rien ne peut remplacer le rail.
  await monter(page)
  expect(await tapoter(page, 'Je ne la trouve pas', [500, 700, 700])).toEqual(Array(3).fill({ nom: 'Je ne la trouve pas', ...ETEINT }))
  await expect(page.locator('.etape .rang')).toHaveText('Pièce 2 sur 8')
  // Voulu, l'appui suivant compte, au clavier sans avoir à chercher le bouton.
  const introuvable = bouton(page, 'Je ne la trouve pas')
  await introuvable.focus()
  await expect(introuvable).not.toHaveAttribute('aria-disabled')
  await page.keyboard.press('Enter')
  await expect(page.locator('.etape .rang')).toHaveText('Pièce 3 sur 8')
  await expect(introuvable).toBeFocused()
})
