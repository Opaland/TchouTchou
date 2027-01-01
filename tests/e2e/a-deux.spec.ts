import { expect, test, type Page } from '@playwright/test'
import { arriverAvec, passerLePlateau } from './entree'
import { ouvrirReglages } from './porte'
import { caisses50 } from '../unit/caisses'
import { decoder } from '../../src/domaine/partage'

/** Monter à deux ou à trois au guide (issue 87) : prénom, rôle et dessin à chaque pièce ; les rôles tournent. */

const G = { piece: 'courbe-grande', sens: 1 } as const
const ROND = { id: 'a', nom: 'Le rond', elements: Array(8).fill(G) }
const ETAT = { favoris: [{ circuit: ROND, ajoute: 1 }], inventaire: caisses50(1), graine: 1 }
const equipe = (page: Page) => page.getByRole('list', { name: 'Qui fait quoi' })
const posee = async (page: Page) => {
  const b = page.getByRole('button', { name: 'Pièce posée' })
  await expect(b).not.toHaveAttribute('aria-disabled', 'true')
  await b.click()
}

async function versLeGuide(page: Page) {
  await arriverAvec(page, ETAT)
  await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le rond' }).click()
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
}

test('à deux puis à trois : les rôles tournent toutes les trois pièces, et restent après un rechargement', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await versLeGuide(page)
  await expect(equipe(page)).toHaveCount(0)
  const entree = page.getByText('Monter à deux ou à trois')
  expect((await entree.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  await entree.click()
  const jouer = page.getByRole('button', { name: 'Jouer les rôles' })
  await page.getByLabel('Premier prénom').fill('Lou')
  await jouer.click()
  await expect(page.getByRole('alert')).toHaveText('Écrivez au moins deux prénoms.')
  await expect(equipe(page)).toHaveCount(0)
  await page.getByLabel('Deuxième prénom').fill('Max')
  for (const c of [page.getByLabel('Deuxième prénom'), jouer]) expect((await c.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  await jouer.click()
  const lignes = equipe(page).getByRole('listitem')
  await expect(lignes).toHaveText([/Lou\s*Navigateur/, /Max\s*Conducteur/])
  await expect(lignes.locator('svg')).toHaveCount(2)
  await expect(equipe(page)).toBeInViewport()
  await page.screenshot({ path: info.outputPath('a-deux-320.png') })
  for (let i = 0; i < 2; i++) await posee(page)
  await expect(lignes).toHaveText([/Lou\s*Navigateur/, /Max\s*Conducteur/])
  await posee(page)
  await expect(page.getByText('Pièce 4 sur 8')).toBeVisible()
  await expect(lignes).toHaveText([/Max\s*Navigateur/, /Lou\s*Conducteur/])

  await entree.click()
  await page.getByLabel('Troisième prénom').fill('Maximilienne')
  await jouer.click()
  await expect(lignes).toHaveText([/Maximilienne\s*Navigateur/, /Lou\s*Conducteur/, /Max\s*Chasseur d’erreurs/])
  await page.screenshot({ path: info.outputPath('a-trois-320.png') })
  // Sur un téléphone, les trois tiennent côte à côte et le gros bouton reste à l'écran.
  if (info.project.name === 'telephone') {
    const hauts = await lignes.evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().top)))
    expect(new Set(hauts).size).toBe(1)
    await expect(page.getByRole('button', { name: 'Pièce posée' })).toBeInViewport({ ratio: 1 })
  }
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await equipe(page).scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('a-trois-320-texte-double.png') })

  await page.reload()
  await page.getByRole('button', { name: /Reprendre le montage/ }).click()
  await expect(lignes).toHaveCount(3)
  await entree.click()
  await page.getByRole('button', { name: 'Monter sans les rôles' }).click()
  await expect(equipe(page)).toHaveCount(0)
  await entree.click()
  await expect(page.getByLabel('Premier prénom')).toHaveValue('Lou')
  await page.getByRole('button', { name: 'Effacer les prénoms' }).click()
  await expect(page.getByLabel('Premier prénom')).toHaveValue('')
  expect(await page.evaluate(() => localStorage.getItem('tchoutchou-equipe-v1'))).toBeNull()
})

/** Un pont droit, douze rails et son tunnel : ses consignes sont les plus longues. */
const COLLINE = { id: 'c', nom: 'La grande colline du jardin', elements: decoder('LLGGGGMNGGGG')! }

for (const [largeur, hauteur] of [[320, 568], [390, 700], [700, 390]] as const) {
  for (const prenoms of [['Alexandrine', 'Lou'], ['Alexandrine', 'Lou', 'Maximilienne'], []]) {
    // Sans équipe, debout à 320 × 568, le guide est inchangé : seul le plan y est un peu plus petit.
    if (prenoms.length === 0 && largeur === 320) continue
    test(`${prenoms.length ? `à ${prenoms.length}` : 'sans équipe'}, à ${largeur} × ${hauteur}, « Pièce posée » reste à l’écran à chaque pièce, sans défiler`, async ({ page }) => {
      await arriverAvec(page, { ...ETAT, favoris: [{ circuit: COLLINE, ajoute: 1 }] })
      await page.evaluate((prenoms) => localStorage.setItem('tchoutchou-equipe-v1', JSON.stringify({ prenoms, actif: prenoms.length > 0 })), prenoms)
      await page.reload()
      await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Mes circuits' }).click()
      await page.getByRole('button', { name: 'Ouvrir le circuit La grande colline du jardin' }).click()
      await page.getByRole('button', { name: 'Monter ce circuit' }).click()
      await passerLePlateau(page)
      await page.setViewportSize({ width: largeur, height: hauteur })
      await page.evaluate(() => window.scrollTo(0, 0))
      const rang = page.locator('.montage .etape .rang')
      await expect(rang).toHaveText('Pièce 1 sur 13')
      for (let i = 1; i <= 13; i++) {
        await expect(rang).toHaveText(`Pièce ${i} sur 13`)
        await expect(page.getByRole('button', { name: 'Pièce posée' })).toBeInViewport({ ratio: 1 })
        if (prenoms.length > 0) await expect(equipe(page)).toBeInViewport({ ratio: 1 })
        await expect(page.getByRole('button', { name: 'Je ne la trouve pas' })).toBeInViewport({ ratio: largeur > hauteur ? 1 : 0 })
        await expect(page.locator('.montage .consigne')).toBeInViewport({ ratio: 1 })
        expect((await page.locator('.montage .tapis').boundingBox())!.height).toBeGreaterThanOrEqual(100)
        expect(await page.evaluate(() => [scrollY, document.documentElement.scrollWidth <= innerWidth])).toEqual([0, true])
        if (i === 1 || i === 7) await page.screenshot({ path: test.info().outputPath(`p${i}.png`) })
        if (i < 13) await posee(page)
      }
    })
  }
}

test('le changement de rôle est annoncé, et seulement quand il change', async ({ page }) => {
  await versLeGuide(page)
  await page.getByText('Monter à deux ou à trois').click()
  await page.getByLabel('Premier prénom').fill('Lou')
  await page.getByLabel('Deuxième prénom').fill('Max')
  await page.getByRole('button', { name: 'Jouer les rôles' }).click()
  const annonce = page.locator('.roles-annonce')
  await expect(annonce).toHaveAttribute('role', 'status')
  // Ce que la zone reçoit au fil des pièces : un lecteur d'écran le dit, et rien d'autre.
  await annonce.evaluate((zone) => {
    const dits: string[] = []
    ;(window as unknown as { dits: string[] }).dits = dits
    new MutationObserver(() => dits.push((zone.textContent ?? '').replace(/\s+/g, ' '))).observe(zone, { childList: true, characterData: true, subtree: true })
  })
  const dits = () => page.evaluate(() => (window as unknown as { dits: string[] }).dits)
  await posee(page)
  await posee(page)
  await expect(page.getByText('Pièce 3 sur 8')).toBeVisible()
  expect(await dits()).toEqual([])
  await posee(page)
  await expect(annonce).toHaveText('On change de rôle : Max, Navigateur ; Lou, Conducteur.')
  await posee(page)
  await expect(page.getByText('Pièce 5 sur 8')).toBeVisible()
  expect(await dits()).toEqual(['On change de rôle : Max, Navigateur ; Lou, Conducteur.'])
})

test('« Tout remettre à neuf » efface aussi les prénoms, le dit, et se rattrape (issue 1089)', async ({ page }) => {
  await arriverAvec(page, ETAT)
  await page.evaluate(() => localStorage.setItem('tchoutchou-equipe-v1', JSON.stringify({ prenoms: ['Lou', 'Max'], actif: true })))
  await page.reload()
  const prenoms = () => page.evaluate(() => localStorage.getItem('tchoutchou-equipe-v1'))
  await ouvrirReglages(page)
  await page.getByRole('button', { name: 'Tout remettre à neuf' }).click()
  const question = page.getByRole('group', { name: 'Tout remettre à neuf ?' })
  await expect(question).toContainText('les prénoms')
  expect(await prenoms()).not.toBeNull()
  await question.getByRole('button', { name: 'Oui, tout remettre à neuf' }).click()
  await expect.poll(prenoms).toBeNull()
  await page.getByRole('button', { name: 'Tout remettre comme avant' }).click()
  await expect.poll(async () => JSON.parse((await prenoms()) ?? 'null')).toEqual({ prenoms: ['Lou', 'Max'], actif: true })
})

for (const noms of [['Maximilien-A', 'Léa'], ['Maximilien-A', 'Marie-Louise', 'Clémentine']]) {
  test(`un prénom long tient sur une ligne à 320 px en « Lecture confortable », à ${noms.length} (issue 1101)`, async ({ page }, info) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.addInitScript(() => localStorage.setItem('tchoutchou-lecture-confortable-v1', 'oui'))
    await versLeGuide(page)
    await page.getByText('Monter à deux ou à trois').click()
    for (const [i, nom] of noms.entries()) await page.getByLabel(['Premier', 'Deuxième', 'Troisième'][i] + ' prénom').fill(nom)
    await page.getByRole('button', { name: 'Jouer les rôles' }).click()
    await expect(equipe(page).getByRole('listitem')).toHaveCount(noms.length)
    await page.screenshot({ path: info.outputPath(`prenom-long-${noms.length}.png`) })
    const lignes = await equipe(page)
      .locator('strong')
      .evaluateAll((els) =>
        els.map((e) => {
          const r = document.createRange()
          r.selectNodeContents(e)
          return { lignes: new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size, taille: parseFloat(getComputedStyle(e).fontSize) }
        }),
      )
    expect(lignes.map((l) => l.lignes)).toEqual(noms.map(() => 1))
    for (const l of lignes) expect(l.taille).toBeGreaterThanOrEqual(11)
  })
}

for (const prenoms of [['Alexandrine', 'Lou'], ['Alexandrine', 'Lou', 'Maximilienne']]) {
  const ouvrir = async (page: Page, hauteur: number) => {
    await page.setViewportSize({ width: 320, height: hauteur })
    await page.addInitScript((p) => localStorage.setItem('tchoutchou-equipe-v1', JSON.stringify({ prenoms: p, actif: true })), prenoms)
    await versLeGuide(page)
    await expect(equipe(page).getByRole('listitem')).toHaveCount(prenoms.length)
  }

  test(`à ${prenoms.length}, à 320 px et texte doublé, les rôles restent côte à côte, sans mot coupé (issue 1091)`, async ({ page }, info) => {
    await ouvrir(page, 568)
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    const hauts = await equipe(page).getByRole('listitem').evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().top)))
    expect(new Set(hauts).size).toBe(1)
    // Un rôle ne se coupe pas au milieu d'un mot, et reste au moins aussi grand qu'au texte ordinaire.
    const roles = await equipe(page)
      .locator('span')
      .evaluateAll((els) =>
        els.map((e) => {
          const mots = [...e.textContent!.matchAll(/\S+/g)].map((m) => {
            const r = document.createRange()
            r.setStart(e.firstChild!, m.index)
            r.setEnd(e.firstChild!, m.index + m[0].length)
            return new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size
          })
          return { coupe: mots.some((n) => n > 1), taille: parseFloat(getComputedStyle(e).fontSize) }
        }),
      )
    expect(roles.map((r) => r.coupe)).toEqual(prenoms.map(() => false))
    for (const r of roles) expect(r.taille).toBeGreaterThanOrEqual(11.5)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    await equipe(page).scrollIntoViewIfNeeded()
    await page.screenshot({ path: info.outputPath('roles-texte-double.png') })
  })

  test(`à ${prenoms.length}, à 320 × 480, « Je ne la trouve pas » reste à l’écran (issue 1091)`, async ({ page }, info) => {
    await ouvrir(page, 480)
    await page.evaluate(() => window.scrollTo(0, 0))
    for (const nom of ['Pièce posée', 'Je ne la trouve pas']) {
      const b = page.getByRole('button', { name: nom })
      await expect(b).toBeInViewport({ ratio: 1 })
      expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(56)
    }
    await expect(page.locator('.montage .consigne')).toBeInViewport({ ratio: 1 })
    await page.screenshot({ path: info.outputPath('petit-ecran.png') })
  })
}

for (const prenoms of [['Lou', 'Max'], ['Alexandrine', 'Lou', 'Maximilienne']]) {
  const auGuide = async (page: Page, largeur: number, hauteur: number) => {
    // Avec une voix sur l’appareil, le haut-parleur prend sa place à côté de la consigne : le cas le plus serré.
    await page.addInitScript(() => {
      window.speechSynthesis.getVoices = () => [{ lang: 'fr-FR', name: 'essai', localService: true }] as SpeechSynthesisVoice[]
      window.speechSynthesis.speak = () => {}
    })
    await arriverAvec(page, { ...ETAT, favoris: [{ circuit: COLLINE, ajoute: 1 }] })
    await page.evaluate((p) => localStorage.setItem('tchoutchou-equipe-v1', JSON.stringify({ prenoms: p, actif: true })), prenoms)
    await page.reload()
    await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Mes circuits' }).click()
    await page.getByRole('button', { name: 'Ouvrir le circuit La grande colline du jardin' }).click()
    await page.getByRole('button', { name: 'Monter ce circuit' }).click()
    await passerLePlateau(page)
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.evaluate(() => window.scrollTo(0, 0))
  }

  test(`à ${prenoms.length}, à 320 × 568, « Je ne la trouve pas » est entier à chaque pièce`, async ({ page }, info) => {
    await auGuide(page, 320, 568)
    for (let i = 1; i <= 13; i++) {
      await expect(page.locator('.montage .etape .rang')).toHaveText(`Pièce ${i} sur 13`)
      for (const nom of ['Pièce posée', 'Je ne la trouve pas']) await expect(page.getByRole('button', { name: nom })).toBeInViewport({ ratio: 1 })
      await expect(page.locator('.montage .consigne')).toBeInViewport({ ratio: 1 })
      if (i === 1) await page.screenshot({ path: info.outputPath('p1.png') })
      if (i < 13) await posee(page)
    }
  })

  test(`à ${prenoms.length}, couché à texte doublé, les rôles restent côte à côte et « Pièce posée » sur le premier écran`, async ({ page }, info) => {
    await auGuide(page, 700, 390)
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    await page.evaluate(() => window.scrollTo(0, 0))
    const hauts = await equipe(page).getByRole('listitem').evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().top)))
    expect(new Set(hauts).size).toBe(1)
    await page.screenshot({ path: info.outputPath('couche-double.png') })
    // Et ils se lisent : pas de prénom ni de rôle réduit à une patte de mouche.
    const tailles = await equipe(page).locator('strong, span').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)))
    for (const t of tailles) expect(t).toBeGreaterThanOrEqual(14)
    for (const nom of ['Pièce posée', 'Je ne la trouve pas']) await expect(page.getByRole('button', { name: nom })).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => [scrollY, document.documentElement.scrollWidth <= innerWidth])).toEqual([0, true])
  })
}
