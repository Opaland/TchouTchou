import { expect, type Page } from '@playwright/test'
import { CODES } from '../../src/vues/codeAdulte'

/** Le champ de la porte des grands, devant Réglages. */
export const champPorte = (page: Page) => page.getByLabel(/Pour entrer, tapez en chiffres/)

/** Le nombre écrit en lettres sur la porte, en chiffres. */
export async function codeDeLaPorte(page: Page): Promise<string> {
  const mot = (await page.locator('.porte .mot').textContent())!.trim()
  const code = CODES.find(([lettres]) => lettres === mot)
  if (!code) throw new Error(`Nombre inconnu sur la porte : « ${mot} »`)
  return String(code[1])
}

/** Fait ce qu'un adulte fait devant Réglages : lit le nombre, le tape touche par touche, entre. */
export async function franchirLaPorte(page: Page) {
  await expect(champPorte(page)).toBeVisible()
  await champPorte(page).pressSequentially(await codeDeLaPorte(page))
  await page.getByRole('button', { name: 'Entrer', exact: true }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Mesurer mes rails' })).toBeVisible()
}

/** Ouvre l'onglet Réglages et franchit la porte. */
export async function ouvrirReglages(page: Page) {
  await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Réglages' }).click()
  await franchirLaPorte(page)
}
