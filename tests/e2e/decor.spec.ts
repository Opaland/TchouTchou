import { expect, test, type Page } from '@playwright/test'

/** Un ovale reçu par lien : deux droites de chaque côté, pas besoin de caisse. */
const OVALE = '/#circuit=GGGGLLGGGGLL&nom=Ovale'
const palette = (page: Page) => page.getByRole('group', { name: 'Décors à poser' })
const outil = (page: Page, nom: string) => palette(page).getByRole('button', { name: nom, exact: true })
const tapis = (page: Page) => page.locator('.decorer .plan')
const poses = (page: Page, genre: string) => tapis(page).locator(`[data-decor="${genre}"]`)

async function decorer(page: Page) {
  await page.goto(OVALE)
  await page.getByRole('button', { name: 'Décorer' }).click()
}

test.use({ viewport: { width: 390, height: 844 } })

test('de grosses images : on choisit, on touche le tapis, et c’est gardé', async ({ page }) => {
  await decorer(page)
  for (const b of await palette(page).getByRole('button').all()) {
    const c = (await b.boundingBox())!
    expect(Math.min(c.width, c.height)).toBeGreaterThanOrEqual(60)
    // Tout tient à l'écran sans défiler.
    expect(c.y + c.height).toBeLessThanOrEqual(844)
  }
  const c = (await tapis(page).boundingBox())!
  await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2)
  await expect(poses(page, 'arbre')).toHaveCount(1)
  await outil(page, 'Gare').click()
  await page.mouse.click(c.x + c.width / 2, c.y + c.height * 0.2)
  await expect(poses(page, 'gare')).toHaveCount(1)
  await outil(page, 'Tunnel').click()
  await expect(tapis(page).locator('[data-place]')).toHaveCount(4)
  await page.mouse.click(c.x + c.width * 0.3, c.y + c.height / 2)
  await expect(tapis(page).locator('[data-habit="tunnel"]')).toHaveCount(1)
  await outil(page, 'Passage').click()
  await page.mouse.click(c.x + c.width * 0.7, c.y + c.height / 2)
  await expect(tapis(page).locator('[data-habit="passage"]')).toHaveCount(1)

  await outil(page, 'Fini').click()
  await page.reload()
  const fiche = page.locator('.fiche .tapis').first()
  await expect(fiche.locator('[data-decor="arbre"]')).toHaveCount(1)
  await expect(fiche.locator('[data-decor="gare"]')).toHaveCount(1)
  await expect(fiche.locator('[data-habit="tunnel"]')).toHaveCount(1)
  await expect(fiche.locator('[data-habit="passage"]')).toHaveCount(1)
})

test('la gomme et « Annuler » défont, et le bouton retour du téléphone referme', async ({ page }) => {
  await decorer(page)
  const c = (await tapis(page).boundingBox())!
  await outil(page, 'Vache').click()
  await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2)
  // Deux tapes au même endroit : un petit doigt, une seule vache.
  await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2)
  await expect(poses(page, 'animal')).toHaveCount(1)
  await outil(page, 'Enlever').click()
  await page.waitForTimeout(500)
  await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2)
  await expect(poses(page, 'animal')).toHaveCount(0)
  await outil(page, 'Annuler').click()
  await expect(poses(page, 'animal')).toHaveCount(1)
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
})

test('au clavier, le décor se pose tout seul', async ({ page }) => {
  await decorer(page)
  await outil(page, 'Gare').focus()
  await page.keyboard.press('Enter')
  await expect(poses(page, 'gare')).toHaveCount(1)
  await outil(page, 'Fini').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Décorer' })).toBeFocused()
})

test('en relief, ce qu’on a posé est là', async ({ page }) => {
  await decorer(page)
  await outil(page, 'Vache').focus()
  await page.keyboard.press('Enter')
  await outil(page, 'Fini').click()
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('.scene canvas')).toBeVisible()
  await expect.poll(() => page.locator('.scene canvas').evaluate((c) => (c as unknown as { sonde: () => { reperes: [string, number, number][] } }).sonde().reperes.filter(([niveau]) => niveau === 'animal').length)).toBe(1)
})

test('sur un grand circuit, les figures passent sous les rails : la voie reste entière', async ({ page }) => {
  await page.goto('/#circuit=GGGGLLLLLLGGGGLLLLLL&nom=Grand')
  await page.getByRole('button', { name: 'Décorer' }).click()
  await outil(page, 'Vache').press('Enter')
  await expect(poses(page, 'animal')).toHaveCount(1)
  // Ce qui vient après dans le dessin est peint par-dessus.
  expect(
    await tapis(page).evaluate((svg) => {
      const figure = svg.querySelector('[data-decor]')!
      return [...svg.querySelectorAll('[data-rail]')].every((r) => figure.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING)
    }),
  ).toBe(true)
  expect(await tapis(page).locator('[data-rail]').count()).toBe(20)
})

// Le texte grossi par la page (zoom) comme par le réglage du navigateur.
for (const largeur of [320, 390, 640] as const) {
  test(`texte à 200 % en ${largeur} : ni mots qui se chevauchent ni dessins qui sortent des boutons`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: largeur === 640 ? 400 : 844 })
    await decorer(page)
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    const debordent = await palette(page)
      .getByRole('button')
      .evaluateAll((boutons) =>
        boutons.flatMap((b) => {
          const c = b.getBoundingClientRect()
          return [...b.children].some((f) => {
            const r = f.getBoundingClientRect()
            return r.left < c.left - 0.5 || r.right > c.right + 0.5 || r.top < c.top - 0.5 || r.bottom > c.bottom + 0.5
          })
            ? [b.textContent]
            : []
        }),
      )
    expect(debordent).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  })
}

for (const [largeur, hauteur] of [[320, 568], [640, 400]] as const) {
  test(`en ${largeur} × ${hauteur}, les images restent de gros boutons, sans déborder ni défiler`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await decorer(page)
    for (const b of await palette(page).getByRole('button').all()) {
      const c = (await b.boundingBox())!
      expect(Math.min(c.width, c.height)).toBeGreaterThanOrEqual(60)
      expect(c.y + c.height).toBeLessThanOrEqual(hauteur)
      // Ni le dessin ni le mot ne sortent du bouton.
      expect(await b.evaluate((e) => [...e.children].every((f) => f.getBoundingClientRect().width <= e.clientWidth))).toBe(true)
    }
  })
}
