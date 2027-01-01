import { expect, test, type Page } from '@playwright/test'
import { caisses50 } from '../unit/caisses'
import { semerAChaqueChargement } from './memoire'
import { ouvrirReglages } from './porte'
import { passerLePlateau } from './entree'

/** « Lecture confortable » : fond crème, gris très foncé, lettres et lignes espacées, sur tous les écrans, sans éclair ni débordement. */

/** Pas `innerWidth` : sur un téléphone, une page qui déborde l'élargit avec elle. */
const LARGEUR = 320
const CLE = 'tchoutchou-lecture-confortable-v1'
const G = { piece: 'courbe-grande', sens: 1 }
const L = { piece: 'droite-longue' }
const ETAT = {
  inventaire: caisses50(1),
  graine: 1,
  favoris: [
    { circuit: { id: 'a', nom: 'Le petit tour', elements: Array(8).fill(G) }, ajoute: 1 },
    { circuit: { id: 'b', nom: 'Le grand contournement', elements: [L, L, ...Array(4).fill(G), L, L, ...Array(4).fill(G)] }, ajoute: 2, monte: { dernier: 1764547200000, fois: 2 } },
  ],
}
const allumer = (page: Page) => page.addInitScript((cle) => localStorage.setItem(cle, 'oui'), CLE)

const onglet = (page: Page, nom: string) => page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: nom }).click()
const fiche = async (page: Page) => {
  await onglet(page, 'Mes circuits')
  await page.getByRole('button', { name: 'Ouvrir le circuit Le grand contournement' }).click()
}
/** Chaque écran, et comment y aller depuis l'ouverture. */
const ECRANS: Array<[string, (page: Page) => Promise<void>]> = [
  ['Idées', async (page) => expect(page.locator('.idee').first()).toBeVisible({ timeout: 30_000 })],
  ['Idées, « Je veux… » ouvert', async (page) => {
    await expect(page.locator('.idee').first()).toBeVisible({ timeout: 30_000 })
    await page.getByRole('button', { name: 'Je veux…', exact: true }).click()
  }],
  ['Mes rails', async (page) => onglet(page, 'Mes rails')],
  ['Mes circuits', async (page) => onglet(page, 'Mes circuits')],
  ['La porte des Réglages', async (page) => onglet(page, 'Réglages')],
  ['Réglages', ouvrirReglages],
  ['Une fiche', fiche],
  ['Le relief', async (page) => {
    await fiche(page)
    await page.getByRole('button', { name: 'En relief' }).click()
    await expect(page.getByRole('button', { name: 'Vite' })).toBeVisible()
  }],
  ['Le guide', async (page) => {
    await fiche(page)
    await page.getByRole('button', { name: 'Monter ce circuit' }).click()
    await passerLePlateau(page)
  }],
  ['Décorer', async (page) => {
    await fiche(page)
    await page.getByRole('button', { name: 'Décorer' }).click()
  }],
  ['L’atelier', async (page) => {
    await onglet(page, 'Mes circuits')
    await page.getByRole('button', { name: /Inventer/ }).click()
    await page.locator('.palette .geste').first().click()
  }],
  ['Les défis', async (page) => {
    await onglet(page, 'Mes circuits')
    await page.getByRole('button', { name: 'Des défis' }).click()
    await expect(page.locator('.defi').first()).toBeVisible({ timeout: 30_000 })
  }],
  ['Ma collection', async (page) => {
    await onglet(page, 'Mes circuits')
    await page.getByRole('button', { name: 'Ma collection' }).click()
    await expect(page.locator('.vignette-collection').first()).toBeVisible({ timeout: 30_000 })
  }],
  ['Circuits de rêve', async (page) => {
    await onglet(page, 'Mes rails')
    await page.getByRole('button', { name: 'Circuits de rêve' }).click()
  }],
  ['Croiser deux trains', async (page) => {
    await onglet(page, 'Mes rails')
    await page.getByRole('button', { name: 'Croiser deux trains' }).click()
  }],
  ['Ma pièce', async (page) => {
    await expect(page.locator('.idee').first()).toBeVisible({ timeout: 30_000 })
    await page.getByRole('button', { name: 'Dessiner ma pièce' }).click()
  }],
  ['Le menu du jeu', async (page) => {
    await onglet(page, 'Jouer')
    await expect(page.getByRole('button', { name: /^Niveau 1,/ })).toBeVisible({ timeout: 30_000 })
  }],
]

/** Tout texte peint : son contraste avec le fond opaque le plus proche, ses espacements, et ce qui sort de l'écran. */
const relever = (page: Page) =>
  page.evaluate((LARGEUR) => {
    const toile = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const rgba = (c: string) => {
      toile.clearRect(0, 0, 1, 1)
      toile.fillStyle = c
      toile.fillRect(0, 0, 1, 1)
      const [r, g, b, a] = toile.getImageData(0, 0, 1, 1).data
      return [r!, g!, b!, a! / 255] as const
    }
    type C = readonly [number, number, number, number]
    const sur = (d: C, f: C): C => [0, 1, 2].map((i) => d[i]! * d[3] + f[i]! * (1 - d[3])).concat(1) as unknown as C
    const lum = (c: C) => {
      const [r, g, b] = [0, 1, 2].map((i) => {
        const v = c[i]! / 255
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
    }
    const faibles: string[] = []
    const penches: string[] = []
    const serres: string[] = []
    const sortis: string[] = []
    const depassent: string[] = []
    const texte = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    let vus = 0
    while (texte.nextNode()) {
      const n = texte.currentNode
      const e = n.parentElement!
      if (!n.textContent!.trim() || e.closest('svg, script, style, .cache')) continue
      // Écrit pour le lecteur d'écran seulement.
      let cache = false
      for (let p: Element | null = e; p && !cache; p = p.parentElement) cache = getComputedStyle(p).clipPath === 'inset(50%)'
      if (cache) continue
      if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('[aria-disabled="true"], :disabled')) continue
      const r = document.createRange()
      r.selectNodeContents(n)
      const b = r.getBoundingClientRect()
      const boite = e.getBoundingClientRect()
      if (b.width < 2 || boite.width < 2) continue
      vus++
      const s = getComputedStyle(e)
      const quoi = `${e.className || e.tagName} « ${n.textContent!.trim().slice(0, 30)} »`
      if (s.fontStyle !== 'normal' || s.textAlign === 'justify') penches.push(quoi)
      if (!e.closest('.scene, .jeu-partie') && !(parseFloat(s.letterSpacing) > 0)) serres.push(quoi)
      if (!e.closest('.train, .scene') && (b.right > LARGEUR + 1 || b.left < -1)) sortis.push(quoi)
      const bouton = e.closest('button')?.getBoundingClientRect()
      if (bouton && (b.right > bouton.right + 1 || b.left < bouton.left - 1)) depassent.push(quoi)
      const couches: C[] = []
      for (let p: Element | null = e; p; p = p.parentElement) {
        const f = rgba(getComputedStyle(p).backgroundColor)
        if (f[3] > 0) couches.push(f)
        if (f[3] === 1) break
      }
      const fond = couches.reverse().reduce<C>((bas, haut) => sur(haut, bas), [255, 255, 255, 1])
      const t = sur(rgba(s.color), fond)
      const [x, y] = [lum(t), lum(fond)]
      const ratio = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
      if (ratio < 7) faibles.push(`${ratio.toFixed(1)} : ${quoi}`)
    }
    // Un mot courant du titre coupé en deux ne se lit plus.
    const coupes: string[] = []
    for (const h of document.querySelectorAll('main h1')) {
      const n = [...h.childNodes].find((c) => c.nodeType === Node.TEXT_NODE)
      for (const m of n?.textContent?.matchAll(/\p{L}{1,10}(?!\p{L})/gu) ?? []) {
        const r = document.createRange()
        r.setStart(n!, m.index)
        r.setEnd(n!, m.index + m[0].length)
        if (/^\p{L}/u.test(n!.textContent!.slice(0, m.index).slice(-1))) continue
        if (new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size > 1) coupes.push(m[0])
      }
    }
    // Ce qui élargit la page, pour le dire quand elle défile de côté.
    const larges = document.documentElement.scrollWidth <= LARGEUR ? [] : [...document.querySelectorAll('main *')].filter((e) => !e.closest('svg') && e.getBoundingClientRect().right > LARGEUR + 1).map((e) => `${e.tagName}.${e.getAttribute('class') ?? ''}`)
    return { vus, depassent, faibles, penches, serres, sortis, coupes, larges, largeur: document.documentElement.scrollWidth }
  }, LARGEUR)

for (const [nom, aller] of ECRANS)
  test(`${nom} : contrastes d’au moins 7:1, lettres espacées, rien ne déborde à 320 px, ni à 200 %`, async ({ page }, info) => {
    test.skip(info.project.name !== 'telephone')
    await page.setViewportSize({ width: 320, height: 640 })
    await semerAChaqueChargement(page, ETAT)
    await allumer(page)
    // La porte tire son nombre au hasard : toujours le plus long, « quatre-vingt-treize ».
    if (nom === 'La porte des Réglages') await page.addInitScript(() => { Math.random = () => 0.999 })
    await page.goto('/')
    await aller(page)
    const vu = await relever(page)
    expect(vu.vus).toBeGreaterThan(3)
    expect.soft(vu.faibles).toEqual([])
    expect.soft(vu.penches).toEqual([])
    expect.soft(vu.depassent).toEqual([])
    expect.soft(vu.serres).toEqual([])
    expect.soft(vu.sortis).toEqual([])
    expect.soft(vu.larges).toEqual([])
    expect.soft(vu.largeur).toBeLessThanOrEqual(320)
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    const agrandi = await relever(page)
    expect.soft(agrandi.sortis, 'à 200 %').toEqual([])
    expect.soft(agrandi.coupes, 'à 200 %').toEqual([])
    expect.soft(agrandi.larges, 'à 200 %').toEqual([])
    expect.soft(agrandi.largeur, 'à 200 %').toBeLessThanOrEqual(320)
  })

test('la case change l’écran aussitôt, au clavier, reste sur l’appareil, et tout redevient comme avant', async ({ page }) => {
  await page.goto('/')
  await ouvrirReglages(page)
  const style = () =>
    page.evaluate(() => {
      const [h, p] = [document.documentElement, document.querySelector('#aide-lecture-confortable')!].map((e) => getComputedStyle(e))
      return { fond: h!.backgroundColor, encre: h!.color, lettres: parseFloat(p!.letterSpacing) || 0, mots: parseFloat(p!.wordSpacing) || 0, ligne: parseFloat(p!.lineHeight) / parseFloat(p!.fontSize) }
    })
  const avant = await style()
  const reglage = page.getByRole('checkbox', { name: 'Lecture confortable' })
  await expect(reglage).toHaveAccessibleDescription(/lettres, mots et lignes plus espacés/)
  await reglage.focus()
  await page.keyboard.press('Space')
  await expect(reglage).toBeChecked()
  const apres = await style()
  expect(apres.fond).toBe('rgb(251, 242, 220)')
  expect(apres.encre).toBe('rgb(42, 42, 42)')
  expect(apres.lettres).toBeGreaterThan(avant.lettres)
  expect(apres.mots).toBeGreaterThan(avant.mots)
  expect(apres.ligne).toBeGreaterThanOrEqual(1.5)
  await page.reload()
  await ouvrirReglages(page)
  await expect(reglage).toBeChecked()
  await reglage.uncheck()
  expect(await style()).toEqual(avant)
  expect(await page.evaluate((cle) => localStorage.getItem(cle), CLE)).toBeNull()
})

test('sans éclair : l’attribut est posé avant que l’application n’arrive', async ({ page }) => {
  await allumer(page)
  // L'application ne se charge pas : seul ce que la page pose d'elle-même est là.
  await page.route(/\/assets\/.*\.js$/, (route) => route.abort())
  await page.goto('/')
  await expect(page.locator('#racine')).toBeEmpty()
  await expect(page.locator('html')).toHaveAttribute('data-lecture', 'confortable')
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe('rgb(251, 242, 220)')
})

test('l’impression garde les couleurs et la mise en page ordinaires', async ({ page }) => {
  await semerAChaqueChargement(page, ETAT)
  await page.goto('/')
  await fiche(page)
  await page.emulateMedia({ media: 'print' })
  const releve = () => page.locator('.fiche h1').evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).letterSpacing, e.getBoundingClientRect().height])
  const avant = await releve()
  await page.evaluate(() => document.documentElement.setAttribute('data-lecture', 'confortable'))
  expect(await releve()).toEqual(avant)
})
