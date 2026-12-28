import { arriver, recharger } from './entree'
import { expect, test, type Page } from '@playwright/test'

/** Le lot « Les pièces de la maison » : compter les pièces photographiées, et les retrouver dans une idée de circuit. */

const COFFRET_50 = { 'courbe-grande': 16, 'courbe-petite': 10, 'droite-longue': 10, 'droite-courte': 10, rampe: 2, pilier: 2 }
const NOUVELLES = [
  'Très grande droite',
  'Petite droite',
  'Très petite droite',
  'Mini-droite à deux creux',
  'Mini-droite à deux boutons',
  'Aiguillage à gauche',
  'Aiguillage à droite',
  'Y à un bouton',
  'Y à deux boutons',
  'Passage à niveau',
  'Rail à clochette',
  'Petit pont à arcs',
  'Grand pont à trois arcs',
  'Plaque tournante',
]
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

const caisse = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.inventaire as Record<string, number>)

/** Les espaces ordinaires là où le français en veut une insécable, dans tout ce qui est écrit à l'écran. */
function espacesFautives(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const fautes: string[] = []
    const lecteur = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = lecteur.nextNode(); n; n = lecteur.nextNode()) {
      const texte = n.textContent?.trim() ? (n.parentElement?.textContent ?? '') : ''
      if (/ [!?:;»]|« |\d (cm|m|rails?|fois|pièces?|piliers?)(?![\p{L}\d])|n° \d/u.test(texte) && !fautes.includes(texte)) fautes.push(texte)
    }
    return fautes
  })
}

const deborde = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test('« Mes rails » compte une plaque tournante, une clochette et deux aiguillages, et s’en souvient', async ({ page }) => {
  await arriver(page)
  const ligne = (nom: string) => page.locator('.pieces .piece').filter({ has: page.getByRole('button', { name: `Ajouter une pièce : ${nom}`, exact: true }) })
  for (const nom of NOUVELLES) {
    await expect(ligne(nom), nom).toHaveCount(1)
    // Un dessin, pas un cadre vide ni le dessin par défaut : chaque pièce nouvelle a le sien.
    expect(await ligne(nom).locator('svg.picto g > *').count(), nom).toBeGreaterThan(1)
  }
  const dessins = await page.locator('.pieces .piece svg.picto').evaluateAll((svgs) => svgs.map((s) => s.innerHTML))
  expect(new Set(dessins).size).toBe(dessins.length)

  await page.getByRole('button', { name: 'Ajouter une pièce : Plaque tournante' }).click()
  await page.getByRole('button', { name: 'Ajouter une pièce : Rail à clochette' }).click()
  for (const cote of ['gauche', 'droite']) await page.getByRole('button', { name: `Ajouter une pièce : Aiguillage à ${cote}` }).click()
  await expect(page.getByLabel('Nombre de pièces : Plaque tournante')).toHaveValue('1')
  await expect(page.getByLabel('Nombre de pièces : Rail à clochette')).toHaveValue('1')
  // La plaque tournante est un rail comme un autre : les circuits la traversent tout droit.
  await expect(page.locator('.chapo')).toHaveText('4\u00a0pièces dans la caisse, dont 4\u00a0rails.')
  expect(await caisse(page)).toEqual({ 'plaque-tournante': 1, 'clochette-brio': 1, 'aiguillage-gauche': 1, 'aiguillage-droit': 1 })

  // Une mesure relevée sur photo n'est jamais donnée pour exacte, et aucun fabricant n'est nommé dans la liste.
  await expect(ligne('Rail à clochette')).toContainText('environ\u00a05\u00a0cm')
  await expect(ligne('Mini-droite à deux creux')).toContainText('environ\u00a05\u00a0cm')
  await expect(ligne('Plaque tournante')).toContainText('environ\u00a015\u00a0cm')
  await expect(ligne('Droite longue')).not.toContainText('environ')
  await expect(page.locator('.pieces').filter({ hasText: /brio/i })).toHaveCount(0)
  await expect(page.getByText(/mesurez la pièce à la règle/)).toBeVisible()
  expect(await espacesFautives(page)).toEqual([])

  await recharger(page)
  await expect(page.getByLabel('Nombre de pièces : Plaque tournante')).toHaveValue('1')
  await page.getByRole('button', { name: 'Retirer une pièce : Plaque tournante' }).click()
  await expect(page.getByLabel('Nombre de pièces : Plaque tournante')).toHaveValue('0')
  expect((await caisse(page))['plaque-tournante']).toBeUndefined()
})

test('une caisse d’avant, avec sa clochette, se relit : la clochette est devenue un rail', async ({ page }) => {
  await semer(page, { inventaire: { ...COFFRET_50, 'clochette-brio': 2, tunnel: 1 } })
  await expect(page.getByLabel('Nombre de pièces : Rail à clochette')).toHaveValue('2')
  await expect(page.locator('.chapo')).toHaveText('53\u00a0pièces dans la caisse, dont 50\u00a0rails.')
})

for (const ecran of ECRANS) {
  test(`« Mes rails » tient en largeur à ${ecran.width} × ${ecran.height}, noms et compteurs compris`, async ({ page }) => {
    await page.setViewportSize(ecran)
    await arriver(page)
    expect(await deborde(page)).toBeLessThanOrEqual(0)
    // Aucun nom de pièce n'est coupé au milieu d'un mot (« Aiguilla / ge », « clochett / e »).
    const coupes = await page.locator('.pieces .piece .nom').evaluateAll((noms) => {
      const fautes: string[] = []
      for (const nom of noms) {
        const texte = nom.firstChild
        if (!texte || texte.nodeType !== Node.TEXT_NODE) continue
        for (const mot of (texte.textContent ?? '').matchAll(/\S+/g)) {
          const etendue = document.createRange()
          etendue.setStart(texte, mot.index)
          etendue.setEnd(texte, mot.index + mot[0].length)
          if (new Set([...etendue.getClientRects()].map((r) => Math.round(r.top))).size > 1) fautes.push(mot[0])
        }
      }
      return fautes
    })
    expect(coupes).toEqual([])
    for (const nom of NOUVELLES) {
      const plus = page.getByRole('button', { name: `Ajouter une pièce : ${nom}`, exact: true })
      await plus.scrollIntoViewIfNeeded()
      const b = (await plus.boundingBox())!
      expect(b.x + b.width, nom).toBeLessThanOrEqual(ecran.width)
      expect(Math.min(b.width, b.height), nom).toBeGreaterThanOrEqual(40)
    }
  })
}

test('une idée de circuit emploie le passage à niveau et le rail à clochette, et le plan les dessine', async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  await semer(page, { inventaire: { ...COFFRET_50, 'passage-a-niveau': 1, 'clochette-brio': 1, 'droite-72': 1, 'plaque-tournante': 1, tunnel: 1 } })
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  // Sur les cartes déjà, le passage à niveau se voit.
  expect(await page.locator('.idee [data-habit="passage"]').count()).toBeGreaterThan(0)
  const carte = page.locator('.idee').filter({ has: page.locator('[data-habit="passage"]') }).filter({ has: page.locator('[data-habit="clochette"]') }).first()
  await carte.getByRole('button', { name: /^Ouvrir le circuit/ }).click()
  // La première carte ouvre le relief : c'est le plan qu'on regarde ici.
  await page.getByRole('button', { name: 'Plan', exact: true }).click()

  await expect(page.getByRole('heading', { name: 'Les pièces à sortir' })).toBeVisible()
  const aSortir = page.locator('.liste-pieces').first()
  await expect(aSortir).toContainText('Passage à niveau')
  await expect(aSortir).toContainText('Rail à clochette')
  await expect(aSortir).toContainText('Très petite droite')
  // Un circuit proposé se referme toujours : aucune alerte.
  await expect(page.getByText('Ce circuit ne se monte pas tel quel.')).toHaveCount(0)
  await expect(page.getByText('Il manque des pièces dans la caisse')).toHaveCount(0)
  // La plaque tournante de la caisse sert, comptée une fois.
  await expect(aSortir).toContainText('Plaque tournante')
  await expect(page.locator('.compte tbody tr').filter({ hasText: 'Plaque tournante' }).locator('td')).toHaveText(['1', '1', '0'])

  const plan = page.locator('.tapis:not(.pour-impression) svg.plan')
  for (const habit of ['passage', 'clochette', 'plaque', 'tunnel']) {
    // La plaque se peint sous le rail, rien par-dessus.
    const dessin = plan.locator(habit === 'plaque' ? '[data-dessous="plaque"]' : `[data-habit="${habit}"]`)
    await expect(dessin, habit).toHaveCount(1)
    const b = (await dessin.boundingBox())!
    expect(Math.min(b.width, b.height), habit).toBeGreaterThan(4)
  }
  await expect(page.getByText(/c’est le tunnel de la caisse/)).toBeVisible()
  expect(await espacesFautives(page)).toEqual([])
  expect(await deborde(page)).toBeLessThanOrEqual(0)

  // Le guide nomme la pièce nouvelle quand vient son tour.
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  const total = Number((await page.locator('.rang').textContent())!.match(/sur (\d+)/)![1])
  let vue = false
  for (let i = 0; i < total && !vue; i++) {
    await expect(page.locator('.rang')).toContainText(`Pièce ${i + 1} sur`)
    vue = (await page.locator('.consigne').textContent()) === 'Passage à niveau : tout droit.'
    if (!vue) {
      await expect(async () => {
        await page.getByRole('button', { name: 'Pièce posée' }).click()
        await expect(page.locator('.rang').filter({ hasText: `Pièce ${i + 1} sur` })).toHaveCount(0, { timeout: 300 })
      }).toPass()
    }
  }
  expect(vue).toBe(true)
  expect(erreurs).toEqual([])
})

test('« Modifier ce circuit » sur un circuit à passage à niveau ouvre dans l’atelier une boucle fermée, en droites de la palette', async ({ page }) => {
  await semer(page, { inventaire: { ...COFFRET_50, 'passage-a-niveau': 1, 'droite-72': 4 } })
  // Un ovale : un passage à niveau, une très petite droite et une droite courte d'un côté, deux droites courtes de l'autre.
  await page.goto('/#circuit=GGGGPTCGGGGCC&nom=Ovale%20du%20passage')
  await expect(page.getByRole('heading', { level: 1, name: 'Ovale du passage' })).toBeVisible()
  await page.getByRole('button', { name: 'Modifier ce circuit' }).click()
  await expect(page.getByText('La boucle est fermée !')).toBeVisible()
  const brouillon = await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.brouillon.elements as Array<{ piece: string }>)
  // Le passage à niveau et la très petite droite sont devenus une droite courte.
  expect(brouillon.map((e) => e.piece).join(' ')).toBe([...Array<string>(4).fill('courbe-grande'), 'droite-courte', 'droite-courte', ...Array<string>(4).fill('courbe-grande'), 'droite-courte', 'droite-courte'].join(' '))
})

test('en relief, un circuit à passage à niveau et à pont à arcs s’affiche sans erreur, et se partage par lien', async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  // Un ovale : passage à niveau et clochette d'un côté, petit pont à arcs et aiguillage de l'autre.
  await page.goto('/#circuit=GGGGPKCGGGGAY&nom=Ovale%20de%20la%20maison')
  await expect(page.getByRole('heading', { level: 1, name: 'Ovale de la maison' })).toBeVisible()
  await expect(page.getByText('Ce circuit ne se monte pas tel quel.')).toHaveCount(0)
  const plan = page.locator('.tapis:not(.pour-impression) svg.plan')
  for (const habit of ['passage', 'clochette', 'pont-arcs', 'aiguillage-gauche']) await expect(plan.locator(`[data-habit="${habit}"], [data-dessous="${habit}"]`).first(), habit).toBeAttached()
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('canvas')).toBeVisible()
  // La vue est peinte : pas une toile vide.
  await expect.poll(async () => (await page.locator('canvas').screenshot()).length).toBeGreaterThan(20_000)
  expect(erreurs).toEqual([])
})
