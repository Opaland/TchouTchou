import { expect, test, type Locator, type Page } from '@playwright/test'
import { decoder } from '../../src/domaine/partage'
import { arriver, remplirCaisse } from './entree'
import { semerAuPremierChargement } from './memoire'

// Les constats bas de la version 1.16.0 : l'atelier, le cadran, les cartes d'idées.

const CAISSE = { 'courbe-grande': 12, 'courbe-petite': 6, 'droite-longue': 8, 'droite-courte': 4 }
const AUTRES = { ...CAISSE, 'passage-a-niveau': 1, 'droite-108': 2 }
const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true })
const cadran = (page: Page) => page.locator('.atelier [data-aide="tour"]')
const etat = (page: Page) => page.locator('.atelier .etat')
async function ouvrir(page: Page, lettres: string, inventaire: Record<string, number> = CAISSE) {
  await semerAuPremierChargement(page, { inventaire, atelier: true, brouillon: { elements: lettres ? decoder(lettres)! : [], nom: '' } })
  await page.goto('/')
  await expect(page.locator('.atelier')).toBeVisible()
}
const point = (page: Page, x: number, y: number) =>
  page.locator('.atelier .plan').first().evaluate((svg: SVGSVGElement, [x, y]) => {
    const p = new DOMPoint(x, -y!).matrixTransform(svg.getScreenCTM()!)
    return { x: p.x, y: p.y }
  }, [x, y] as const)

test('issue 1004 : le vide se dit pareil dans le bandeau et dans le panneau', async ({ page }) => {
  // Au plus étroit : le nombre plus long ne fait pas passer la phrase à la ligne.
  await page.setViewportSize({ width: 320, height: 640 })
  await ouvrir(page, 'LLL')
  const hauteur = () => etat(page).evaluate((e: HTMLElement) => [e.offsetHeight, e.querySelector('strong')!.getClientRects().length])
  const avant = await hauteur()
  await expect(etat(page)).toContainText(/Encore 62\scm/)
  await bouton(page, 'Boucher le trou').click()
  await expect(page.getByRole('region', { name: 'Boucher le trou' })).toContainText(/il manque 61,5\scm/)
  await expect(etat(page)).toContainText(/Encore 61,5\scm/)
  expect(await hauteur()).toEqual(avant)
  await bouton(page, 'Revenir aux pièces').click()
  await expect(etat(page)).toContainText(/Encore 62\scm/)
  await cadran(page).click()
  await expect(etat(page)).toContainText(/Encore 61,5\scm/)
})

for (const [largeur, texte] of [[390, 100], [320, 100], [320, 200]] as const) {
  test(`issue 1005 : à ${largeur} px, texte à ${texte} %, le rail tiré et son étiquette restent à l’écran`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 844 })
    await ouvrir(page, 'LCL')
    await page.addStyleTag({ content: `html { font-size: ${texte === 100 ? 112.5 : 200}% !important }` })
    const p = await point(page, 278, 0)
    const tapis = (await page.locator('.atelier .tapis').boundingBox())!
    await page.mouse.move(p.x, p.y)
    await page.mouse.down()
    for (const y of [tapis.y + tapis.height / 2, tapis.y + tapis.height + 60])
      for (const x of [largeur - 5, largeur / 2, 5]) {
        await page.mouse.move(x, y, { steps: 3 })
        for (const quoi of ['.picto', 'span']) {
          const r = (await page.locator(`.rail-tire > ${quoi}`).boundingBox())!
          expect(r.x, `${quoi} à ${x}`).toBeGreaterThanOrEqual(0)
          expect(r.x + r.width, `${quoi} à ${x}`).toBeLessThanOrEqual(largeur)
          if (x === largeur / 2) expect(Math.abs(r.x + r.width / 2 - x), quoi).toBeLessThan(2)
        }
      }
    // Tout en haut, il n'y a plus de place au-dessus du doigt : le rail se met à côté, entier.
    for (const x of [largeur - 5, largeur / 2, 5]) {
      await page.mouse.move(x, 3, { steps: 3 })
      for (const quoi of ['.picto', 'span']) {
        const r = (await page.locator(`.rail-tire > ${quoi}`).boundingBox())!
        expect(r.y, `${quoi} en haut, à ${x}`).toBeGreaterThanOrEqual(0)
        expect(r.x, `${quoi} en haut, à ${x}`).toBeGreaterThanOrEqual(0)
        expect(r.x + r.width, `${quoi} en haut, à ${x}`).toBeLessThanOrEqual(largeur)
      }
    }
    await page.keyboard.press('Escape')
    await page.mouse.up()
  })
}

test('issue 1006 : le rail tiré est détouré, et l’original pâlit jusqu’à ce qu’on lâche', async ({ page }) => {
  await ouvrir(page, 'LCL')
  const opacites = () => page.locator('.atelier .plan [data-rail]').evaluateAll((l) => l.map((e) => Number(getComputedStyle(e).opacity)))
  // Le dernier rail posé, et ceux d'avant : tous pleins.
  expect(await opacites()).toEqual([1, 1, 1])
  const p = await point(page, 278, 0)
  await page.mouse.move(p.x, p.y)
  await page.mouse.down()
  await page.mouse.move(p.x + 30, p.y + 30, { steps: 4 })
  expect(await page.locator('.rail-tire .picto').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgba(0, 0, 0, 0)')
  await expect.poll(opacites).toEqual([1, 0.35, 1])
  await page.keyboard.press('Escape')
  await expect.poll(opacites).toEqual([1, 1, 1])
  await page.mouse.up()
})

test('issue 1006 : sur la boucle finie aussi, l’original pâlit', async ({ page }) => {
  await ouvrir(page, 'GGGGGGG')
  await page.getByRole('button', { name: /^Grande courbe à gauche/ }).click()
  await expect(page.locator('.atelier.gele')).toHaveCount(0)
  await expect(etat(page)).toContainText('La boucle est fermée')
  const p = await point(page, -60, 401)
  await page.mouse.move(p.x, p.y)
  await page.mouse.down()
  await page.mouse.move(p.x + 30, p.y + 30, { steps: 4 })
  await expect(page.locator('.atelier .plan [data-rail][opacity="0.35"]')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.locator('.atelier .plan [data-rail][opacity="0.35"]')).toHaveCount(0)
  await page.mouse.up()
})

const palette = (page: Page) => page.locator('.palette').evaluate((e) => e.getBoundingClientRect().y)
/** Les aides cachées, la palette serait au même endroit. */
async function rienNePousse(page: Page) {
  const avec = await palette(page)
  const cache = await page.addStyleTag({ content: '.aides-atelier { display: none !important }' })
  expect(await palette(page)).toBeCloseTo(avec, 0)
  await cache.evaluate((e) => (e as Element).remove())
}

for (const [largeur, hauteur, caisse] of [[390, 844, AUTRES], [412, 839, AUTRES], [390, 780, AUTRES], [390, 700, CAISSE], [360, 740, CAISSE]] as const) {
  test(`issue 1007 : ${largeur} × ${hauteur}${caisse === AUTRES ? ', avec les « Autres rails »' : ''} : le cadran se voit en entier, au-dessus d’« Annuler »`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await ouvrir(page, 'GG', caisse)
    const r = (await cadran(page).boundingBox())!
    expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(60)
    expect(r.y + r.height).toBeLessThanOrEqual((await bouton(page, 'Annuler').boundingBox())!.y)
    for (const nom of ['Annuler', 'Refaire']) expect((await bouton(page, nom).boundingBox())!.height).toBeGreaterThanOrEqual(60)
    await rienNePousse(page)
    await expect(cadran(page)).toHaveAccessibleName(/^2\/8 de tour\. Pourquoi ça ferme/)
  })
}

for (const [largeur, hauteur] of [[390, 844], [390, 932], [320, 844]] as const) {
  test(`issue 1007 : ${largeur} × ${hauteur}, texte à 200 % : le cadran passe sous les outils et n’éloigne plus la palette`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await ouvrir(page, 'GG')
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    await expect(page.locator('.aides-dessous [data-aide="tour"]')).toBeVisible()
    await rienNePousse(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  })
}

test('issue 1008 : le compte n’est pas entier : le dessin seul, sans nombre à virgule', async ({ page }) => {
  await ouvrir(page, 'Gg')
  await expect(cadran(page).locator('[data-aiguille]')).toHaveAttribute('transform', 'rotate(-67.5)')
  await expect(cadran(page)).not.toContainText(/\d/)
  await expect(cadran(page)).toHaveAccessibleName(/^Un huitième et demi de tour\. Pourquoi ça ferme/)
  await cadran(page).click()
  await expect(page.locator('.pourquoi .cadran-carte')).toContainText('Le train a tourné à gauche.')
  // Hors de « Pour les grands », aucune phrase ne dépasse dix mots.
  const longues = await page.locator('.pourquoi').evaluate((e) =>
    [...e.querySelectorAll('.cadran-carte p, .cadran-regles li')].flatMap((p) => p.textContent!.split(/(?<=[.!?])\s/)).filter((f) => f.split(/\s+/).filter((m) => /[\p{L}\d]/u.test(m)).length > 10),
  )
  expect(longues).toEqual([])
})

test('issue 1009 : sur la fiche, « Pourquoi ça ferme ? » est une cible de 60 px', async ({ page }) => {
  await page.goto('/#circuit=GGGGLLGGGGLL&nom=Ovale')
  expect((await page.locator('.pourquoi-fiche > summary').boundingBox())!.height).toBeGreaterThanOrEqual(60)
})

test('issue 1010 : l’ordre des idées tient après un rechargement ; abîmé, il est ignoré', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  const tri = page.getByRole('combobox', { name: 'Ranger les idées' })
  const ordre = () => page.locator('.idee').evaluateAll((l) => l.map((e) => e.getAttribute('data-carte')))
  const depart = await ordre()
  await tri.focus()
  await page.keyboard.press('ArrowDown')
  await expect(tri).toHaveValue('long')
  const range = await ordre()
  expect(range).not.toEqual(depart)
  await page.goto('/')
  await page.reload()
  await expect(page.locator('.idee')).toHaveCount(6)
  await expect(tri).toHaveValue('long')
  expect(await ordre()).toEqual(range)
  await page.evaluate(() => localStorage.setItem('tchoutchou-tri-idees-v1', '{"lon'))
  await page.reload()
  await expect(tri).toHaveValue('ordre')
  expect(await ordre()).toEqual(depart)
})

const trace = (plan: Locator) => plan.locator('[data-rail]').evaluateAll((l) => l.map((g) => g.querySelector('path[stroke-width]')!.getAttribute('d')))

test('issue 1011 : gardé puis retourné, le circuit se dessine retourné sur sa carte d’idée', async ({ page }) => {
  await arriver(page)
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  // La première idée qui n'est pas la même dans un miroir.
  let id = ''
  let endroit: (string | null)[] = []
  for (const carte of await page.locator('.idee').evaluateAll((l) => l.map((e) => e.getAttribute('data-carte')!))) {
    endroit = await trace(page.locator(`.idee[data-carte="${carte}"] .plan`))
    await page.locator(`.idee[data-carte="${carte}"] .apercu`).click()
    await expect(page.locator('.mesures-tour')).toBeVisible()
    if ((await bouton(page, 'Miroir').count()) > 0) {
      id = carte
      break
    }
    await page.goBack()
  }
  expect(id).not.toBe('')
  await page.getByRole('button', { name: /^Garder/ }).first().click()
  await bouton(page, 'Miroir').click()
  await expect(page.locator('.bloc-miroir [role=status]')).toContainText('Retourné')
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  const plan = page.locator(`.idee[data-carte="${id}"] .plan`)
  await expect(plan).toBeVisible()
  const carte = await trace(plan)
  expect(carte).not.toEqual(endroit)
  await page.locator(`.idee[data-carte="${id}"] .apercu`).click()
  await bouton(page, 'Miroir').click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(plan).toBeVisible()
  expect(await trace(plan)).toEqual(endroit)
})
