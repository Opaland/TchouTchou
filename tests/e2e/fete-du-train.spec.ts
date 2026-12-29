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
  await expect(page.getByText('retire des pièces par le bout')).toBeVisible()
  await expect(train(page)).toHaveCount(0)
})

for (const [width, height] of [[320, 568], [390, 844], [844, 390]]) {
  test(`guide fini, ${width} × ${height} : le train et « On l’a monté ! » se voient ensemble`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    // Deux pièces de suite : la page a déjà défilé quand le circuit se termine.
    await partir(page, { montage: { circuit: 'GGGGGGGG', etape: 6, absentes: [] } }, '#circuit=GGGGGGGG&nom=Le%20rond')
    await page.getByRole('button', { name: /Reprendre|Continuer|Monter/ }).first().click()
    await page.getByRole('button', { name: 'Pièce posée' }).click()
    await expect(page.getByText('Pièce 8 sur 8')).toBeVisible()
    await page.waitForTimeout(800)
    await expect(train(page)).toHaveCount(0)
    await page.getByRole('button', { name: 'Pièce posée' }).click()
    await expect(train(page)).toBeVisible()
    await expect(page.locator('.tapis')).toBeInViewport({ ratio: 0.95 })
    await expect(page.getByRole('button', { name: 'On l’a monté' })).toBeInViewport({ ratio: 0.95 })
  })
}

test('atelier à 320 px : la pause reste à côté de « Garder ce circuit »', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await partir(page, { atelier: true, brouillon: { elements: Array(7).fill(G), nom: '' } })
  await page.getByRole('button', { name: /^Grande courbe à gauche/ }).click()
  const garder = (await page.getByRole('button', { name: 'Garder ce circuit' }).boundingBox())!
  const pause = (await page.getByRole('button', { name: 'Arrêter le petit train' }).boundingBox())!
  expect(Math.abs(garder.y + garder.height / 2 - pause.y - pause.height / 2)).toBeLessThan(3)
  expect(pause.x + pause.width).toBeLessThanOrEqual(320)
})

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

test('une pause d’hier n’éteint pas la fête d’aujourd’hui', async ({ page }) => {
  await partir(page, { atelier: true, brouillon: { elements: Array(7).fill(G), nom: '' } })
  const fermer = () => page.getByRole('button', { name: /^Grande courbe à gauche/ }).click()
  await fermer()
  await page.getByRole('button', { name: 'Arrêter le petit train' }).click()
  await page.getByRole('button', { name: 'Retirer la dernière pièce' }).click()
  await fermer()
  await expect(page.getByRole('button', { name: 'Arrêter le petit train' })).toBeVisible()
  const depart = await ouEstIl(page)
  await expect.poll(() => ouEstIl(page)).not.toBe(depart)
})

test('guide fini : une fois « On l’a monté ! » touché, le circuit reste à l’écran', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await partir(page, { montage: { circuit: 'GGGGGGGG', etape: 7, absentes: [] } }, '#circuit=GGGGGGGG&nom=Le%20rond')
  await page.getByRole('button', { name: /Reprendre|Continuer|Monter/ }).first().click()
  await page.getByRole('button', { name: 'Pièce posée' }).click()
  await page.waitForTimeout(1100)
  await page.getByRole('button', { name: 'On l’a monté' }).click()
  await expect(page.getByText('Bravo, tu l’as monté')).toBeVisible()
  await expect(page.locator('.tapis')).toBeInViewport({ ratio: 0.75 })
})

test('défi réussi d’un double appui : la fête reste à l’écran', async ({ page }) => {
  await partir(page, { atelier: true, brouillon: { elements: Array(7).fill(G), nom: '', defi: 'virages' }, horsDefi: { brouillon: null, brouillonAvant: null } })
  await page.getByRole('button', { name: /^Grande courbe à gauche/ }).click()
  const autre = (await page.getByRole('button', { name: 'Un autre défi' }).boundingBox())!
  await page.mouse.click(autre.x + autre.width / 2, autre.y + autre.height / 2)
  await page.waitForTimeout(900)
  await expect(page.getByText('Défi réussi')).toBeVisible()
  await page.getByRole('button', { name: 'Un autre défi' }).click()
  await expect(page.getByText('Défi réussi')).toHaveCount(0)
})

for (const [width, height] of [[1024, 768], [844, 390], [768, 1024], [390, 844]]) {
  test(`guide, ${width} × ${height} : un double appui sur la dernière pièce ne quitte pas la fête`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await partir(page, { montage: { circuit: 'GGGGGGGG', etape: 7, absentes: [] } }, '#circuit=GGGGGGGG&nom=Le%20rond')
    await page.getByRole('button', { name: /Reprendre|Continuer|Monter/ }).first().click()
    await page.getByRole('button', { name: 'Pièce posée' }).click()
    // Le second appui tombe sur le bouton qui quitte, où que la page l'ait amené. Il est éteint une seconde :
    // sans `force`, le test attendrait qu'il se rallume, et l'appui ne serait plus de trop.
    await page.getByRole('button', { name: 'Retour au circuit' }).click({ force: true })
    await expect(page.getByRole('heading', { name: 'Circuit terminé' })).toBeVisible()
    await expect(train(page)).toBeVisible()
    await page.getByRole('button', { name: 'Retour au circuit' }).click()
    await expect(page.getByRole('heading', { name: 'Circuit terminé' })).toHaveCount(0)
  })
}

for (const attente of [0, 600]) {
  test(`guide, téléphone couché : un second appui sur « On l’a monté ! » après ${attente} ms n’annule pas le bravo`, async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 })
    await partir(page, { montage: { circuit: 'GGGGGGGG', etape: 7, absentes: [] } }, '#circuit=GGGGGGGG&nom=Le%20rond')
    await page.getByRole('button', { name: /Reprendre|Continuer|Monter/ }).first().click()
    await page.getByRole('button', { name: 'Pièce posée' }).click()
    await page.waitForTimeout(1100)
    // La page un peu défilée, comme après une pièce posée au doigt : « Annuler » arrivait juste là.
    await page.evaluate(() => window.scrollBy(0, document.querySelector('.tapis')!.getBoundingClientRect().top - 18))
    const b = (await page.getByRole('button', { name: 'On l’a monté' }).boundingBox())!
    // Partout sur le bouton, à gauche surtout : c'est là qu'« Annuler » arrivait.
    const x = b.x + b.width * 0.2
    await page.mouse.click(x, b.y + b.height / 2)
    await page.waitForTimeout(attente)
    for (const part of [0.2, 0.5, 0.9]) await page.mouse.click(b.x + b.width * part, b.y + b.height / 2)
    await expect(page.getByText('Bravo, tu l’as monté')).toBeVisible()
    // Voulu, il marche toujours.
    await page.waitForTimeout(900)
    await page.getByRole('button', { name: 'Annuler' }).click()
    await expect(page.getByText('C’est annulé')).toBeVisible()
  })
}

test('guide fini avec un trou : pas de train sur le plan, la fête garde le sien', async ({ page }) => {
  await partir(page, { montage: { circuit: 'GGGGGGGG', etape: 7, absentes: [0] } }, '#circuit=GGGGGGGG&nom=Le%20rond')
  await page.getByRole('button', { name: /Reprendre|Continuer|Monter/ }).first().click()
  await page.getByRole('button', { name: 'Pièce posée' }).click()
  // Juste après la dernière pièce, le gros bouton n'obéit pas encore.
  await page.waitForTimeout(2000)
  await page.getByRole('button', { name: 'On l’a monté' }).click()
  await expect(page.locator('.tapis .train-plan')).toHaveCount(0)
  await expect(page.locator('.fete .convoi .icone')).toHaveCount(3)
})
