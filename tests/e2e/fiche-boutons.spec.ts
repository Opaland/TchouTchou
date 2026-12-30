import { expect, test, type Page } from '@playwright/test'
import { arriver, remplirCaisse } from './entree'

/** Le premier circuit se retrouve après le deuxième (lot 241). */

const HUIT = '/#circuit=CCDDCDDCDDMCCNGGCGGCGGLL&nom=Le%20huit'
const nom = (page: Page, n: string) => page.getByRole('button', { name: n })

test('après le deuxième circuit, on revient au premier, jamais gardé, avec le deuxième toujours là (issue 602)', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  await nom(page, 'Chercher des circuits').click()
  await nom(page, 'Ouvrir le circuit Le petit tour').click()
  await expect(nom(page, 'Garder ce circuit')).toHaveAttribute('aria-pressed', 'false')
  await nom(page, 'Un deuxième circuit avec le reste').click()
  const ouvrir = nom(page, 'Ouvrir le deuxième circuit')
  const second = await page.locator('.second h3').innerText()
  const titre = page.locator('.fiche h1')

  for (const geste of ['bouton', 'téléphone']) {
    await ouvrir.click()
    await expect(titre).toHaveText(second)
    await expect(titre).toBeInViewport()
    if (geste === 'bouton') await nom(page, 'Retour au premier circuit').click()
    else await page.goBack()
    await expect(titre).toHaveText('Le petit tour')
    // Le deuxième n'est pas à chercher de nouveau : on revient sur le bouton qui y menait.
    await expect(page.locator('.second h3')).toHaveText(second)
    await expect(ouvrir).toBeFocused()
    await expect(ouvrir).toBeInViewport({ ratio: 1 })
  }

  // Du premier, on retrouve la liste, sur sa carte.
  await nom(page, 'Retour aux circuits').click()
  await expect(nom(page, 'Ouvrir le circuit Le petit tour')).toBeInViewport()
  // Ouvert depuis une liste, un circuit y ramène : le « premier » est oublié.
  await nom(page, 'Ouvrir le circuit Le petit tour').click()
  await expect(nom(page, 'Retour aux circuits')).toBeVisible()
  await expect(ouvrir).toHaveCount(0)
})

test('après le deuxième circuit, le premier garde ses rails échangés, même si l’on a commencé à monter l’autre (issue 602)', async ({ page }) => {
  await arriver(page)
  // Sans les grandes courbes, échangées, il reste de quoi faire un rond de petites.
  await remplirCaisse(page, 1, { 'courbe-petite': 26 })
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await nom(page, 'Je ne l’ai pas : Grande courbe').click()
  await nom(page, 'J’échange').click()
  await expect(page.locator('.echange-fait')).toBeVisible()
  const rails = await page.locator('.fiche .chapo').innerText()
  await nom(page, 'Un deuxième circuit avec le reste').click()
  await nom(page, 'Ouvrir le deuxième circuit').click()
  await nom(page, 'Monter ce circuit').click()
  await nom(page, 'Pièce posée').click()
  await nom(page, 'Quitter le montage').click()
  await nom(page, 'Retour au premier circuit').click()
  await expect(page.locator('.fiche h1')).toHaveText('Rond')
  await expect(page.locator('.echange-fait')).toBeVisible()
  expect(await page.locator('.fiche .chapo').innerText()).toBe(rails)
  await expect(nom(page, 'Ouvrir le deuxième circuit')).toBeFocused()
})
