import { expect, test, type Page } from '@playwright/test'

/** Le coffret de vingt pièces : huit circuits en tout, vite montrés. */
const COFFRET_20 = { 'courbe-grande': 12, 'droite-longue': 2, rampe: 2, tunnel: 1 }

async function epuiser(page: Page) {
  await page.goto('/')
  await page.evaluate((inventaire) => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire }, version: 0 })), COFFRET_20)
  await page.reload()
  await expect(page.locator('.idee')).toHaveCount(6)
  await expect(page.locator('.renfort')).toHaveCount(0)
  await page.getByRole('button', { name: 'D’autres idées' }).click()
  await expect(page.locator('.idee .marque').first()).toBeVisible()
}

test('quand la caisse a presque tout donné, l’écran dit quelles deux pièces ouvriraient de nouveaux circuits, et en montre un', async ({ page }) => {
  await epuiser(page)
  const renfort = page.locator('.renfort')
  await expect(renfort.getByRole('heading', { name: 'Avec 2 droites longues de plus' })).toBeVisible()
  await expect(renfort).toContainText(/Au moins \d+ circuits nouveaux\. En voici un, de \d+\s?cm sur \d+\s?cm\./)
  // Issue 413 : sous chaque droite, sa longueur, la même que dans « Mes rails ». Le trait seul ne la dit pas.
  await expect(renfort.locator('.en-plus .longueur')).toHaveText(['21 cm', '21 cm'])
  await expect(renfort.getByText('Droite longue : 21 cm.')).toHaveCount(1)
  // L'exemple s'ouvre comme un autre circuit, et sa fiche dit ce qu'il manque.
  await renfort.getByRole('button', { name: 'Voir ce circuit' }).click()
  const manque = page.locator('.avis.alerte', { hasText: 'Il manque des pièces dans la caisse' })
  await expect(manque).toContainText('2 Droite longue')
  // « Je les ai » est là aussi : pas besoin de redescendre toute la liste pour le dire.
  await manque.getByRole('button', { name: 'Je les ai' }).click()
  await expect(manque).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: 'Dans la caisse' })).toContainText('2 droites longues de plus')
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  await expect(manque).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Les pièces à sortir' })).toBeFocused()
})

test('« Je les ai » les met dans la caisse, montre aussitôt des circuits jamais vus, et se rattrape', async ({ page }) => {
  await epuiser(page)
  const longues = () => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.inventaire['droite-longue'])
  // Le bouton « D'autres idées » est au-dessus : la suggestion, arrivée après, ne le pousse pas sous le doigt.
  const encart = page.locator('.renfort')
  expect((await page.getByRole('button', { name: 'D’autres idées' }).boundingBox())!.y).toBeLessThan((await encart.boundingBox())!.y)
  const promis = (await encart.locator('.resume p').textContent())!.match(/\d+\s?cm sur \d+\s?cm/)![0]
  await encart.getByRole('button', { name: 'Je les ai' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Dans la caisse' })).toContainText('2 droites longues de plus')
  expect(await longues()).toBe(4)
  await expect(page.locator('.idee')).toHaveCount(6)
  await expect(page.locator('.chapo')).toContainText('18 rails de votre caisse')
  // Promesse tenue : le circuit montré en exemple ouvre le lot.
  await expect(page.locator('.idee.vedette')).toContainText(promis)
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  expect(await longues()).toBe(2)
  await expect(page.getByRole('button', { name: 'Annuler ce changement' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Idées de circuits' })).toBeFocused()
})

test('plus rien de nouveau : la suggestion suit le message « Ajoutez des rails », avant les circuits déjà vus', async ({ page }) => {
  await epuiser(page)
  await page.getByRole('button', { name: 'D’autres idées' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Pas d’idée nouvelle' })).toBeVisible()
  const renfort = page.locator('.renfort')
  await expect(renfort).toBeVisible()
  expect((await renfort.boundingBox())!.y).toBeLessThan((await page.locator('.idee').first().boundingBox())!.y)
})

test('pièces ajoutées depuis Idées : ouvrir un circuit puis revenir laisse le message et son annulation', async ({ page }) => {
  await epuiser(page)
  const longues = () => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.inventaire['droite-longue'])
  await page.locator('.renfort').getByRole('button', { name: 'Je les ai' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  await page.locator('.idee .apercu').nth(1).click()
  // La fiche d'un autre circuit n'a rien à en dire.
  await expect(page.getByRole('button', { name: 'Retour aux circuits' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Annuler ce changement' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Dans la caisse' })).toContainText('2 droites longues de plus')
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  expect(await longues()).toBe(2)
  await expect(page.getByRole('heading', { name: 'Idées de circuits' })).toBeFocused()
})

test('pièces ajoutées depuis une fiche : de retour dans Idées, on le dit encore ; un autre changement de la caisse l’efface', async ({ page }) => {
  await epuiser(page)
  await page.locator('.renfort').getByRole('button', { name: 'Voir ce circuit' }).click()
  await page.getByRole('button', { name: 'Je les ai' }).click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Dans la caisse' })).toContainText('2 droites longues de plus')
  await page.getByRole('button', { name: 'Mes rails' }).click()
  await page.getByRole('button', { name: 'Ajouter une pièce : Droite longue' }).click()
  await page.getByRole('button', { name: 'Idées' }).click()
  await expect(page.locator('.idee').first()).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Dans la caisse' })).toHaveCount(0)
})

test('deux ajouts de suite s’annulent l’un après l’autre depuis Idées, chacun avec son message', async ({ page }) => {
  await epuiser(page)
  const caisse = () => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.inventaire as Record<string, number>)
  const depart = await caisse()
  const message = page.getByRole('status').filter({ hasText: 'Dans la caisse' })
  await page.locator('.renfort').getByRole('button', { name: 'Je les ai' }).click()
  await expect(message).toContainText('2 droites longues de plus')
  const apresUn = await caisse()
  await expect(page.locator('.idee')).toHaveCount(6)
  // Jusqu'à la suggestion suivante.
  for (let i = 0; i < 6 && (await page.locator('.renfort').count()) === 0; i++) {
    await page.getByRole('button', { name: 'D’autres idées' }).click()
    await page.waitForTimeout(1500)
  }
  await page.locator('.renfort').getByRole('button', { name: 'Je les ai' }).click()
  await expect.poll(caisse).not.toEqual(apresUn)
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  await expect.poll(caisse).toEqual(apresUn)
  await expect(message).toContainText('2 droites longues de plus')
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  await expect.poll(caisse).toEqual(depart)
  await expect(page.getByRole('button', { name: 'Annuler ce changement' })).toHaveCount(0)
})

test('« Je les ai » depuis une fiche : de retour dans Idées, le message est à l’écran, et le clavier au titre', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await epuiser(page)
  await page.locator('.renfort').getByRole('button', { name: 'Voir ce circuit' }).click()
  await page.getByRole('button', { name: 'Je les ai' }).click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  const message = page.getByRole('status').filter({ hasText: 'Dans la caisse' })
  await expect(message).toContainText('2 droites longues de plus')
  await expect(message).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('heading', { name: 'Idées de circuits' })).toBeFocused()
  // Il y reste une fois les idées arrivées.
  await expect(page.locator('.idee')).toHaveCount(6)
  await expect(message).toBeInViewport({ ratio: 1 })
})

test('ajout annulé dans la fiche : la liste rend sa place à la carte', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await epuiser(page)
  await page.locator('.renfort').getByRole('button', { name: 'Voir ce circuit' }).click()
  await page.getByRole('button', { name: 'Je les ai' }).click()
  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
})

test('« Je les ai » ne réveille pas une ancienne demande que la caisse ne permettait plus', async ({ page }) => {
  await page.goto('/')
  // Une demande gardée pour une pièce que la caisse n'a plus : celle-là même que la suggestion fait rentrer.
  await page.evaluate(() => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: { 'courbe-grande': 12 }, voulu: { 'droite-longue': 1 } }, version: 0 })))
  await page.reload()
  await expect(page.locator('.idee').first()).toBeVisible()
  const renfort = page.locator('.renfort')
  for (let i = 0; i < 6 && (await renfort.count()) === 0; i++) {
    await page.getByRole('button', { name: /D’autres idées|Revoir les idées/ }).click()
    await page.waitForTimeout(1500)
  }
  await expect(renfort.getByRole('heading')).toContainText(/droites? longues?/)
  await renfort.getByRole('button', { name: 'Je les ai' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Dans la caisse' })).toBeVisible()
  await expect(page.locator('.idee').first()).toBeVisible()
  await expect(page.locator('.demande-posee')).toHaveCount(0)
})
