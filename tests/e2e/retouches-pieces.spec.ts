import { arriver, recharger } from './entree'
import { expect, test, type Page } from '@playwright/test'

/** Les retouches du lot « Les pièces de la maison », après la revue de code et la revue de design. */

const COFFRET_50 = { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10, rampe: 2, pilier: 2 }
const ENCRE = 'rgb(23, 37, 31)'
const ECRANS = [
  { width: 390, height: 844 },
  { width: 320, height: 568 },
  { width: 1280, height: 800 },
]

async function semer(page: Page, state: Record<string, unknown>) {
  await arriver(page)
  await page.evaluate((s) => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: s, version: 0 })), state)
  await recharger(page)
}

const ligne = (page: Page, nom: string) => page.locator('.pieces .piece').filter({ has: page.getByRole('button', { name: `Ajouter une pièce : ${nom}`, exact: true }) })

test('« Mes rails » donne les longueurs au centimètre, et dit d’où viennent celles marquées « environ »', async ({ page }) => {
  await arriver(page)
  await expect(ligne(page, 'Petite droite').locator('small')).toHaveText('environ\u00a010\u00a0cm')
  await expect(ligne(page, 'Très petite droite').locator('small')).toHaveText('environ\u00a05\u00a0cm')
  await expect(ligne(page, 'Droite courte').locator('small')).toHaveText('15\u00a0cm')
  // Trois pièces de même longueur annoncent le même nombre, à un centimètre de la droite courte Ikea (146 mm).
  await expect(ligne(page, 'Passage à niveau').locator('small')).toHaveText('environ\u00a010\u00a0cm')
  for (const nom of ['Aiguillage à gauche', 'Aiguillage à droite', 'Petit pont à arcs']) await expect(ligne(page, nom).locator('small'), nom).toHaveText('environ\u00a014\u00a0cm')
  // Plus aucun chiffre après la virgule dans la liste.
  await expect(page.locator('.pieces small').filter({ hasText: ',' })).toHaveCount(0)

  const note = page.locator('.note').filter({ hasText: 'environ' })
  await expect(note).toContainText('mesurées sur une photo, pas à la règle')
  await expect(note).toContainText('mesurez la pièce à la règle')
  await expect(note).not.toContainText('dixième')
  // Aucun réglage promis : il n'existe pas.
  await expect(note).not.toContainText(/Réglages|corrige/i)
  await expect(page.locator('.note').filter({ hasText: 'aiguillages' })).toContainText('Les aiguillages à gauche et à droite sont pris tout droit pour l’instant')
})

test('« Mes rails » range les vingt-trois pièces sous cinq sous-titres, rampe et pilier avec les ponts', async ({ page }) => {
  await arriver(page)
  await expect(page.locator('h3')).toHaveText(['Droites', 'Courbes', 'Ponts et tunnel', 'Pièces spéciales', 'Décor'])
  await expect(page.locator('.pieces .piece')).toHaveCount(23)
  const rayon = (nom: string) => page.getByRole('list', { name: nom, exact: true })
  await expect(rayon('Ponts et tunnel').locator('.nom')).toHaveText([/^Rampe de pont/, /^Pilier de pont/, /^Petit pont à arcs/, /^Grand pont à trois arcs/, /^Tunnel/])
  await expect(rayon('Droites').locator('.piece')).toHaveCount(7)
  await expect(rayon('Droites').locator('.nom').nth(5)).toHaveText(/^Mini-droite à deux creux/)
  await expect(rayon('Droites').locator('.nom').nth(6)).toHaveText(/^Mini-droite à deux boutons/)
  await expect(rayon('Pièces spéciales').locator('.piece')).toHaveCount(7)
  await expect(rayon('Décor').locator('.piece')).toHaveCount(2)
  // Rien n'est replié, et le bouton de recherche reste après la liste.
  await expect(page.locator('.pieces .piece').last()).toBeVisible()
  const dernier = (await page.locator('.pieces .piece').last().boundingBox())!
  const chercher = (await page.getByRole('button', { name: 'Chercher des circuits' }).boundingBox())!
  expect(chercher.y).toBeGreaterThan(dernier.y)
})

for (const ecran of ECRANS) {
  test(`« Mes rails » à ${ecran.width} × ${ecran.height} : un nom tient en deux lignes au plus, sa longueur en une`, async ({ page }) => {
    await page.setViewportSize(ecran)
    await arriver(page)
    const lignes = await page.locator('.pieces .piece .nom').evaluateAll((noms) =>
      noms.map((nom) => {
        const compter = (noeud: Node) => {
          const etendue = document.createRange()
          etendue.selectNodeContents(noeud)
          return new Set([...etendue.getClientRects()].map((r) => Math.round(r.top))).size
        }
        const petit = nom.querySelector('small')
        return { nom: nom.firstChild?.textContent ?? '', duNom: compter(nom.firstChild!), deLaLongueur: petit ? compter(petit) : 0 }
      }),
    )
    expect(lignes).toHaveLength(23)
    expect(lignes.filter((l) => l.duNom > 2).map((l) => l.nom)).toEqual([])
    expect(lignes.filter((l) => l.deLaLongueur > 1).map((l) => l.nom)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    // Les boutons restent sous le doigt, dans l'écran.
    for (const nom of ['Mini-droite à deux boutons', 'Grand pont à trois arcs', 'Arbre']) {
      const plus = page.getByRole('button', { name: `Ajouter une pièce : ${nom}`, exact: true })
      await plus.scrollIntoViewIfNeeded()
      const b = (await plus.boundingBox())!
      expect(b.x + b.width, nom).toBeLessThanOrEqual(ecran.width)
      expect(Math.min(b.width, b.height), nom).toBeGreaterThanOrEqual(40)
    }
  })
}

test('sur la fiche, le tunnel est à sortir, se reconnaît de « Mes rails » au plan, et ne ressemble pas à la route du passage à niveau', async ({ page }) => {
  await semer(page, { inventaire: { ...COFFRET_50, 'passage-a-niveau': 1, 'clochette-brio': 1, 'droite-72': 2, 'pont-arcs': 1, 'aiguillage-gauche': 1, tunnel: 1, arbre: 2 } })
  // Un ovale : passage à niveau, clochette, très petite droite et droite courte d'un côté ; petit pont, aiguillage et très petite droite de l'autre.
  await page.goto('/#circuit=GGGGPKTCGGGGAYT&nom=Ovale%20de%20la%20maison')
  await expect(page.getByRole('heading', { level: 1, name: 'Ovale de la maison' })).toBeVisible()
  await expect(page.getByText('Ce circuit ne se monte pas tel quel.')).toHaveCount(0)

  // Le plan montre le tunnel : il est dans les pièces à sortir, plus dans ce qui reste.
  const plan = page.locator('.tapis:not(.pour-impression) svg.plan')
  await expect(plan.locator('[data-habit="tunnel"]')).toHaveCount(1)
  const aSortir = page.locator('.liste-pieces').first()
  await expect(aSortir.locator('li').filter({ hasText: 'Tunnel' })).toHaveText(/1\s*Tunnel\s*\(à poser par-dessus\)/)
  await expect(page.getByRole('heading', { name: 'Ce qui reste dans la caisse' })).toBeVisible()
  const ligne = (nom: string) => page.locator('.compte tbody tr').filter({ hasText: nom }).locator('td')
  await expect(ligne('Arbre')).toHaveText(['2', '0', '2'])
  await expect(ligne('Tunnel')).toHaveText(['1', '1', '0'])

  // La même couleur de toit dans la liste et sur le plan, et ce n'est pas le gris de la route.
  const toit = (ou: ReturnType<Page['locator']>) => ou.locator('[data-toit]').evaluate((e) => getComputedStyle(e).fill)
  const surLePlan = await toit(plan.locator('[data-habit="tunnel"]'))
  expect(await toit(aSortir.locator('li').filter({ hasText: 'Tunnel' }))).toBe(surLePlan)
  const route = await plan.locator('[data-dessous="passage"] rect').evaluate((e) => getComputedStyle(e).fill)
  expect(surLePlan).not.toBe(route)
  // Deux bouches en arche, sur le plan comme dans la liste.
  await expect(plan.locator('[data-habit="tunnel"] [data-bouche]')).toHaveCount(2)
  await expect(aSortir.locator('li').filter({ hasText: 'Tunnel' }).locator('[data-bouche]')).toHaveCount(2)
  // La note montre le dessin du tunnel et le nomme : plus de « toit gris ».
  const note = page.locator('.note').filter({ hasText: 'tunnel' })
  await expect(note).toContainText('Le toit violet')
  await expect(note).not.toContainText('gris')
  await expect(note.locator('svg.picto [data-toit]')).toHaveCount(1)

  // Ce qui dépasse du rail est cerné d'un trait sombre : il se voit sur le feutre comme sur le bois.
  const trait = (selecteur: string) => plan.locator(selecteur).first().evaluate((e) => getComputedStyle(e).stroke)
  expect(await trait('[data-dessous="passage"] rect')).toBe(ENCRE)
  expect(await trait('[data-habit="clochette"] [data-cloche]')).toBe(ENCRE)
  expect(await trait('[data-habit="pont-arcs"] path')).toBe(ENCRE)
  expect(await trait('[data-habit="tunnel"] [data-toit]')).toBe(ENCRE)

  // La branche de l'aiguillage : le bois s'arrête avant le bord, la coupe est fermée d'un liseré.
  for (const branche of [plan.locator('[data-dessous="aiguillage-gauche"]'), aSortir.locator('li').filter({ hasText: 'Aiguillage' }).locator('[data-branche]')]) {
    const [bord, bois] = await branche.locator('path').evaluateAll((traces) => traces.slice(0, 2).map((t) => (t as SVGPathElement).getTotalLength()))
    expect(bois!).toBeLessThan(bord! - 1)
  }
})

test('sur les cartes des idées, clochette, route et arcs gardent une taille qu’on voit', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await semer(page, { inventaire: { ...COFFRET_50, 'passage-a-niveau': 1, 'clochette-brio': 1, 'droite-72': 1, 'pont-arcs': 1 } })
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  /** Largeur à l'écran, en pixels, du trait d'un élément du plan. */
  const traits = (selecteur: string) =>
    page.locator(`.idee ${selecteur}`).evaluateAll((elements) =>
      elements.map((e) => {
        const m = (e as SVGGraphicsElement).getScreenCTM()!
        const style = getComputedStyle(e)
        return { couleur: style.stroke, trait: parseFloat(style.strokeWidth) * Math.hypot(m.a, m.b), taille: Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height) }
      }),
    )
  const cloches = await traits('[data-habit="clochette"] [data-cloche]')
  expect(cloches.length).toBeGreaterThan(0)
  for (const c of cloches) {
    expect(c.taille).toBeGreaterThanOrEqual(9)
    expect(c.couleur).toBe(ENCRE)
    expect(c.trait).toBeGreaterThanOrEqual(1)
  }
  // La cloche et son pied tiennent dans la carte, sur les grands circuits aussi.
  const coupees = await page.locator('.idee [data-pied]').evaluateAll((pieds) =>
    pieds.filter((p) => {
      const c = (p as SVGElement).ownerSVGElement!.getBoundingClientRect()
      const r = p.getBoundingClientRect()
      return r.left < c.left - 0.5 || r.right > c.right + 0.5 || r.top < c.top - 0.5 || r.bottom > c.bottom + 0.5
    }).length,
  )
  expect(coupees).toBe(0)
  const arcs = await traits('[data-habit="pont-arcs"] path')
  expect(arcs.length).toBeGreaterThan(0)
  // Le liseré sombre dessous, la couleur dessus : au moins 2,5 pixels de couleur, et un liseré qui dépasse.
  for (const a of arcs.filter((x) => x.couleur !== ENCRE)) expect(a.trait).toBeGreaterThanOrEqual(2.5)
  for (const a of arcs.filter((x) => x.couleur === ENCRE)) expect(a.trait).toBeGreaterThanOrEqual(4)
  expect(arcs.some((a) => a.couleur === ENCRE)).toBe(true)
  const routes = await traits('[data-dessous="passage"] rect')
  expect(routes.length).toBeGreaterThan(0)
  for (const p of routes) {
    expect(p.couleur).toBe(ENCRE)
    expect(p.trait).toBeGreaterThanOrEqual(1)
  }
})

test('« Modifier ce circuit » sur une idée habillée prévient : pièces spéciales devenues droites, et droites qui manquent', async ({ page }) => {
  // La caisse a de quoi monter l'ovale habillé, mais deux droites courtes seulement.
  await semer(page, { inventaire: { 'courbe-grande': 8, 'droite-courte': 2, 'passage-a-niveau': 2, 'droite-72': 2 } })
  await page.goto('/#circuit=GGGGPTPTGGGGCC&nom=Ovale%20du%20passage')
  await expect(page.getByRole('heading', { level: 1, name: 'Ovale du passage' })).toBeVisible()
  await expect(page.getByText('Il manque des pièces dans la caisse')).toHaveCount(0)
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  await expect(page.getByText('La boucle est fermée !')).toBeVisible()
  const avis = page.locator('.atelier .refait')
  await expect(avis).toContainText('Dans l’atelier, les pièces spéciales deviennent des droites ordinaires.')
  await expect(avis).toContainText('Il manque 2\u00a0droites courtes dans la caisse.')
  await expect(avis).toBeInViewport({ ratio: 1 })
  // Le souvenir est gardé avec le brouillon : le message survit à la fermeture de la page.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.brouillon.refait)).toBe(true)
  // On retire deux pièces : la palette revient, le manque diminue et reste dit.
  await page.getByRole('button', { name: 'Retirer la dernière pièce' }).click()
  await expect(page.locator('.atelier .refait')).toContainText('Il manque 1\u00a0droite courte dans la caisse.')
  await expect(page.locator('.atelier .palette')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})

test('« Modifier ce circuit » sur un circuit ordinaire ne dit rien de tel', async ({ page }) => {
  await semer(page, { inventaire: { 'courbe-grande': 8, 'droite-courte': 2 } })
  await page.goto('/#circuit=GGGGCGGGGC&nom=Ovale')
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  await expect(page.getByText('La boucle est fermée !')).toBeVisible()
  await expect(page.locator('.atelier .refait')).toHaveCount(0)
})

test('sur le plan, la clochette est une cloche debout sur son pied de bois, pas un point posé à côté de la voie', async ({ page }) => {
  await semer(page, { inventaire: { ...COFFRET_50, 'clochette-brio': 2 } })
  // Deux clochettes face à face : la voie y court dans un sens puis dans l'autre.
  await page.goto('/#circuit=GGGGKGGGGK&nom=Deux%20cloches')
  const plan = page.locator('.tapis:not(.pour-impression) svg.plan')
  await expect(plan.locator('[data-cloche]')).toHaveCount(2)
  for (let i = 0; i < 2; i++) {
    const vue = await plan.locator('[data-cloche]').nth(i).evaluate((e) => {
      const m = (e as SVGGraphicsElement).getScreenCTM()!
      const r = e.getBoundingClientRect()
      return { penche: Math.atan2(m.b, m.a), large: r.width }
    })
    expect(Math.abs(vue.penche)).toBeLessThan(0.01)
    expect(vue.large).toBeGreaterThanOrEqual(12)
  }
  // Le pied touche la voie et porte la cloche : ils se lisent d'un seul tenant.
  const pied = plan.locator('[data-dessous="clochette"] [data-pied]')
  await expect(pied).toHaveCount(2)
  const couleur = await pied.first().evaluate((e) => getComputedStyle(e).fill)
  expect(couleur).toBe('rgb(230, 200, 143)')
})
