import { expect, test, type Locator, type Page } from '@playwright/test'
import { arriverAvec, jeNeLaTrouvePas, passerLePlateau } from './entree'
import { nombreDePages } from './papier'
import { ouvrirReglages } from './porte'
import { caisses50 } from '../unit/caisses'

/** Les petites retouches d'affichage relevées par les revues, une à une : le geste, puis ce qui est peint. */

const G = { piece: 'courbe-grande', sens: 1 } as const
const ROND = { id: 'a', nom: 'Le rond', elements: Array(8).fill(G) }
const ETAT = { favoris: [{ circuit: ROND, ajoute: 1 }], inventaire: caisses50(1), graine: 1 }
const gros = (page: Page) => page.addStyleTag({ content: 'html { font-size: 200% !important }' })

async function ouvrirLeRond(page: Page) {
  await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le rond' }).click()
}

test('Réglages : la case « Préparer le plateau » fait au moins 60 px, comme ses voisines (issue 1117)', async ({ page }) => {
  await arriverAvec(page, ETAT)
  await ouvrirReglages(page)
  for (const largeur of [320, 820]) {
    await page.setViewportSize({ width: largeur, height: 800 })
    const etiquette = page.locator('label', { has: page.getByRole('checkbox', { name: 'Préparer le plateau avant de monter' }) })
    expect((await etiquette.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  }
})
