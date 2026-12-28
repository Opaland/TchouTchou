import { expect, test, type Page } from '@playwright/test'

async function ouvrir(page: Page, inventaire: Record<string, number>) {
  await page.addInitScript((i) => {
    if (sessionStorage.getItem('deja')) return
    sessionStorage.setItem('deja', '1')
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: i }, version: 0 }))
  }, inventaire)
  await page.goto('/')
  await expect(page.locator('.idee').first()).toBeVisible()
}

test('un circuit écarté quitte les idées, n’y revient pas après rechargement, et se rétablit depuis « Mes circuits »', async ({ page }) => {
  await ouvrir(page, { 'courbe-grande': 12, 'droite-longue': 4, 'droite-courte': 4 })
  const nom = (await page.locator('.idee h2').nth(1).textContent())!
  const combien = await page.locator('.idee').count()
  await page.locator('.idee .apercu').nth(1).click()
  await page.getByRole('button', { name: 'Ne plus le proposer' }).click()
  await expect(page.getByText(/Circuit écarté/)).toBeVisible()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(combien - 1)
  await page.reload()
  await expect(page.locator('.idee')).toHaveCount(combien - 1)
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByText('Circuits écartés (1)').click()
  await page.getByRole('button', { name: `Proposer de nouveau : ${nom}` }).click()
  await expect(page.getByText(/peut de nouveau être proposé/)).toBeVisible()
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.idee')).toHaveCount(combien)
})

test('le seul circuit possible écarté : l’écran dit pourquoi il est vide et mène à la liste', async ({ page }) => {
  await ouvrir(page, { 'courbe-grande': 8 })
  await page.locator('.idee .apercu').first().click()
  await page.getByRole('button', { name: 'Ne plus le proposer' }).click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.getByText(/Tous les circuits possibles sont écartés/)).toBeVisible()
  await page.getByRole('button', { name: 'Voir les circuits écartés' }).click()
  // La liste promise est ouverte, et le circuit rétabli est de retour dans les idées, comme neuf.
  await page.getByRole('button', { name: /^Proposer de nouveau/ }).click()
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.idee')).toHaveCount(1)
  await expect(page.getByText('Déjà vu')).toHaveCount(0)
})

test('le seul circuit écarté répondait à « Je veux… » : c’est dit ainsi', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: { 'courbe-grande': 8, 'droite-longue': 2 }, voulu: { 'droite-longue': 2 } }, version: 0 })),
  )
  await page.goto('/')
  await expect(page.locator('.idee')).toHaveCount(1)
  await page.locator('.idee .apercu').click()
  await page.getByRole('button', { name: 'Ne plus le proposer' }).click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.getByText(/Les seuls circuits qui répondent à «\sJe veux…\s» sont écartés/)).toBeVisible()
})

test('la liste des écartés tient dans un petit écran, même avec un nom d’un seul tenant', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.addInitScript(() => {
    const elements = Array.from({ length: 8 }, () => ({ piece: 'courbe-grande', sens: 1 }))
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: { 'courbe-grande': 8 }, ecartes: [{ id: 'x', nom: 'W'.repeat(40), elements }] }, version: 0 }))
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  const liste = page.locator('.ecartes li')
  if (!(await liste.isVisible())) await page.getByText('Circuits écartés (1)').click()
  await expect(liste).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('un circuit gardé ne propose pas de l’écarter', async ({ page }) => {
  await ouvrir(page, { 'courbe-grande': 8 })
  await page.locator('.idee .apercu').first().click()
  await page.getByRole('button', { name: 'Garder ce circuit' }).click()
  await expect(page.getByRole('button', { name: 'Ne plus garder ce circuit' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ne plus le proposer' })).toHaveCount(0)
})

test('ouvrir un circuit depuis la liste des écartés puis revenir : la liste est encore ouverte, à la même place', async ({ page }) => {
  await ouvrir(page, { 'courbe-grande': 12, 'droite-longue': 4, 'droite-courte': 4 })
  const nom = (await page.locator('.idee h2').first().textContent())!
  await page.locator('.idee .apercu').first().click()
  await page.getByRole('button', { name: 'Ne plus le proposer' }).click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  const liste = page.locator('details.ecartes')
  const vignette = liste.getByRole('button', { name: `Ouvrir le circuit ${nom}` })
  await page.getByText('Circuits écartés (1)').click()

  await vignette.click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(liste).toHaveAttribute('open', '')
  await expect(vignette).toBeInViewport()
  await expect(vignette).toBeFocused()

  // Le bouton « retour » du téléphone rend la même chose.
  await vignette.click()
  await expect(page.getByRole('heading', { level: 1, name: nom })).toBeVisible()
  await page.goBack()
  await expect(liste).toHaveAttribute('open', '')

  // Refermée à la main, elle le reste ; en changeant d'onglet aussi, elle repart repliée.
  await page.getByText('Circuits écartés (1)').click()
  await expect(liste).not.toHaveAttribute('open')
  await page.getByText('Circuits écartés (1)').click()
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(liste).not.toHaveAttribute('open')
})
