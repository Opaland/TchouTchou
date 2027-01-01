import { expect, test, type Page } from '@playwright/test'
import { arriver, arriverAvec, jeNeLaTrouvePas, passerLePlateau } from './entree'
import { ecrireMemoire, semerAuPremierChargement } from './memoire'
import { nombreDePages } from './papier'

/** Les constats bas du montage, du rangement, des noms et de la feuille imprimée (version 1.16.1). */

const HUIT = 'CCDDCDDCDDMCCNGGCGGCGGLL'
const G = { piece: 'courbe-grande', sens: 1 }
const L = { piece: 'droite-longue' }
const OVALE = { id: 'b', nom: 'L’ovale', elements: [...Array(4).fill(G), L, ...Array(4).fill(G), L] }
const ROND = { id: 'a', nom: 'Le rond', elements: Array(8).fill(G) }
const CAISSE = { 'courbe-grande': 8, 'droite-longue': 2 }
const monte = { dernier: 1764547200000, fois: 1 }
const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true })
const mesCircuits = (page: Page) => page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Mes circuits' }).click()

async function ouvrirGarde(page: Page, circuit = OVALE, plus: object = {}) {
  await semerAuPremierChargement(page, { inventaire: CAISSE, favoris: [{ circuit, ajoute: 1, monte }], ...plus })
  await page.goto('/')
  await bouton(page, 'Mes circuits').click()
  await page.getByRole('button', { name: `Ouvrir le circuit ${circuit.nom}` }).click()
}

async function finirLeGuide(page: Page, enMoins = 0) {
  await bouton(page, 'Monter ce circuit').click()
  await passerLePlateau(page)
  for (let i = 0; i < 8; i++) {
    await expect(page.locator('.rang')).toHaveText(`Pièce ${i + 1} sur 8`)
    await expect(bouton(page, 'Pièce posée')).not.toHaveAttribute('aria-disabled')
    if (i < enMoins) await jeNeLaTrouvePas(page)
    else await bouton(page, 'Pièce posée').click()
  }
}

/** Ce bouton est tout entier à l'écran, et rien n'est posé dessus. */
async function libre(page: Page, nom: string) {
  await expect(bouton(page, nom)).toBeInViewport({ ratio: 1 })
  expect(await bouton(page, nom).evaluate((b) => {
    const r = b.getBoundingClientRect()
    return [r.top + 3, (r.top + r.bottom) / 2, r.bottom - 3].every((y) => b.contains(document.elementFromPoint((r.left + r.right) / 2, y)))
  })).toBe(true)
}

for (const [largeur, hauteur] of [[390, 844], [360, 740], [320, 640], [844, 390], [740, 360], [667, 375]] as const)
  for (const enMoins of [0, 1])
    test(`au bout du guide, ${largeur} × ${hauteur}, ${enMoins} pièce en moins : la sortie est à l’écran${hauteur > 400 || enMoins === 0 ? ', « Et maintenant ? » aussi' : ''}`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: hauteur })
      await ouvrirGarde(page, ROND)
      await finirLeGuide(page, enMoins)
      const drapeau = page.locator('.bouton.monte')
      await expect(drapeau).not.toHaveAttribute('aria-disabled')
      await drapeau.click()
      await expect(page.locator('.fete strong')).toHaveText('Bravo, tu l’as monté !')
      await libre(page, 'Retour au circuit')
      // Couché, une fête qui rappelle des pièces en moins prend tout l'écran : la sortie passe d'abord.
      if (hauteur > 400 || enMoins === 0) await expect(page.getByRole('heading', { name: 'Et maintenant ?' })).toBeInViewport({ ratio: 1 })
    })

test('« Renommer » : le champ et ses boutons s’ouvrent au-dessus du menu, la carte d’à côté ne bouge pas', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 640 })
  await arriverAvec(page, { favoris: [ROND, OVALE].map((circuit) => ({ circuit, ajoute: 1 })), inventaire: CAISSE })
  await mesCircuits(page)
  const [une, autre] = [page.locator('.idee[data-carte="a"]'), page.locator('.idee[data-carte="b"]')]
  expect((await une.boundingBox())!.y).toBe((await autre.boundingBox())!.y)
  const ecart = () => autre.evaluate((c) => c.querySelector('.coeur')!.getBoundingClientRect().top - c.getBoundingClientRect().top)
  const avant = await ecart()
  // Le bouton tout en bas de ce que le menu laisse voir : le cas où tout s'ouvrait dessous.
  await une.getByRole('button', { name: /^Renommer/ }).evaluate((b) => b.scrollIntoView({ block: 'end' }))
  await une.getByRole('button', { name: /^Renommer/ }).click()
  await expect(page.getByRole('textbox', { name: 'Nom du circuit' })).toBeFocused()
  await libre(page, 'Enregistrer')
  await libre(page, 'Annuler')
  expect(Math.abs((await ecart()) - avant)).toBeLessThanOrEqual(1)
})

test('« Renommer » : un nom en cours de frappe se retrouve en revenant, sans prendre le focus ; annulé, il s’oublie', async ({ page }) => {
  await arriverAvec(page, { favoris: [{ circuit: ROND, ajoute: 1 }], inventaire: CAISSE })
  await mesCircuits(page)
  await page.getByRole('button', { name: /^Renommer/ }).click()
  const champ = page.getByRole('textbox', { name: 'Nom du circuit' })
  await champ.pressSequentially('Le tour du')
  await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Mes rails' }).click()
  await mesCircuits(page)
  await expect(champ).toHaveValue('Le tour du')
  await expect(champ).not.toBeFocused()
  await champ.press('End')
  await champ.pressSequentially(' salon')
  await page.keyboard.press('Enter')
  await expect(page.locator('.idee h3')).toHaveText('Le tour du salon')
  // Validé ou annulé, il n'y a plus rien à retrouver.
  await page.getByRole('button', { name: /^Renommer/ }).click()
  await champ.pressSequentially('Autre')
  await bouton(page, 'Annuler').click()
  await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Mes rails' }).click()
  await mesCircuits(page)
  await expect(page.locator('.idee h3')).toHaveText('Le tour du salon')
  await expect(champ).toHaveCount(0)
})

test('le titre de la page dit la mission et le rangement, puis de nouveau la fiche', async ({ page }) => {
  await ouvrirGarde(page)
  await expect(page).toHaveTitle('L’ovale · TchouTchou')
  await bouton(page, 'Donne-moi une mission').click()
  await expect(page).toHaveTitle('Mission : L’ovale · TchouTchou')
  await bouton(page, 'Retour au circuit').click()
  await expect(page).toHaveTitle('L’ovale · TchouTchou')
  await bouton(page, 'Ranger les pièces').click()
  await expect(page).toHaveTitle('Rangement : L’ovale · TchouTchou')
  await page.goBack()
  await expect(page).toHaveTitle('L’ovale · TchouTchou')
})

test('rangé, puis remonté sans finir : la fiche ne dit plus « C’est rangé », on peut de nouveau ranger', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: CAISSE, favoris: [{ circuit: ROND, ajoute: 1, monte }], rangement: { circuit: 'GGGGGGGG', faits: ['courbe-grande'], fini: true } })
  await page.goto('/')
  await bouton(page, 'Mes circuits').click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le rond' }).click()
  await expect(page.locator('.deja-range')).toContainText('C’est rangé')
  await bouton(page, 'Monter ce circuit').click()
  await passerLePlateau(page)
  await bouton(page, 'Pièce posée').click()
  await expect(page.locator('.rang')).toHaveText('Pièce 2 sur 8')
  await bouton(page, 'Quitter le montage').click()
  await expect(bouton(page, 'Monter ce circuit').or(page.getByRole('button', { name: /^Reprendre le montage/ })).first()).toBeVisible()
  await expect(page.locator('.deja-range')).toHaveCount(0)
  await expect(bouton(page, 'Ranger les pièces')).toBeVisible()
})

for (const largeur of [360, 390])
  test(`le rangement tient sur deux colonnes à ${largeur} px`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 740 })
    await ouvrirGarde(page)
    await bouton(page, 'Ranger les pièces').click()
    const [a, b] = await page.locator('.rangement-liste button').evaluateAll((l) => l.map((e) => e.getBoundingClientRect().top))
    expect(a).toBe(b)
  })

test('en rangeant, haut-parleur allumé, l’image cochée dit combien et quoi ; éteint ou décochée, elle se tait (issue 1048)', async ({ page }) => {
  await page.addInitScript(() => {
    const dites: string[] = []
    Object.assign(window, { dites })
    const s = window.speechSynthesis
    s.getVoices = () => [{ lang: 'fr-FR', localService: true, name: 'essai' }] as unknown as SpeechSynthesisVoice[]
    s.cancel = () => {}
    s.speak = (p) => void dites.push(p.text)
    window.SpeechSynthesisUtterance = class {
      constructor(public text: string) {}
    } as unknown as typeof SpeechSynthesisUtterance
  })
  await ouvrirGarde(page, { ...OVALE, elements: [...Array(4).fill(G), L, ...Array(4).fill(G), { piece: 'droite-240' }] }, { inventaire: { 'courbe-grande': 8, 'droite-longue': 1, 'droite-240': 1 } })
  await bouton(page, 'Ranger les pièces').click()
  const image = (nom: RegExp) => page.locator('.rangement-liste button').filter({ hasText: nom })
  const dites = () => page.evaluate(() => (window as unknown as { dites: string[] }).dites)
  const voix = bouton(page, 'Lire à voix haute')
  // Éteint au départ, comme au guide : rien n'est dit sans l'avoir demandé.
  await expect(voix).toHaveAttribute('aria-pressed', 'false')
  await image(/très grande droite/).click()
  expect(await dites()).toEqual([])
  await page.waitForTimeout(600)
  await voix.click()
  expect((await voix.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  await image(/grandes courbes/).click()
  await image(/droite longue/).click()
  await page.waitForTimeout(600)
  await image(/droite longue/).click()
  await expect(image(/droite longue/)).toHaveAttribute('aria-pressed', 'false')
  expect(await dites()).toEqual(['Touche une image quand ses pièces sont dans la caisse.', '8 grandes courbes.', 'une droite longue.'])
  // Éteint de nouveau : plus rien.
  await page.waitForTimeout(600)
  await voix.click()
  await image(/droite longue/).click()
  expect(await dites()).toHaveLength(3)
})

test('« À colorier » et « En bois » marquent les rails tout en haut du pont, comme le plan', async ({ page }) => {
  await arriver(page)
  await page.goto('about:blank')
  await page.goto(`/#circuit=${HUIT}&nom=Le%20huit`)
  await bouton(page, 'Image et coloriage').click()
  const fils = page.locator('.image-feuille [data-haut]')
  await expect(fils).toHaveCount(2)
  await expect(fils.first()).toHaveAttribute('stroke', '#000000')
  await bouton(page, 'En bois').click()
  await expect(fils).toHaveCount(2)
  await expect(fils.first()).toHaveAttribute('stroke', '#ffffff')
})

test('la feuille : le huit remplit son cadre, ses numéros font plus de 10 points, un circuit tout plat ne garde pas de bande blanche', async ({ page }) => {
  const mesurer = async (code: string, etat: object = {}) => {
    await page.setViewportSize({ width: 1000, height: 900 })
    await arriver(page)
    await ecrireMemoire(page, etat)
    await page.goto('about:blank')
    await page.goto(`/#circuit=${code}&nom=Le%20circuit`)
    await expect(page.getByRole('heading', { name: 'Les pièces à sortir' })).toBeVisible()
    expect(await nombreDePages(page)).toBe(1)
    expect(await nombreDePages(page, { format: 'Letter' })).toBe(1)
    await page.setViewportSize({ width: 703, height: 1032 })
    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('.plan-imprime')).toBeVisible()
    const m = await page.locator('.plan-imprime svg').evaluate((el) => {
      const svg = el as SVGSVGElement
      const mm = (px: number) => px / (96 / 25.4)
      const cadre = svg.parentElement!.getBoundingClientRect()
      const rails = [...svg.querySelectorAll('[data-quoi] path')].map((p) => p.getBoundingClientRect())
      const k = Math.min(cadre.width / svg.viewBox.baseVal.width, cadre.height / svg.viewBox.baseVal.height)
      return {
        cadre: mm(cadre.height),
        dessin: mm(Math.max(...rails.map((r) => r.bottom)) - Math.min(...rails.map((r) => r.top))),
        points: Number(svg.querySelector('[data-etape] text')!.getAttribute('font-size')) * k * 0.75,
      }
    })
    await page.emulateMedia({ media: null })
    return m
  }
  const huit = await mesurer(HUIT)
  expect(huit.dessin).toBeGreaterThan(115)
  expect(huit.points).toBeGreaterThan(10)
  // Une vingtaine de millimètres en trop au plus : les numéros qui dépassent et l'échelle.
  const plat = await mesurer('XWLCCCCDDDDDLCGLewxLCCCCGGGGGLCDLE')
  expect(plat.cadre - plat.dessin).toBeLessThan(20)
  expect(plat.points).toBeGreaterThan(8.5)
  // Avec la pièce de la maison et des rails qui manquent, le rond gardait beaucoup de place : ses chiffres dépassaient le titre.
  const rond = await mesurer('GGGGGGGG', { inventaire: { 'courbe-grande': 2, 'droite-longue': 1 }, piece: { largeur: 3000, profondeur: 2500, meubles: [] } })
  expect(rond.points).toBeGreaterThan(10)
  expect(rond.points).toBeLessThan(14.5)
})

// La mission et le rangement sont sous la sortie : à côté du titre, leurs dessins et une flèche le disent (issue 1039).
for (const [largeur, hauteur] of [[390, 844], [390, 664], [360, 640], [320, 568]] as const)
  test(`au bout du guide, ${largeur} × ${hauteur} : la mission et le rangement s’annoncent sans défiler, la sortie reste à l’écran (issue 1039)`, async ({ page }, info) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await ouvrirGarde(page, ROND)
    await finirLeGuide(page)
    await expect(page.locator('.bouton.monte')).not.toHaveAttribute('aria-disabled')
    await page.locator('.bouton.monte').click()
    await expect(page.locator('.fete strong')).toHaveText('Bravo, tu l’as monté !')
    await libre(page, 'Retour au circuit')
    const indice = page.locator('.montage .indice-suite')
    await expect(indice).toBeInViewport({ ratio: 1 })
    await expect(indice.locator('svg')).toHaveCount(2)
    // Sur la ligne du titre : il ne pousse rien.
    const titre = (await page.getByRole('heading', { name: 'Et maintenant ?' }).boundingBox())!
    const la = (await indice.boundingBox())!
    expect(la.y).toBeLessThan(titre.y + titre.height)
    expect(la.y + la.height).toBeGreaterThan(titre.y)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.screenshot({ path: info.outputPath('fin-du-guide.png') })
  })
