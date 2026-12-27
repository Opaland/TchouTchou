import { expect, test, type Page } from '@playwright/test'

const G = { piece: 'courbe-grande', sens: 1 }

async function partir(page: Page, etat: Record<string, unknown>, fragment = '') {
  await page.addInitScript((state) => {
    if (!localStorage.getItem('tchoutchou-v1')) localStorage.setItem('tchoutchou-v1', JSON.stringify({ version: 0, state }))
  }, { inventaire: { 'courbe-grande': 16, 'droite-longue': 4 }, cotesRevues: true, ...etat })
  await page.goto(`/${fragment}`)
}
// Le train est dessiné en deux couches, sous les ponts et dessus : on suit la locomotive qui se voit.
const train = (page: Page) => page.locator('.tapis .train-plan [data-voiture="locomotive"]:not([style*="none"])')
async function ouEstIl(page: Page) {
  const r = (await train(page).boundingBox())!
  return `${Math.round(r.x)},${Math.round(r.y)}`
}

test('atelier : la boucle se ferme, et le petit train part aussitôt dessus, au-dessus du nom à écrire', async ({ page }) => {
  await partir(page, { atelier: true, brouillon: { elements: Array(7).fill(G), nom: '' } })
  await expect(train(page)).toHaveCount(0)
  await page.getByRole('button', { name: /^Grande courbe à gauche/ }).click()
  await expect(train(page)).toBeVisible()
  const depart = await ouEstIl(page)
  await expect.poll(() => ouEstIl(page)).not.toBe(depart)
  const bas = await page.locator('.tapis').evaluate((e) => e.getBoundingClientRect().bottom)
  expect((await page.getByLabel('Son nom').boundingBox())!.y).toBeGreaterThanOrEqual(bas)
  // Écrire le nom ne fait pas repartir le train de zéro ; retirer une pièce le range.
  await page.getByLabel('Son nom').pressSequentially('Le mien')
  await expect(page.getByLabel('Son nom')).toHaveValue('Le mien')
  await page.getByRole('button', { name: 'Arrêter le petit train' }).click()
  await expect(page.getByRole('button', { name: 'Faire rouler le petit train' })).toBeVisible()
  await page.getByRole('button', { name: 'Retirer la dernière pièce' }).click()
  await expect(train(page)).toHaveCount(0)
})

test('atelier : une copie ouverte pour la retoucher n’est pas fêtée', async ({ page }) => {
  await partir(page, { atelier: true, brouillon: { elements: Array(8).fill(G), nom: 'Le rond', origine: 'GGGGGGGG' } })
  await expect(page.getByText('retirez des pièces par le bout')).toBeVisible()
  await expect(train(page)).toHaveCount(0)
})

for (const largeur of [320, 390]) {
  test(`guide fini, ${largeur} px : le train roule sur le circuit, et « On l’a monté ! » reste à l’écran`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 844 })
    await partir(page, { montage: { circuit: 'GGGGGGGG', etape: 7, absentes: [] } }, '#circuit=GGGGGGGG&nom=Le%20rond')
    await page.getByRole('button', { name: /Reprendre|Continuer|Monter/ }).first().click()
    await expect(train(page)).toHaveCount(0)
    await page.getByRole('button', { name: 'Pièce posée' }).click()
    await expect(train(page)).toBeVisible()
    await expect(page.getByRole('button', { name: 'On l’a monté' })).toBeInViewport({ ratio: 1 })
  })
}

test('guide fini avec une pièce en moins : pas de train sur un trou', async ({ page }) => {
  await partir(page, { montage: { circuit: 'GGGGGGGG', etape: 7, absentes: [] } }, '#circuit=GGGGGGGG&nom=Le%20rond')
  await page.getByRole('button', { name: /Reprendre|Continuer|Monter/ }).first().click()
  await page.getByRole('button', { name: 'Je ne la trouve pas' }).click()
  await expect(page.getByText('mais il manque')).toBeVisible()
  await expect(train(page)).toHaveCount(0)
})

test('moins d’animations demandées : le train attend sur le circuit fini', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await partir(page, { atelier: true, brouillon: { elements: Array(7).fill(G), nom: '' } })
  await page.getByRole('button', { name: /^Grande courbe à gauche/ }).click()
  await expect(page.getByRole('button', { name: 'Faire rouler le petit train' })).toBeVisible()
  const pose = await ouEstIl(page)
  await page.waitForTimeout(500)
  expect(await ouEstIl(page)).toBe(pose)
})
