import { expect, test, type Page } from '@playwright/test'

async function ouvrirLeMenu(page: Page, etoiles: Record<string, number> = {}) {
  await page.goto('/')
  await page.evaluate((e) => localStorage.setItem('tchoutchou-jeu-v1', JSON.stringify(e)), etoiles)
  await page.reload()
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Chef de gare' })).toBeVisible()
}

const ici = (page: Page) => page.locator('.jeu-niveaux [aria-current="step"]')
const locomotive = (page: Page) => ici(page).locator('.jeu-petit-train').first()
const place = async (page: Page) => {
  const b = (await locomotive(page).boundingBox())!
  const c = (await ici(page).boundingBox())!
  return [b.x - c.x, b.y - c.y]
}

test('chaque niveau a sa vignette, et un train roule sur celui que l’on doit jouer', async ({ page }) => {
  await ouvrirLeMenu(page, { depart: 2 })
  await expect(page.locator('.jeu-niveaux .jeu-vignette')).toHaveCount(10)
  await expect(ici(page)).toHaveAccessibleName(/^Niveau 2,/)
  await expect(page.locator('.jeu-petit-train')).toHaveCount(2)
  const avant = await place(page)
  await expect.poll(async () => {
    const [x, y] = await place(page)
    return Math.hypot(x! - avant[0]!, y! - avant[1]!)
  }).toBeGreaterThan(8)
})

test('mouvement réduit : le train est posé sur sa table et ne bouge pas', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await ouvrirLeMenu(page)
  await expect(page.locator('.jeu-petit-train')).toHaveCount(2)
  await expect(page.locator('.jeu-niveaux animateMotion')).toHaveCount(0)
  const avant = await place(page)
  await page.waitForTimeout(600)
  expect(await place(page)).toEqual(avant)
})

test('le chemin serpente sur deux colonnes, dans l’ordre des niveaux', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await ouvrirLeMenu(page)
  const cartes = await page.locator('.jeu-niveaux button').evaluateAll((bs) => bs.map((b) => ({ x: (b as HTMLElement).getBoundingClientRect().x, y: (b as HTMLElement).getBoundingClientRect().y })))
  const [un, deux, trois, quatre] = cartes
  expect(deux!.x).toBeGreaterThan(un!.x)
  expect(deux!.y).toBe(un!.y)
  expect(trois!.x).toBe(deux!.x)
  expect(trois!.y).toBeGreaterThan(deux!.y)
  expect(quatre!.x).toBe(un!.x)
})

test('à l’arrivée, le niveau à jouer est à l’écran', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await ouvrirLeMenu(page, { depart: 1, 'trois-gares': 1, colline: 1, aiguillage: 1, 'wagon-oublie': 1, 'deux-boucles': 1, 'train-lent': 1, croisement: 1 })
  await expect(ici(page)).toBeInViewport({ ratio: 1 })
})

test('après une vraie partie, « Retour » ramène au menu sur le niveau à jouer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await ouvrirLeMenu(page, { depart: 1, 'trois-gares': 1, colline: 1, aiguillage: 1, 'wagon-oublie': 1, 'deux-boucles': 1, 'train-lent': 1, croisement: 1 })
  await ici(page).getByRole('button').or(ici(page)).first().click()
  await expect(page.locator('.jeu-toile')).toBeVisible()
  await expect(page.locator('.jeu-niveaux')).toHaveCount(0)
  await page.getByRole('button', { name: 'Retour', exact: true }).first().click()
  await expect(ici(page)).toBeInViewport({ ratio: 1 })
})

test('à 320 px et texte à 200 %, une colonne et rien ne sort sur les côtés', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrirLeMenu(page)
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  const cartes = await page.locator('.jeu-niveaux button').evaluateAll((bs) => bs.map((b) => ({ x: b.getBoundingClientRect().x, fin: b.getBoundingClientRect().right, deborde: b.scrollWidth - b.clientWidth })))
  expect(new Set(cartes.map((c) => Math.round(c.x))).size).toBe(1)
  for (const c of cartes) {
    expect(c.x).toBeGreaterThanOrEqual(0)
    expect(c.fin).toBeLessThanOrEqual(321)
    expect(c.deborde).toBeLessThanOrEqual(1)
  }
})

test('à la première venue, le menu reste en haut : « Retour » et le titre sont à l’écran', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await ouvrirLeMenu(page)
  // Le défilement vers le train attend une image : on en laisse passer deux avant de regarder.
  await page.evaluate(() => new Promise((fin) => requestAnimationFrame(() => requestAnimationFrame(fin))))
  await expect(page.locator('.jeu-menu .retour')).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('heading', { name: 'Chef de gare' })).toBeInViewport({ ratio: 1 })
})

test('changer de joueur ne fait pas défiler : son animal reste sous le doigt', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await page.goto('/')
  const gagnes = Object.fromEntries(['depart', 'trois-gares', 'colline', 'aiguillage', 'wagon-oublie', 'deux-boucles', 'train-lent', 'croisement'].map((n) => [n, 1]))
  await page.evaluate((e) => localStorage.setItem('tchoutchou-jeu-joueurs-v1', JSON.stringify({ courant: 'renard', etoiles: { grenouille: e } })), gagnes)
  await page.reload()
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  const grenouille = page.getByRole('button', { name: 'Grenouille', exact: true })
  await grenouille.click()
  await expect(ici(page)).toHaveAccessibleName(/^Niveau 9,/)
  // Un défilement attendrait une image : on en laisse passer deux avant de regarder.
  await page.evaluate(() => new Promise((fin) => requestAnimationFrame(() => requestAnimationFrame(fin))))
  await expect(grenouille).toBeInViewport({ ratio: 1 })
})

// Le défilement jusqu'au train emportait « Qui joue ? » : l'enfant qui arrive ne trouvait plus son animal.
const gagnes = ['depart', 'trois-gares', 'colline', 'aiguillage', 'wagon-oublie', 'deux-boucles', 'train-lent', 'croisement']
for (const [largeur, hauteur, reussis, texte] of [[320, 568, 4, 100], [390, 844, 8, 100], [360, 740, 4, 100], [320, 568, 2, 200]] as const) {
  test(`à l’arrivée à ${largeur} × ${hauteur}, ${reussis} niveaux réussis, texte à ${texte} % : « Qui joue ? » et le niveau à jouer sont à l’écran`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    // Sans défilement animé : on regarde l’écran une fois arrivé, pas en route.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    if (texte !== 100) await page.addInitScript((t) => addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = `${t}%` }), texte)
    await ouvrirLeMenu(page, Object.fromEntries(gagnes.slice(0, reussis).map((n) => [n, 1])))
    await page.evaluate(() => new Promise((fin) => requestAnimationFrame(() => requestAnimationFrame(fin))))
    const qui = page.getByRole('group', { name: 'Qui joue ?' })
    // 0,99 et non 1 : avec Playwright 1.66, Chromium a mesuré 0,997 pour ce bandeau collant (#756).
    await expect(qui).toBeInViewport({ ratio: 0.99 })
    await expect(ici(page)).toBeInViewport({ ratio: 0.9 })
    // Le bandeau des animaux ne recouvre pas la table à jouer.
    const bandeau = (await qui.boundingBox())!
    expect((await ici(page).boundingBox())!.y).toBeGreaterThanOrEqual(bandeau.y + bandeau.height)
  })
}

test('le cadenas d’un niveau fermé ne recouvre aucune gare de sa table', async ({ page }) => {
  await ouvrirLeMenu(page)
  const couvertes = await page.locator('.jeu-niveaux button[aria-disabled="true"]').evaluateAll((cartes) =>
    cartes.map((carte) => {
      const c = carte.querySelector('.jeu-cadenas')!.getBoundingClientRect()
      // Le cadenas est peint (il a une taille), et aucune gare n'est dessous.
      return !c.width ? -1 : [...carte.querySelectorAll('.jeu-gare')].filter((g) => {
        const r = g.getBoundingClientRect()
        return r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top
      }).length
    }),
  )
  expect(couvertes).toEqual(Array(9).fill(0))
})

for (const [largeur, hauteur] of [[844, 390], [1280, 720]] as const) {
  test(`à ${largeur} × ${hauteur}, le menu et son chemin sont au milieu de l’écran`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await ouvrirLeMenu(page)
    for (const bloc of [page.locator('.jeu-chemin'), page.getByRole('group', { name: 'Qui joue ?' })]) {
      const b = (await bloc.boundingBox())!
      expect(Math.abs(b.x + b.width / 2 - largeur / 2)).toBeLessThanOrEqual(10)
    }
  })
}
