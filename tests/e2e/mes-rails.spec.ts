import { expect, test } from '@playwright/test'
import { arriver } from './entree'

test('les coffrets passent avant le comptage par photo, qui se dit payant', async ({ page }) => {
  await arriver(page)
  const coffret = (await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).boundingBox())!
  const photo = page.getByRole('button', { name: 'Compter avec des photos' })
  await photo.scrollIntoViewIfNeeded()
  const y = await photo.evaluate((b) => b.getBoundingClientRect().top + window.scrollY)
  const yCoffret = await page.getByRole('button', { name: /Ajouter Lillabo 20/ }).evaluate((b) => b.getBoundingClientRect().top + window.scrollY)
  expect(coffret).toBeTruthy()
  expect(y).toBeGreaterThan(yCoffret)
  await expect(page.getByText('Une analyse par photo est un service payant')).toBeVisible()
})

test('dès qu’il y a des rails, « Chercher des circuits » reste sous le pouce, loin de « Vider la caisse »', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: /Ajouter Lillabo 45/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
  const chercher = page.getByRole('button', { name: 'Chercher des circuits' })
  // Sans défiler : le bouton est dans l'écran, au-dessus du menu.
  const cadre = (await chercher.boundingBox())!
  const menu = (await page.getByRole('navigation', { name: 'Menu principal' }).boundingBox())!
  expect(cadre.y).toBeGreaterThanOrEqual(0)
  expect(cadre.y + cadre.height).toBeLessThanOrEqual(menu.y + 1)
  // « Vider la caisse » n'est pas collé à lui : un doigt qui tape à côté ne vide rien.
  const vider = page.getByRole('button', { name: 'Vider la caisse' })
  await vider.scrollIntoViewIfNeeded()
  const v = (await vider.boundingBox())!
  const c = (await chercher.boundingBox())!
  const ecart = Math.max(v.y - (c.y + c.height), c.y - (v.y + v.height))
  expect(ecart).toBeGreaterThanOrEqual(24)
})

for (const defile of [false, true]) {
  test(`un coffret touché reste sous le doigt quand le bandeau « Annuler » arrive${defile ? ', page défilée' : ''}`, async ({ page }) => {
    await arriver(page)
    for (const nom of [/Ajouter Lillabo 50/, /Ajouter Lillabo 20/]) {
      const coffret = page.getByRole('button', { name: nom })
      if (defile) await coffret.evaluate((b) => window.scrollBy(0, b.getBoundingClientRect().top - 90))
      const avant = (await coffret.boundingBox())!.y
      await coffret.click()
      await expect(page.getByRole('button', { name: /^Annuler ce changement/ })).toBeVisible()
      // Deux images, le temps que le navigateur pose la page.
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))))
      expect(Math.abs((await coffret.boundingBox())!.y - avant)).toBeLessThan(2)
    }
  })
}
