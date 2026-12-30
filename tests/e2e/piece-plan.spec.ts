import { arriver } from './entree'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { degage } from './barre'
import { ecrireMemoire } from './memoire'

// Lot 250 : le plan de « Ma pièce » se lit et se règle.

type Meuble = { id: string; genre: string; x: number; y: number; largeur: number; profondeur: number }
const meuble = (id: string, genre: string, x: number, y: number, largeur: number, profondeur: number): Meuble => ({ id, genre, x, y, largeur, profondeur })
const CAISSE = { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10 }

async function maPiece(page: Page, largeur: number, profondeur: number, meubles: Meuble[]) {
  await arriver(page)
  await ecrireMemoire(page, { inventaire: CAISSE, graine: 1, piece: { largeur, profondeur, meubles } })
  await page.reload()
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ma pièce' })).toBeVisible()
}
const meubles = (page: Page) => page.locator('.plan-piece.editable .meuble')
const dessine = (page: Page, id: string) => page.locator(`.plan-piece.editable [data-meuble="${id}"]`)
const suivi = (page: Page) => page.locator('.suivi [role=status]')
const milieu = async (l: Locator) => {
  const b = (await l.boundingBox())!
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}

test('deux meubles se recouvrent : le plan le hachure, et le glissé comme les flèches le disent', async ({ page }) => {
  await maPiece(page, 3000, 3000, [meuble('a', 'table', 0, 1000, 1200, 800), meuble('b', 'canape', 1000, 2000, 2000, 900)])
  const hachures = page.locator('.plan-piece.editable [data-recouvrement]')
  await expect(hachures).toHaveCount(0)
  const table = dessine(page, 'a')
  await table.scrollIntoViewIfNeeded()
  const d = await milieu(table.locator('.contour'))
  const px = (await page.locator('.plan-piece.editable rect').first().boundingBox())!.width / 3000
  await page.mouse.move(d.x, d.y)
  await page.mouse.down()
  await page.mouse.move(d.x + 500 * px, d.y + 700 * px, { steps: 5 })
  await expect(hachures).toHaveCount(1)
  await page.mouse.up()
  await expect(suivi(page)).toContainText('Déplacé : Table. Il recouvre un autre meuble')
  // Au clavier aussi ; dégagé, plus rien n'est hachuré ni dit.
  await page.keyboard.press('ArrowRight')
  await expect(suivi(page)).toContainText('Il recouvre un autre meuble')
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowUp')
  await expect(hachures).toHaveCount(0)
  await expect(suivi(page)).not.toContainText('recouvre')
})

test('un double appui sur « Ajouter » ne pose qu’un meuble ; deux appuis posés en posent deux', async ({ page }) => {
  await maPiece(page, 3000, 3000, [])
  const autre = page.getByRole('button', { name: 'Ajouter : Autre' })
  await autre.dblclick()
  await expect(meubles(page)).toHaveCount(1)
  await page.waitForTimeout(500)
  await autre.click()
  await expect(meubles(page)).toHaveCount(2)
  // Deux « Autre » : chacun porte sur le plan le numéro de la liste.
  await expect(page.locator('.plan-piece.editable [data-numero]')).toHaveText(['1', '2'])
  await expect(page.getByRole('list', { name: 'Meubles posés' }).getByRole('button', { name: /^Autre 2, / })).toBeVisible()
})

test('les mesures du meuble choisi suivent le plan, qui reste à l’écran pendant qu’on tape', async ({ page }) => {
  await maPiece(page, 3000, 4000, [meuble('a', 'table', 900, 1600, 1200, 800), meuble('b', 'canape', 0, 0, 2000, 900), meuble('c', 'lit', 0, 2000, 900, 1900)])
  await dessine(page, 'a').focus()
  for (const nom of ['Largeur du meuble', 'Distance au mur du haut']) {
    const champ = page.getByLabel(nom, { exact: true })
    await champ.focus()
    await expect.poll(() => degage(champ), nom).toBe(true)
    await champ.fill('')
    await champ.pressSequentially('60')
    await expect(champ).toHaveValue('60')
    // Le meuble bouge sous les yeux : le plan et le champ sont ensemble à l'écran.
    await expect(dessine(page, 'a').locator('.contour')).toBeInViewport({ ratio: 0.95 })
    await expect.poll(() => degage(champ), nom).toBe(true)
  }
  await expect(dessine(page, 'a')).toHaveAttribute('data-y', '600')
  // Avant « Ajouter un meuble » et la liste, plus en bas de page.
  const ordre = await page.locator('.reglage-meuble, .ajout-meuble').evaluateAll((l) => l.map((e) => e.classList[0]))
  expect(ordre).toEqual(['espace', 'ajout-meuble'])
})

test('la taille de la pièce : le message nomme le champ à corriger', async ({ page }) => {
  await maPiece(page, 3000, 4000, [])
  const largeur = page.getByLabel('Largeur', { exact: true })
  const longueur = page.getByLabel('Longueur', { exact: true })
  await largeur.fill('')
  await largeur.pressSequentially('2')
  await expect(page.getByText('Largeur : entre 30 et 2000 cm. En attendant, la pièce reste à 300 × 400 cm.')).toBeVisible()
  await expect(longueur).not.toHaveAttribute('aria-invalid', 'true')
  await largeur.pressSequentially('50')
  await expect(page.locator('.taille-piece .note')).toHaveCount(0)
  await longueur.fill('')
  await expect(page.getByText('Longueur : entre 30 et 2000 cm.')).toBeVisible()
  await largeur.fill('9')
  await expect(page.getByText('Largeur et longueur : entre 30 et 2000 cm.')).toBeVisible()
})

for (const [largeur, hauteur] of [[844, 390], [740, 360], [640, 400], [390, 844], [320, 568]] as const) {
  test(`${largeur} × ${hauteur} : chaque meuble s’attrape sur au moins 48 px, et deux voisins restent distincts`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await maPiece(page, 3000, 4000, [meuble('t', 'table', 900, 1600, 1200, 800), meuble('a', 'autre', 100, 3000, 200, 200), meuble('b', 'autre', 340, 3000, 200, 200)])
    for (const m of await meubles(page).all()) {
      const b = (await m.boundingBox())!
      expect(b.width).toBeGreaterThanOrEqual(48)
      expect(b.height).toBeGreaterThanOrEqual(48)
    }
    // Les deux petits se touchent presque, leurs zones se recouvrent : un appui sur l'un ne prend pas l'autre.
    await dessine(page, 'a').evaluate((e) => e.scrollIntoView({ block: 'center' }))
    for (const id of ['a', 'b']) {
      const p = await milieu(dessine(page, id).locator('.contour'))
      await page.mouse.click(p.x, p.y)
      await expect(dessine(page, id)).toHaveAttribute('aria-pressed', 'true')
      await expect(dessine(page, id)).toBeFocused()
    }
    // À côté du dessin de gauche, dans sa zone : c'est lui, le plus proche.
    const g = (await dessine(page, 'a').locator('.contour').boundingBox())!
    await page.mouse.click(g.x - 4, g.y + g.height / 2)
    await expect(dessine(page, 'a')).toHaveAttribute('aria-pressed', 'true')
  })
}

test('téléphone couché : le plan est dessiné assez grand pour qu’un meuble de 50 cm se voie', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 })
  await maPiece(page, 3000, 4000, [meuble('a', 'autre', 1000, 1000, 500, 500)])
  expect((await dessine(page, 'a').locator('.contour').boundingBox())!.width).toBeGreaterThanOrEqual(40)
})

test('téléphone couché, police du navigateur à 200 % : le plan ne grandit pas avec le texte', async ({ page }) => {
  // Le vrai réglage du navigateur, et non un style : les largeurs de bascule en `rem` le suivent aussi.
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32 } })
  await page.setViewportSize({ width: 740, height: 360 })
  await maPiece(page, 3000, 4000, [meuble('a', 'autre', 1000, 1000, 500, 500)])
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('36px')
  await expect.poll(async () => (await page.locator('.plan-piece.editable').boundingBox())!.height).toBeLessThanOrEqual(397)
  // Ses meubles s'attrapent toujours.
  await expect.poll(async () => (await dessine(page, 'a').locator('rect').first().boundingBox())!.width).toBeGreaterThanOrEqual(48)
})

/** Contraste WCAG de deux couleurs « rgb(…) ». */
function contraste(a: string, b: string): number {
  const l = (c: string) => {
    const [r, v, bl] = c.match(/\d+/g)!.map((n) => Number(n) / 255).map((n) => (n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r! + 0.7152 * v! + 0.0722 * bl!
  }
  const [x, y] = [l(a), l(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

test('les meubles se détachent du sol, la voie de son feutre, et la vignette des cartes se lit', async ({ page }) => {
  await maPiece(page, 3000, 4000, ['canape', 'table', 'lit', 'meuble', 'autre'].map((g, i) => meuble(g, g, 100 + (i % 2) * 1500, 100 + Math.floor(i / 2) * 1000, 900, 700)))
  const teinte = (l: Locator, quoi: 'fill' | 'stroke') => l.evaluate((e, q) => getComputedStyle(e)[q as 'fill'], quoi)
  const sol = await teinte(page.locator('.plan-piece.editable [data-sol]').last(), 'fill')
  const vues = new Set<string>()
  for (const g of ['canape', 'table', 'lit', 'meuble', 'autre']) {
    const fond = await teinte(dessine(page, g).locator('.contour'), 'fill')
    vues.add(fond)
    expect(contraste(fond, sol), g).toBeGreaterThanOrEqual(3)
  }
  expect(vues.size).toBe(5)
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  const plan = page.locator('.idee .pose.compact .plan-piece').nth(1)
  await expect(plan).toBeVisible()
  const feutre = await teinte(plan.locator('[data-feutre]').first(), 'stroke')
  expect(contraste(feutre, sol)).toBeGreaterThanOrEqual(3)
  expect(contraste(await teinte(plan.locator('[data-voie] path').last(), 'stroke'), feutre)).toBeGreaterThanOrEqual(3)
  // « Le petit tour », 45 cm dans 3 × 4 m : 13 px avant, le double au moins une fois sur son feutre.
  expect((await plan.boundingBox())!.height).toBeGreaterThanOrEqual(130)
  const petit = page.locator('.idee', { hasText: 'Le petit tour' }).locator('.pose.compact')
  expect((await petit.locator('[data-feutre]').first().boundingBox())!.width).toBeGreaterThanOrEqual(20)
})

test('sans mesure, une pièce fantôme montre ce qui viendra ; sur la fiche, le train attend sur le circuit posé', async ({ page }) => {
  await arriver(page)
  await ecrireMemoire(page, { inventaire: CAISSE, graine: 1 })
  await page.reload()
  await page.getByRole('button', { name: 'Dessiner ma pièce' }).click()
  await expect(page.locator('.piece-fantome')).toBeVisible()
  await page.getByLabel('Largeur', { exact: true }).pressSequentially('200')
  await expect(page.locator('.piece-fantome')).toBeVisible()
  await page.getByLabel('Longueur', { exact: true }).pressSequentially('250')
  await expect(page.locator('.piece-fantome')).toHaveCount(0)
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await page.locator('.idee .apercu').nth(1).click()
  await expect(page.locator('.pose [data-voiture="locomotive"]').first()).toBeAttached()
  await expect(page.locator('.pose .train-plan').first()).toHaveAttribute('data-roule', 'non')
})

test('« Ma pièce » ne vouvoie pas, et « pièce » y veut dire la salle', async ({ page }) => {
  await maPiece(page, 1200, 1500, [meuble('a', 'autre', 100, 100, 300, 300)])
  await dessine(page, 'a').focus()
  const mots = await page.locator('.ma-piece').evaluate((e) => [e.textContent, ...[...e.querySelectorAll('[aria-label]')].map((x) => x.getAttribute('aria-label'))].join(' '))
  expect(mots).not.toMatch(/\b(vous|votre|vos)\b|[a-zé]+ez\b/i)
  await page.getByRole('button', { name: 'Voir les circuits' }).click()
  await page.locator('.idee .apercu').nth(1).click()
  await expect(page.getByRole('heading', { name: 'Dans ma pièce' })).toBeVisible()
  expect(await page.locator('.pose').textContent()).not.toMatch(/votre/)
  expect(await page.locator('.fiche .chapo').textContent()).toMatch(/\d+\s×\s\d+\scm au sol/)
})

for (const [largeur, hauteur] of [[390, 844], [320, 568], [740, 360]] as const) {
  test(`${largeur} × ${hauteur}, texte à 200 % : « Ma pièce » ne déborde pas et tout s’y touche`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await maPiece(page, 3000, 4000, [meuble('a', 'canape', 0, 0, 2000, 900), meuble('b', 'autre', 100, 3000, 500, 500), meuble('c', 'autre', 2000, 3000, 500, 500)])
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    await dessine(page, 'a').focus()
    const deborde = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    await expect.poll(deborde).toBe(0)
    const horsCadre = () =>
      page.locator('.ma-piece').evaluate((e) =>
        [...e.querySelectorAll('button, input, h1, h2, p, legend, label')]
          .filter((x) => { const b = x.getBoundingClientRect(); return b.width > 0 && (b.left < -0.5 || b.right > innerWidth + 0.5 || (x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflow === 'visible' && x.clientWidth > 0 && x.tagName !== 'INPUT')) })
          .map((x) => `${x.tagName} ${x.textContent}`),
      )
    expect(await horsCadre()).toEqual([])
    // Une mesure fausse : son message tient aussi. Le champ montre encore ses quatre chiffres.
    await page.getByLabel('Largeur du meuble').fill('9999')
    expect(await deborde()).toBe(0)
    expect(await horsCadre()).toEqual([])
    const champ = page.getByLabel('Largeur du meuble')
    expect(await champ.evaluate((e: HTMLInputElement) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1)
    // L'action principale s'atteint et n'est pas couverte.
    const voir = page.getByRole('button', { name: 'Voir les circuits' })
    await voir.scrollIntoViewIfNeeded()
    await expect.poll(() => degage(voir)).toBe(true)
  })
}
