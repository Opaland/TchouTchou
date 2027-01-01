import { expect, test, type Page } from '@playwright/test'
import { ecrireMemoire } from './memoire'
import { passerLePlateau } from './entree'

/** Le croisement en Y parmi les idées, sa fiche, son guide et sa vue en relief (lot 255). */
const CINQUANTE = {
  'droite-240': 5, 'droite-longue': 5, 'droite-courte': 5, 'droite-108': 5, 'droite-72': 2, 'droite-54-trous': 2, 'droite-54-tenons': 2,
  'courbe-grande': 10, 'courbe-petite': 10, 'aiguillage-y': 2, 'aiguillage-y-boutons': 2,
}

async function avec(page: Page, inventaire: Record<string, number>) {
  await page.goto('/')
  await ecrireMemoire(page, { inventaire })
  await page.reload()
}

const carte = (page: Page) => page.locator('[data-famille="croisement"]')

async function ouvrirDepuisLesIdees(page: Page) {
  await avec(page, CINQUANTE)
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await carte(page).locator('.apercu').click()
  await page.getByRole('button', { name: 'Plan', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Le croisement' })).toBeVisible()
}

test('avec les Y, le croisement est parmi les idées ; sa fiche se garde, se partage et se rouvre', async ({ page }) => {
  await ouvrirDepuisLesIdees(page)
  await expect(page.locator('.chapo')).toContainText(/^30\srails/)
  await expect(page.locator('.avis.alerte')).toHaveCount(0)
  // Deux Y sur le plan, et pas quatre, chacun avec ses deux voies.
  await expect(page.locator('.tapis svg.plan [data-y-pose]')).toHaveCount(2)
  await expect(page.locator('.tapis svg.plan [data-rail]')).toHaveCount(30)
  await expect(page.locator('.liste-pieces').first().locator('li').filter({ hasText: 'Y à' })).toHaveText([/^1\s?Y à un bouton/, /^1\s?Y à deux boutons/])
  // L'atelier ne sait pas repasser sur un Y : il ne le propose pas.
  await expect(page.getByRole('button', { name: 'Modifier ce circuit' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Garder ce circuit' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Le croisement' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ne plus garder ce circuit' })).toBeVisible()
  const lettres = await page.evaluate(() => (JSON.parse(localStorage.getItem('tchoutchou-v1')!) as { state: { favoris: { circuit: { elements: { piece: string; sens?: number }[] } }[] } }).state.favoris[0]!.circuit.elements.length)
  expect(lettres).toBe(32)
})

test('le lien d’un croisement l’ouvre, et un lien aux Y mal placés le dit', async ({ page }) => {
  await page.goto('/#circuit=XWVVLDDDDDLUeGCwxVVLGGGGggLUEddC&nom=Chez%20nous')
  await expect(page.getByRole('heading', { level: 1, name: 'Chez nous' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  await page.goto('/#circuit=XWGGGGGGGG&nom=De%20travers')
  await page.reload()
  await expect(page.locator('.avis.alerte')).toContainText('Les deux Y ne s’emboîtent pas comme dans un croisement.')
})

test('sans les deux Y, pas de croisement parmi les idées', async ({ page }) => {
  await avec(page, { ...CINQUANTE, 'aiguillage-y-boutons': 0 })
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  await expect(carte(page)).toHaveCount(0)
})

/** Le même croisement, en lettres, comme dans un lien : les Y, la boucle de droite, les Y, la boucle de gauche. */
const LETTRES = 'XWVVLDDDDDLUeGCwxVVLGGGGggLUEddC'

test('le guide compte trente pièces, les deux Y d’abord', async ({ page }) => {
  await ouvrirDepuisLesIdees(page)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  await expect(page.locator('.etape .rang')).toHaveText('Pièce 1 sur 30')
  await expect(page.locator('.etape .consigne')).toHaveText(/^Y à un bouton/)
  // Le liseré blanc entoure le Y entier, pas une seule de ses voies.
  await expect(page.locator('svg.plan [data-halo-y]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Pièce posée' }).click()
  await expect(page.locator('.etape .rang')).toHaveText('Pièce 2 sur 30')
  await expect(page.locator('.etape .consigne')).toHaveText(/emboîte les deux bouts étroits/)
})

/** Vers où pointe le bout étroit d'un Y, à l'écran, en degrés : sur le plan (`[data-y-pose]`) ou sur la vignette. */
const boutEtroit = (page: Page, ou: string) =>
  page.locator(ou).first().evaluate((g) => {
    const plan = g.getAttribute('data-y-pose')
    // Sur le plan, le Y à un bouton finit par son bout étroit ; la vignette l'a toujours à gauche de son dessin.
    const x = plan === 'y-un' ? 1 : -1
    const m = (g as SVGGraphicsElement).getScreenCTM()!
    return Math.round((Math.atan2(m.b * x, m.a * x) * 180) / Math.PI)
  })

for (const [nom, piece] of [
  ['sans pièce', null],
  ['tourné par la pièce', { largeur: 1100, profondeur: 3000, meubles: [] }],
] as const) {
  test(`la vignette de chaque Y a le sens du plan, ${nom}`, async ({ page }) => {
    await page.goto('/')
    await ecrireMemoire(page, { inventaire: CINQUANTE, ...(piece ? { piece } : {}) })
    await page.goto(`/#circuit=${LETTRES}&nom=Le%20croisement`)
    await page.reload()
    await page.getByRole('button', { name: 'Monter ce circuit' }).click()
    await passerLePlateau(page)
    const vus: number[] = []
    for (const [rang, y] of [[1, 'y-un'], [2, 'y-deux']] as const) {
      await expect(page.locator('.etape .rang')).toHaveText(`Pièce ${rang} sur 30`)
      const plan = await boutEtroit(page, `svg.plan [data-etat="en-cours"] [data-y-pose="${y}"]`)
      const vignette = await boutEtroit(page, '.a-prendre .picto [data-rainure]')
      expect(Math.abs(((vignette - plan + 540) % 360) - 180), `${y} : ${vignette}° et ${plan}°`).toBeLessThanOrEqual(2)
      // Tourné, le dessin tient encore dans son cadre.
      const deborde = await page.locator('.a-prendre .picto').evaluate((s) => {
        const [c, d] = [s.getBoundingClientRect(), s.querySelector('g')!.getBoundingClientRect()]
        return Math.max(c.left - d.left, c.top - d.top, d.right - c.right, d.bottom - c.bottom)
      })
      expect(deborde).toBeLessThanOrEqual(1)
      vus.push(plan)
      await page.getByRole('button', { name: 'Pièce posée' }).click()
    }
    if (piece) expect(vus.some((a) => Math.abs(a) % 180 !== 0)).toBe(true)
  })
}

for (const largeur of [390, 320]) {
  test(`« Le croisement » ne se coupe pas au milieu d’un mot, à ${largeur} px et texte à 200 %`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 844 })
    await page.goto(`/#circuit=${LETTRES}&nom=Le%20croisement`)
    await page.addStyleTag({ content: 'html{font-size:200% !important}' })
    const lignes = await page.getByRole('heading', { level: 1, name: 'Le croisement' }).evaluate((h) => {
      const texte = document.createTreeWalker(h, NodeFilter.SHOW_TEXT).nextNode()!
      const mot = document.createRange()
      mot.setStart(texte, 3)
      mot.setEnd(texte, texte.textContent!.length)
      return new Set([...mot.getClientRects()].map((r) => Math.round(r.top))).size
    })
    expect(lignes).toBe(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  })
}

test('la première boucle refermée, le guide repart de l’autre côté sans redemander les Y', async ({ page }) => {
  await page.goto('/')
  // Laissé en route sur le dernier rail de la boucle de droite.
  await ecrireMemoire(page, { inventaire: CINQUANTE, montage: { circuit: LETTRES, etape: 14, absentes: [] } })
  await page.goto(`/#circuit=${LETTRES}&nom=Le%20croisement`)
  await page.reload()
  await page.getByRole('button', { name: /^Reprendre le montage : pièce 15 sur 30/ }).click()
  await expect(page.locator('.etape .rang')).toHaveText('Pièce 15 sur 30')
  await page.getByRole('button', { name: 'Pièce posée' }).click()
  await expect(page.locator('.etape .rang')).toHaveText('Pièce 16 sur 30')
  await expect(page.locator('.etape .consigne')).toHaveText(/voie de droite de l’autre Y/)
  // Dans l'autre sens aussi, les Y sont sautés.
  await page.getByRole('button', { name: 'Revenir d’une pièce' }).click()
  await expect(page.locator('.etape .rang')).toHaveText('Pièce 15 sur 30')
})

test('en relief, le train fait le tour et passe deux fois sur les Y', async ({ page }) => {
  test.setTimeout(120_000)
  await ouvrirDepuisLesIdees(page)
  await page.getByRole('button', { name: 'En relief' }).click()
  const sonde = () => page.locator('canvas').evaluate((c) => (c as unknown as { sonde: () => { distance: number; tour: number } | undefined }).sonde())
  await page.getByRole('button', { name: 'Vite' }).click()
  await expect.poll(async () => (await sonde())?.distance ?? 0, { timeout: 90_000 }).toBeGreaterThan(600)
  // Un tour, c'est les deux boucles, et les Y à chaque passage : 4,9 m avec ce coffret.
  expect((await sonde())!.tour).toBeCloseTo(4890, -2)
})

test('« Croiser deux trains » mène à sa fiche, et l’on en revient au même endroit', async ({ page }) => {
  await avec(page, CINQUANTE)
  await page.getByRole('button', { name: 'Mes rails' }).click()
  const entree = page.getByRole('button', { name: 'Croiser deux trains' })
  await entree.scrollIntoViewIfNeeded()
  const haut = () => entree.evaluate((b) => Math.round(b.getBoundingClientRect().top))
  const avant = await haut()
  await entree.click()
  // La page rechargée reste sur cet écran (issue 897).
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Croiser deux trains' })).toBeVisible()
  await page.getByRole('button', { name: 'Retour', exact: true }).click()
  await entree.scrollIntoViewIfNeeded()
  await entree.click()
  const monter = page.getByRole('button', { name: 'Le monter pièce par pièce' })
  await monter.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Le croisement' })).toBeVisible()
  await page.getByRole('button', { name: 'Retour au croisement' }).click()
  await expect(monter).toBeFocused()
  await page.getByRole('button', { name: 'Retour', exact: true }).click()
  // « Mes rails » n'est pas reparti du haut, et le bouton a retrouvé le focus (issue 894).
  await expect(entree).toBeFocused()
  await expect.poll(async () => Math.abs((await haut()) - avant)).toBeLessThanOrEqual(80)
})

test('« Circuits de rêve » rend aussi sa place à « Mes rails »', async ({ page }) => {
  await avec(page, CINQUANTE)
  await page.getByRole('button', { name: 'Mes rails' }).click()
  const entree = page.getByRole('button', { name: 'Circuits de rêve' })
  await entree.click()
  await page.getByRole('button', { name: 'Retour', exact: true }).click()
  await expect(entree).toBeFocused()
  await expect(entree).toBeInViewport()
})
