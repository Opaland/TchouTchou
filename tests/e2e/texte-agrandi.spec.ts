import { arriver, jeNeLaTrouvePas, passerLePlateau, remplirCaisse } from './entree'
import { semerAuPremierChargement } from './memoire'
import { expect, test, type Page } from '@playwright/test'

/** Un petit téléphone, texte à 200 % : les idées et la fiche ne défilent pas de côté (issues 745 et 734). */

const largeurDePage = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth)

async function ouvrir(page: Page, largeur: number) {
  await page.setViewportSize({ width: largeur, height: 700 })
  await arriver(page)
  await remplirCaisse(page, 1, { 'aiguillage-y': 2, 'aiguillage-y-boutons': 2 })
}

for (const largeur of [320, 390]) {
  test(`à ${largeur} px, les idées et leurs cartes restent dans la largeur`, async ({ page }) => {
    await ouvrir(page, largeur)
    // La page d'accueil, ce sont les idées.
    await page.goto('/')
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    await expect(page.locator('.idee')).toHaveCount(6)
    await expect.poll(() => largeurDePage(page)).toBeLessThanOrEqual(largeur)
    const debordent = await page.locator('.idee').evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth).map((e) => `${e.scrollWidth} pour ${e.clientWidth}`))
    expect(debordent).toEqual([])
  })
}

// La taille grossie par la page (`html`), ou par le réglage du navigateur, que les largeurs en `rem` des `@media` suivent.
for (const [largeur, comment, taille] of [[390, 'de la page', 200], [412, 'de la page', 200], [390, 'de la page', 130], [352, 'de la page', 115], [320, 'du navigateur', 200], [390, 'du navigateur', 200]] as const) {
  test(`« Mes circuits » à ${largeur} px, texte ${comment} à ${taille} % : plans, noms et cœurs tiennent dans leur carte`, async ({ page }, info) => {
    test.skip(info.project.name !== 'telephone')
    await page.setViewportSize({ width: largeur, height: 844 })
    if (comment === 'du navigateur') await (await page.context().newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: (16 * taille) / 100 } })
    const rails = (n: number) => Array.from({ length: n }, () => ({ piece: 'courbe-grande', sens: 1 }))
    const droites = Array.from({ length: 2 }, () => ({ piece: 'droite-longue' }))
    await semerAuPremierChargement(page, {
      inventaire: { 'courbe-grande': 16, 'droite-longue': 4 },
      favoris: [
        { circuit: { id: 'a', nom: 'Le petit tour', elements: rails(8) }, ajoute: 1 },
        { circuit: { id: 'b', nom: 'Le grand contournement', elements: [...droites, ...rails(4), ...droites, ...rails(4)] }, ajoute: 2, monte: { dernier: 1764547200000, fois: 2 } },
      ],
    })
    await page.goto('/')
    await page.getByRole('button', { name: 'Mes circuits' }).click()
    if (comment === 'de la page') await page.addStyleTag({ content: `html { font-size: ${taille}% !important }` })
    await expect(page.locator('.idee')).toHaveCount(2)
    const coupes = () =>
      page.locator('.idee').evaluateAll((cartes) =>
        cartes.flatMap((c) => {
          const { left, right } = c.getBoundingClientRect()
          return [...c.querySelectorAll('.apercu, .resume, .resume *, .coeur')].flatMap((e) => {
            const b = e.getBoundingClientRect()
            return b.right > right + 0.5 || b.left < left - 0.5 || e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 ? [`${e.className || e.tagName} : ${Math.round(b.right - right)}`] : []
          })
        }),
      )
    await expect.poll(coupes).toEqual([])
    expect(await largeurDePage(page)).toBeLessThanOrEqual(largeur)
  })
}

test('« Mes circuits » au texte ordinaire : deux cartes de front sur un téléphone', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone')
  const G = { piece: 'courbe-grande', sens: 1 }
  await semerAuPremierChargement(page, { inventaire: { 'courbe-grande': 16 }, favoris: ['a', 'b'].map((id) => ({ circuit: { id, nom: id, elements: Array(8).fill(G) }, ajoute: 1 })) })
  await page.goto('/')
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  for (const width of [352, 390, 412, 540]) {
    await page.setViewportSize({ width, height: 844 })
    const [a, b] = await page.locator('.idee').evaluateAll((l) => l.map((e) => e.getBoundingClientRect().top))
    expect(b, `à ${width} px`).toBe(a)
  }
})

test('à 320 px, la fiche, ses listes et la vue en relief restent dans la largeur', async ({ page }) => {
  await ouvrir(page, 320)
  await page.goto('/#circuit=LHFGGGGLHFGGGG&nom=Rond')
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  await page.getByRole('button', { name: 'Je ne l’ai pas : Y à un bouton' }).click()
  await expect.poll(() => largeurDePage(page)).toBeLessThanOrEqual(320)
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.getByRole('button', { name: 'Vite' })).toBeVisible()
  await expect.poll(() => largeurDePage(page)).toBeLessThanOrEqual(320)
  // Rien dans la scène ne sort de la scène, et le levier ne couvre ni « Gare » ni les boutons ronds.
  const boites = await page.locator('.scene').evaluate((scene) => {
    const b = (e: Element) => e.getBoundingClientRect()
    const s = b(scene)
    const boutons = [...scene.querySelectorAll('button, .voyage')].filter((e) => e.getClientRects().length > 0)
    const sortis = boutons.filter((e) => b(e).left < s.left || b(e).right > s.right).map((e) => e.textContent || e.getAttribute('aria-label'))
    const levier = b(scene.querySelector('.levier')!)
    const couverts = [...scene.querySelectorAll('.rond, .va-gare, .voyage')]
      .filter((e) => b(e).bottom > levier.top && b(e).top < levier.bottom && b(e).right > levier.left && b(e).left < levier.right)
      .map((e) => e.textContent || e.getAttribute('aria-label'))
    return { sortis, couverts }
  })
  expect(boites).toEqual({ sortis: [], couverts: [] })
})

test('à 320 px, le tableau empilé garde ses rôles et dit chaque nombre', async ({ page }) => {
  await ouvrir(page, 320)
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  const ligne = page.getByRole('row', { name: /Grande courbe/ })
  await expect(ligne.getByRole('cell')).toHaveText(['16', '8', '8'])
  expect(await ligne.getByRole('cell').evaluateAll((l) => l.map((e) => getComputedStyle(e, '::before').content))).toEqual(['"J’ai"', '"Il prend"', '"Il reste"'])
})

test('à 320 px, « Mes rails » reste dans la largeur et le menu répond', async ({ page }) => {
  await ouvrir(page, 320)
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
  await expect.poll(() => largeurDePage(page)).toBeLessThanOrEqual(320)
  // Chaque compteur tient dans sa ligne, et ses deux boutons restent assez grands pour un doigt.
  const compteurs = await page.locator('.piece, .vehicule').evaluateAll((l) =>
    l.filter((e) => e.scrollWidth > e.clientWidth || [...e.querySelectorAll('button')].some((b) => Math.min(b.offsetWidth, b.offsetHeight) < 44)).map((e) => e.textContent),
  )
  expect(compteurs).toEqual([])
  await page.locator('nav.train button', { hasText: 'Idées' }).click({ timeout: 5000 })
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
})

test('sur grand écran à 200 %, aucun mot n’est coupé sous les pièces de l’atelier', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await arriver(page)
  // Le tiroir bien rempli : huit pièces de front, chacune dans sa colonne.
  await remplirCaisse(page, 1, { 'droite-240': 1, 'droite-108': 1, 'droite-72': 1, 'passage-a-niveau': 1, 'clochette-brio': 1, 'pont-arcs': 1, 'grand-pont': 1, 'plaque-tournante': 1, 'aiguillage-gauche': 1 })
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Inventer un circuit' }).click()
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  await page.getByRole('button', { name: 'Autres rails' }).click()
  await expect(page.locator('.geste .quoi').filter({ hasText: 'clochette' })).toBeVisible()
  const coupes = await page.locator('.geste .quoi').evaluateAll((l) =>
    l.flatMap((e) => {
      const texte = e.firstChild!
      return [...texte.textContent!.matchAll(/\S+/g)].filter((mot) => {
        const r = document.createRange()
        r.setStart(texte, mot.index)
        r.setEnd(texte, mot.index + mot[0].length)
        return r.getClientRects().length > 1
      }).map((mot) => mot[0])
    }),
  )
  expect(coupes).toEqual([])
})

for (const [largeur, hauteur] of [[320, 568], [390, 664], [390, 844]] as const) {
  test(`à ${largeur} × ${hauteur} et 200 %, en relief et dans la locomotive, rien ne couvre le compteur ni « Gare »`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.goto('/#circuit=MLNDDCDDCDDCCCLGGCGGCGG&nom=Le%20huit')
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    await page.getByRole('button', { name: 'En relief' }).click()
    await expect(page.getByRole('button', { name: 'Vite' })).toBeVisible()
    await expect(page.locator('.scene .voyage')).toBeVisible()
    // Ce qui recouvre le compteur ou « Gare », et ce qui sort de l'image.
    const couverts = () =>
      page.locator('.scene').evaluate((scene) => {
        const boites = (s: string) => [...scene.querySelectorAll(s)].filter((e) => e.getClientRects().length > 0).map((e) => ({ nom: e.className, b: e.getBoundingClientRect() }))
        const s = scene.getBoundingClientRect()
        const dessus = boites('.commandes .aide, .levier, .pile button, .rond, .mini-carte')
        return boites('.voyage, .va-gare').flatMap((g) => [
          ...(g.b.left < s.left - 1 || g.b.right > s.right + 1 ? [`${g.nom} hors de l’image`] : []),
          ...dessus
            .filter(({ b }) => b.bottom > g.b.top + 1 && b.top < g.b.bottom - 1 && b.right > g.b.left + 1 && b.left < g.b.right - 1)
            .map((d) => `${d.nom} sur ${g.nom}`),
        ])
      })
    await expect.poll(couverts).toEqual([])
    await page.getByRole('button', { name: 'Locomotive', exact: true }).or(page.getByRole('button', { name: 'Dans la locomotive' })).first().click()
    await expect(page.locator('.scene .mini-carte')).toBeVisible()
    await expect.poll(couverts).toEqual([])
  })
}

for (const [largeur, hauteur, zoom] of [[568, 320, 200], [667, 375, 200], [844, 390, 200], [844, 390, 150], [932, 430, 200]] as const) {
  test(`couché à ${largeur} × ${hauteur} et ${zoom} %, aide, vitesses, pupitre et compteur ne se recouvrent pas (issue 809)`, async ({ page }, info) => {
    test.skip(info.project.name !== 'telephone')
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.goto('/#circuit=MLNDDCDDCDDCCCLGGCGGCGG&nom=Le%20huit')
    await page.addStyleTag({ content: `html { font-size: ${zoom}% !important }` })
    await page.getByRole('button', { name: 'En relief' }).click()
    await expect(page.getByRole('button', { name: 'Vite' })).toBeVisible()
    await expect(page.locator('.scene .voyage')).toBeVisible()
    // Les commandes peintes deux à deux, et ce qui sort de l'image.
    const defauts = () =>
      page.locator('.scene').evaluate((scene) => {
        const s = scene.getBoundingClientRect()
        const boites = [...scene.querySelectorAll('.rond, .voyage, .va-gare, .mini-carte, .commandes .aide, .levier, .vers-pupitre, .avertisseur, .compteur, .manette')]
          .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden')
          .map((e) => ({ nom: e.getAttribute('class')!.split(' ')[0], b: e.getBoundingClientRect() }))
        return boites.flatMap((a, i) => [
          ...(a.b.left < s.left - 1 || a.b.right > s.right + 1 || a.b.top < s.top - 1 || a.b.bottom > s.bottom + 1 ? [`${a.nom} hors de l’image`] : []),
          ...boites
            .slice(i + 1)
            .filter(({ b }) => b.bottom > a.b.top + 1 && b.top < a.b.bottom - 1 && b.right > a.b.left + 1 && b.left < a.b.right - 1)
            .map((d) => `${d.nom} sur ${a.nom}`),
        ])
      })
    await expect.poll(defauts).toEqual([])
    await page.getByRole('button', { name: 'Locomotive', exact: true }).or(page.getByRole('button', { name: 'Dans la locomotive' })).first().click()
    await expect(page.locator('.scene .mini-carte')).toBeVisible()
    await expect.poll(defauts).toEqual([])
    await page.getByRole('button', { name: 'Pupitre : poste de conduite' }).click()
    await expect(page.locator('.scene .compteur')).toBeVisible()
    await expect.poll(defauts).toEqual([])
    // Ce qui conduit reste à la taille d'un doigt d'enfant.
    for (const q of [...[-1, 0, 1, 2, 3].map((c) => `.manette [data-cran="${c}"]`), '.avertisseur', '.vers-pupitre:not(.vers-vue-douce)', '.vers-vue-douce', '.va-gare']) {
      const b = (await page.locator(q).boundingBox())!
      expect(Math.min(b.width, b.height), q).toBeGreaterThanOrEqual(60)
    }
  })
}

test('à 390 px et texte à 200 %, aucune étape du guide ne sort de la page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#circuit=LLGGGGMNGGGG&nom=Colline')
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '225%'
  })
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  // Un rail droit, une courbe, l'appui du pont, puis la rampe : les consignes aux mots les plus longs.
  for (let i = 1; i <= 8; i++) {
    await expect(page.locator('.etape .rang')).toHaveText(`Pièce ${i} sur 13`)
    expect(await largeurDePage(page)).toBeLessThanOrEqual(390)
    if (i === 8) break
    await page.waitForTimeout(1100)
    await page.getByRole('button', { name: 'Pièce posée' }).click()
  }
})

// La taille grossie par la page, ou par le réglage du navigateur : la fête, avec son convoi, élargissait le cadre du bravo.
for (const comment of ['de la page', 'du navigateur'] as const) {
  test(`fin du guide à 320, texte ${comment} à 200 %, avec des pièces manquantes : le bravo se lit en entier (issue 1102)`, async ({ page }, info) => {
    test.skip(info.project.name !== 'telephone')
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto('/#circuit=GGGGGGGG&nom=Circuit')
    if (comment === 'du navigateur') await (await page.context().newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: 32 } })
    else await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    await page.getByRole('button', { name: 'Monter ce circuit' }).click()
    await passerLePlateau(page)
    for (let i = 0; i < 8; i++) {
      await page.waitForTimeout(500)
      if (i === 0) await jeNeLaTrouvePas(page)
      else await page.getByRole('button', { name: 'Pièce posée' }).click()
    }
    await page.waitForTimeout(1200)
    await page.getByRole('button', { name: 'On l’a monté !' }).click()
    await expect(page.locator('.fete .rappel')).toBeVisible()
    const coupes = await page.locator('.fete.avis').evaluate((cadre) => {
      const droite = cadre.getBoundingClientRect().right
      return [...cadre.querySelectorAll('p, p *, .fanion, .convoi')].filter((e) => e.getBoundingClientRect().right > droite + 0.5).map((e) => `${e.tagName}.${e.getAttribute('class')} ${Math.round(e.getBoundingClientRect().right - droite)}`)
    })
    await page.screenshot({ path: info.outputPath('fete-texte-double.png'), fullPage: true })
    expect(coupes).toEqual([])
    expect(await largeurDePage(page)).toBeLessThanOrEqual(320)
  })
}
