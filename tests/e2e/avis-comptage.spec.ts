import { expect, test, type Page } from '@playwright/test'
import { arriver, recharger } from './entree'

/** Les espaces ordinaires devant une ponctuation double, dans les avis du comptage. */
const fautives = (page: Page) =>
  page.locator('.avis').evaluateAll((avis) => avis.map((a) => a.textContent ?? '').filter((t) => / [!?:;»]|« /.test(t)))

test('les avis du comptage gardent leur deux-points avec le mot d’avant', async ({ page }) => {
  await arriver(page)
  await page.evaluate(() => {
    sessionStorage.setItem('tchoutchou-envoi', '1')
    sessionStorage.setItem('tchoutchou-relecture', JSON.stringify({ resultat: { quantites: { 'droite-longue': 2 }, confiances: {}, remarques: [] }, quantites: { 'droite-longue': 2 } }))
  })
  await recharger(page)
  await expect(page.getByText(/Une analyse de photos était en cours/)).toBeVisible()
  await expect(page.getByText(/attend d’être relu/)).toBeVisible()
  expect(await fautives(page)).toEqual([])
  await page.getByRole('button', { name: 'L’oublier' }).click()
  await expect(page.getByRole('heading', { name: /Oublier ce comptage/ })).toBeVisible()
  expect(await fautives(page)).toEqual([])
})
