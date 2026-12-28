import { expect, test } from '@playwright/test'
import paquet from '../../package.json' with { type: 'json' }
import { arriver } from './entree'
import { ouvrirReglages } from './porte'

test('en bas de Réglages, le numéro de version ouvre au clavier trois nouveautés datées, lisibles à 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await arriver(page)
  await ouvrirReglages(page)
  const bouton = page.getByText(`Version ${paquet.version}`)
  const journal = page.getByRole('list', { name: `Nouveautés de la version ${paquet.version}` })
  await expect(journal).toBeHidden()
  await bouton.focus()
  await page.keyboard.press('Enter')
  await expect(journal.getByRole('listitem')).toHaveCount(3)
  await expect(page.locator('.version time')).toBeVisible()
  // Ouvert d'un appui en bas de page, le journal se montre en entier, au-dessus du menu.
  const menu = (await page.getByRole('navigation', { name: 'Menu principal' }).boundingBox())!
  await expect.poll(async () => { const b = (await journal.boundingBox())!; return b.y + b.height }).toBeLessThanOrEqual(menu.y)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
  await page.keyboard.press('Enter')
  await expect(journal).toBeHidden()
})
