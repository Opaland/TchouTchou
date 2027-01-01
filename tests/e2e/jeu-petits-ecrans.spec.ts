import { expect, test, type Page } from '@playwright/test'

/** Les niveaux 1 à 9 réussis : le dernier est ouvert. */
const TOUS = Object.fromEntries(['depart', 'trois-gares', 'colline', 'aiguillage', 'wagon-oublie', 'deux-boucles', 'train-lent', 'croisement', 'deux-trains'].map((n) => [n, 1]))

async function ouvrirLeDernierNiveau(page: Page, largeur: number, hauteur: number) {
  await page.setViewportSize({ width: largeur, height: hauteur })
  await page.goto('/')
  await page.waitForFunction(() => !(history.state as { tchou?: number } | null)?.tchou)
  await page.evaluate((e) => localStorage.setItem('tchoutchou-jeu-v1', JSON.stringify(e)), TOUS)
  await page.reload()
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await page.getByRole('button', { name: /^Niveau 10,/ }).click()
  await expect(page.getByRole('group', { name: 'Aiguillages' }).getByRole('button')).toHaveCount(5)
}

// Le bloc du bas n'avait que 41 px pour ses aiguillages : il les coupait en deux (issue 774).
for (const [largeur, hauteur] of [[320, 568], [360, 640], [375, 667], [360, 740], [390, 844]] as const) {
  test(`à ${largeur} × ${hauteur}, niveau 10, aiguillages, trains et commandes sont entiers et gros`, async ({ page }) => {
    await ouvrirLeDernierNiveau(page, largeur, hauteur)
    for (const groupe of ['Aiguillages', 'Choisir le train', 'Conduire le train']) {
      for (const bouton of await page.getByRole('group', { name: groupe }).getByRole('button').all()) {
        await expect(bouton).toBeInViewport({ ratio: 1 })
        const b = (await bouton.boundingBox())!
        // Les deux trains portent leur nom : ils sont larges, pas forcément hauts.
        expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(groupe === 'Choisir le train' ? 47 : 60)
      }
    }
    // Rien à faire défiler.
    await expect.poll(() => page.locator('.jeu-reglages').evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0)
  })
}

// Les gares, empilées une par une à côté des outils, laissaient 126 px à la table (issue 780).
for (const [largeur, hauteur, table] of [[375, 667, 250], [360, 740, 300], [360, 640, 250]] as const) {
  test(`à ${largeur} × ${hauteur}, niveau 10, la table fait au moins ${table} px de haut`, async ({ page }) => {
    await ouvrirLeDernierNiveau(page, largeur, hauteur)
    await expect.poll(async () => (await page.getByRole('img', { name: 'La table de rails en trois dimensions' }).boundingBox())!.height).toBeGreaterThanOrEqual(table)
    // Deux par rangée, pas l'une sous l'autre.
    const rangees = await page.getByRole('list', { name: 'Les gares et ceux qui attendent' }).getByRole('listitem').evaluateAll((l) => new Set(l.map((e) => Math.round(e.getBoundingClientRect().y))).size)
    expect(rangees).toBeLessThanOrEqual(2)
  })
}

// Couché, les aiguillages sur trois rangées poussaient « B Train bleu » sous les commandes : on ne pouvait pas le toucher.
for (const [largeur, hauteur] of [[568, 320], [640, 360], [667, 375], [740, 360], [844, 390]] as const) {
  test(`couché à ${largeur} × ${hauteur}, niveau 10, aiguillages, les deux trains et commandes se touchent sans défiler`, async ({ page }) => {
    await ouvrirLeDernierNiveau(page, largeur, hauteur)
    await expect(page.getByRole('group', { name: 'Choisir le train' }).getByRole('button')).toHaveCount(2)
    for (const groupe of ['Aiguillages', 'Choisir le train', 'Conduire le train']) {
      for (const bouton of await page.getByRole('group', { name: groupe }).getByRole('button').all()) {
        await expect(bouton).toBeInViewport({ ratio: 1 })
        const b = (await bouton.boundingBox())!
        expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44)
      }
    }
    const bleu = page.getByRole('button', { name: 'Train bleu' })
    await bleu.click({ timeout: 5000 })
    await expect(bleu).toHaveAttribute('aria-pressed', 'true')
  })
}

// Le bloc des réglages se tassait jusqu'à 0 px : ni aiguillages ni trains, et rien à faire défiler pour les trouver.
for (const [largeur, hauteur] of [[320, 568], [375, 667]] as const) {
  test(`à ${largeur} × ${hauteur} (texte à 200 %), niveau 10, aiguillages, trains et commandes se rejoignent en faisant défiler`, async ({ page }) => {
    await ouvrirLeDernierNiveau(page, largeur, hauteur)
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    for (const groupe of ['Aiguillages', 'Choisir le train', 'Conduire le train']) {
      for (const bouton of await page.getByRole('group', { name: groupe }).getByRole('button').all()) {
        await bouton.scrollIntoViewIfNeeded()
        await expect(bouton).toBeInViewport({ ratio: 0.99 })
      }
    }
    // Un seul défilement, celui de la page : pas une fente à faire glisser dans le bloc du bas.
    await expect.poll(() => page.locator('.jeu-reglages').evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0)
  })
}

// Sur une rangée, les cinq commandes faisaient 56 px, à 5 px l'une de l'autre (issue 1055). À 320 px de large, cinq
// boutons de 60 px ne laissent que 2 ou 3 px entre eux : la taille d'abord.
for (const [largeur, hauteur, ecart] of [[320, 568, 2], [360, 640, 8], [390, 844, 8]] as const) {
  for (const niveau of [1, 10]) {
    test(`à ${largeur} × ${hauteur}, niveau ${niveau}, les commandes font 60 px et gardent ${ecart} px entre elles, sur une rangée`, async ({ page }) => {
      await ouvrirLeDernierNiveau(page, largeur, hauteur)
      if (niveau !== 10) {
        await page.reload()
        await page.getByRole('button', { name: 'Jouer', exact: true }).click()
        await page.getByRole('button', { name: new RegExp(`^Niveau ${niveau},`) }).click()
      }
      const boutons = page.getByRole('group', { name: 'Conduire le train' }).getByRole('button')
      await expect(boutons).toHaveCount(5)
      const cadres = await Promise.all((await boutons.all()).map(async (b) => (await b.boundingBox())!))
      for (const [i, b] of cadres.entries()) {
        expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(60)
        expect(Math.round(b.y)).toBe(Math.round(cadres[0].y))
        if (i > 0) expect(b.x - cadres[i - 1].x - cadres[i - 1].width).toBeGreaterThanOrEqual(ecart - 0.1)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
    })
  }
}
