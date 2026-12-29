import { expect, test, type Page } from '@playwright/test'

/** Le coffret de 50 rails : il suffit à monter le croisement. */
const CINQUANTE = {
  'droite-240': 5, 'droite-longue': 5, 'droite-courte': 5, 'droite-108': 5, 'droite-72': 2, 'droite-54-trous': 2, 'droite-54-tenons': 2,
  'courbe-grande': 10, 'courbe-petite': 10, 'aiguillage-y': 2, 'aiguillage-y-boutons': 2,
}

async function avec(page: Page, inventaire: Record<string, number>) {
  await page.goto('/')
  await page.evaluate((inventaire) => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire }, version: 0 })), inventaire)
  await page.reload()
  await page.getByRole('button', { name: 'Mes rails' }).click()
}

const ouvrir = (page: Page) => page.getByRole('button', { name: 'Croiser deux trains' }).click()

/** Où est la locomotive de ce train sur le dessin de près : x, et y vers le bas. */
const loco = (page: Page, nom: string) =>
  page.locator(`.croiser figure:first-of-type [data-train="${nom}"]`).first().evaluate((g) => {
    const m = (g as SVGGElement).transform.baseVal.consolidate()!.matrix
    return { x: m.e, y: m.f }
  })

test('avec le coffret de 50 rails, les deux trains se croisent et changent de voie', async ({ page }) => {
  await avec(page, CINQUANTE)
  await ouvrir(page)
  await expect(page.getByRole('heading', { name: 'Croiser deux trains', level: 1 })).toBeFocused()
  await expect(page.locator('.croiser .manque')).toHaveText('Tout est dans la caisse !')
  // Le violet vient de gauche par la voie du bas, le jaune de droite par celle du bas aussi (la droite de chacun, puis sa gauche).
  await expect.poll(async () => (await loco(page, 'violet')).x, { intervals: [50] }).toBeGreaterThan(150)
  expect((await loco(page, 'violet')).y).toBeCloseTo(-20.5, 0)
  const jaune = await loco(page, 'jaune')
  expect(jaune.x).toBeGreaterThan(150)
  // Il a attendu son tour sur la voie d'à côté.
  await expect.poll(async () => (await loco(page, 'jaune')).x, { intervals: [50] }).toBeLessThan(-150)
  // Le petit train s'arrête, et reste arrêté.
  await page.getByRole('button', { name: 'Arrêter les trains' }).click()
  const la = await loco(page, 'violet')
  await page.waitForTimeout(400)
  expect(await loco(page, 'violet')).toEqual(la)
})

test('chaque boucle a son dessin numéroté, et la liste de ses pièces dans le même ordre, avec leur longueur', async ({ page }) => {
  await avec(page, CINQUANTE)
  await ouvrir(page)
  for (const i of [0, 1]) {
    const lignes = page.locator('.croiser ol').nth(i).locator('li')
    const dessin = page.locator('.croiser figure').nth(2 + i)
    await expect(dessin.locator('[data-numero]')).toHaveCount(await lignes.count())
    await expect(lignes.first()).toHaveText(/^2\s.* \(\d+\scm chacune\)$/)
    // Aucun numéro ne sort du dessin, ni n'en recouvre un autre de plus de la moitié.
    const cadre = (await dessin.locator('svg').boundingBox())!
    const places = await dessin.locator('[data-numero]').evaluateAll((gs) => gs.map((g) => g.getBoundingClientRect().toJSON() as DOMRect))
    places.forEach((p, k) => {
      expect(p.x).toBeGreaterThanOrEqual(cadre.x)
      expect(p.x + p.width).toBeLessThanOrEqual(cadre.x + cadre.width)
      for (const q of places.slice(k + 1)) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(p.width / 2)
    })
  }
})

test('sans les Y, l’écran dit ce qui manque, et « retour » ramène à « Mes rails »', async ({ page }) => {
  const reste = { ...CINQUANTE, 'aiguillage-y': 0, 'aiguillage-y-boutons': 0 }
  await avec(page, reste)
  await ouvrir(page)
  await expect(page.locator('.croiser .manque')).toHaveText(/^Il ne manque que\s: 1\sY à un bouton et 1\sY à deux boutons\.$/)
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Mes rails' })).toBeVisible()
})

test('à 320 px en très grand texte, rien ne déborde', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await avec(page, CINQUANTE)
  await page.addStyleTag({ content: 'html { font-size: 32px !important; }' })
  await ouvrir(page)
  await expect(page.locator('.croiser ol').first()).toBeVisible()
  // Le bouton passe sous le texte plutôt que d'être coupé par le bord de sa carte.
  const bouton = (await page.locator('.croiser .bouton-train').boundingBox())!
  const carte = (await page.locator('.croiser figure').first().boundingBox())!
  expect(bouton.x + bouton.width).toBeLessThanOrEqual(carte.x + carte.width)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})

test('si l’appareil demande moins d’animations, les trains attendent qu’on les lance', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await avec(page, CINQUANTE)
  await ouvrir(page)
  const la = await loco(page, 'violet')
  // À l'arrêt, les deux trains sont déjà en vue, face à face devant les Y.
  expect(la.x).toBeGreaterThan(-340)
  expect((await loco(page, 'jaune')).x).toBeLessThan(340)
  await page.waitForTimeout(400)
  expect(await loco(page, 'violet')).toEqual(la)
  // Le dessin du bouton n'est pas habillé comme le plan : ni fond vert, ni pleine largeur.
  expect(await page.locator('.croiser .bouton-train svg').evaluate((s) => getComputedStyle(s).backgroundColor)).toBe('rgba(0, 0, 0, 0)')
  await page.getByRole('button', { name: 'Faire rouler les trains' }).click()
  await expect.poll(async () => (await loco(page, 'violet')).x).toBeGreaterThan(la.x + 20)
})
