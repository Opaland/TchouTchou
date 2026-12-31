import { expect, test, type Page } from '@playwright/test'
import { arriverAvec, deuxAppuis } from './entree'
import { ouvrirReglages } from './porte'

/** Donner un nom à son circuit gardé, dans « Mes circuits » et sur sa fiche : le nom le suit partout (lot 38). */

const G = { piece: 'courbe-grande', sens: 1 }
const L = { piece: 'droite-longue' }
const FAVORIS = [
  { circuit: { id: 'a', nom: 'Le rond', elements: Array(8).fill(G) }, ajoute: 1 },
  { circuit: { id: 'b', nom: 'L’ovale', elements: [...Array(4).fill(G), L, ...Array(4).fill(G), L] }, ajoute: 2, monte: { dernier: 1764547200000, fois: 2 } },
]
const ouvrir = async (page: Page) => {
  await arriverAvec(page, { favoris: FAVORIS, inventaire: { 'courbe-grande': 16, 'droite-longue': 4 } })
  await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Mes circuits' }).click()
}
const carte = (page: Page, id: string) => page.locator(`.idee[data-carte="${id}"]`)
const taper = async (page: Page, nom: string) => {
  const champ = page.getByRole('textbox', { name: 'Nom du circuit' })
  await expect(champ).toBeFocused()
  // Le nom d'avant est choisi en entier : ce qu'on tape le remplace.
  await champ.pressSequentially(nom)
  return champ
}

test('sur sa carte, touche par touche : la liste, la fiche, le lien et la copie de secours prennent le nom', async ({ page }) => {
  await ouvrir(page)
  await carte(page, 'a').getByRole('button', { name: 'Renommer le circuit Le rond' }).click()
  const champ = await taper(page, 'Le tour du salon')
  await expect(champ).toHaveValue('Le tour du salon')
  // Tant qu'on n'a pas validé, rien ne change.
  await expect(carte(page, 'a').getByRole('heading')).toHaveText('Le rond')
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  await expect(carte(page, 'a').getByRole('heading')).toHaveText('Le tour du salon')
  await expect(carte(page, 'a').getByRole('status')).toHaveText('Ce circuit s’appelle « Le tour du salon ».')
  await expect(page.getByRole('button', { name: 'Renommer le circuit Le tour du salon' })).toBeFocused()

  await page.reload()
  await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le tour du salon' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Le tour du salon')
  await expect(page).toHaveTitle(/^Le tour du salon/)

  // Le lien envoyé rouvre le circuit sous ce nom, sur un appareil qui ne le connaît pas.
  await page.evaluate(() => Object.defineProperty(navigator, 'share', { value: async (d: ShareData) => Object.assign(window, { envoye: d }), configurable: true }))
  await page.getByText('Envoyer ce circuit sur un autre appareil').click()
  await page.getByRole('button', { name: 'Envoyer le lien' }).click()
  const { url } = await page.evaluate(() => (window as unknown as { envoye: { url: string } }).envoye)
  const ailleurs = await page.context().browser()!.newContext()
  const autre = await ailleurs.newPage()
  await autre.goto(url)
  await expect(autre.getByRole('heading', { level: 1 })).toHaveText('Le tour du salon')
  await ailleurs.close()

  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await ouvrirReglages(page)
  const [fichier] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Enregistrer une copie' }).click()])
  await page.evaluate(() => localStorage.clear())
  const chemin = await fichier.path()
  await page.reload()
  await ouvrirReglages(page)
  await page.getByLabel('Fichier de copie').setInputFiles(chemin)
  await page.getByRole('button', { name: 'Remplacer par la copie' }).click()
  await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Mes circuits' }).click()
  await expect(carte(page, 'a').getByRole('heading')).toHaveText('Le tour du salon')
})

test('sur sa fiche, au clavier seul ; la feuille imprimée porte le nom, pas le champ', async ({ page }) => {
  await ouvrir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit L’ovale' }).click()
  const bouton = page.getByRole('button', { name: 'Renommer le circuit L’ovale' })
  await bouton.focus()
  await page.keyboard.press('Enter')
  await taper(page, 'Tour & détour')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tour & détour')
  await expect(page.getByRole('button', { name: 'Renommer le circuit Tour & détour' })).toBeFocused()
  // Son drapeau n'a pas bougé.
  await expect(page.locator('.marque-monte')).toContainText('Monté 2 fois')
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('.nom-circuit')).toBeHidden()
})

test('vide, Échap, « Annuler » : il garde son nom ; en double : permis, et dit', async ({ page }) => {
  await ouvrir(page)
  const la = carte(page, 'b')
  const renommer = () => la.getByRole('button', { name: /^Renommer/ }).click()
  const champ = page.getByRole('textbox', { name: 'Nom du circuit' })
  await renommer()
  await champ.press('Backspace')
  await expect(champ).toHaveValue('')
  await champ.press('Enter')
  await expect(la.getByRole('status')).toHaveText('Rien d’écrit : ce circuit s’appelle toujours « L’ovale ».')
  await renommer()
  await taper(page, 'Autre')
  await champ.press('Escape')
  await expect(champ).toHaveCount(0)
  await renommer()
  await expect(champ).toHaveValue('L’ovale')
  await taper(page, 'Encore')
  await la.getByRole('button', { name: 'Annuler' }).click()
  await expect(la.getByRole('heading')).toHaveText('L’ovale')
  await renommer()
  await taper(page, 'le rond')
  await champ.press('Enter')
  await expect(la.getByRole('heading')).toHaveText('le rond')
  await expect(la.getByRole('status')).toContainText('Un autre circuit porte aussi ce nom')
})

test('un circuit qu’on vient de ne plus garder ne se renomme pas ; repris, il a toujours son nom', async ({ page }) => {
  await ouvrir(page)
  await carte(page, 'a').getByRole('button', { name: /^Renommer/ }).click()
  await taper(page, 'Le mien')
  await page.keyboard.press('Enter')
  await deuxAppuis(page.getByRole('button', { name: 'Ne plus garder le circuit Le mien' }))
  await expect(carte(page, 'a').getByRole('button', { name: /^Renommer/ })).toHaveCount(0)
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Garder le circuit Le mien' }).click()
  await expect(carte(page, 'a').getByRole('button', { name: 'Renommer le circuit Le mien' })).toBeVisible()
})

test('retiré avec le champ ouvert puis repris, le circuit ne ressort pas le vieux texte', async ({ page }) => {
  await ouvrir(page)
  await carte(page, 'a').getByRole('button', { name: /^Renommer/ }).click()
  await taper(page, 'Vieux brouillon')
  await deuxAppuis(page.getByRole('button', { name: 'Ne plus garder le circuit Le rond' }))
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Garder le circuit Le rond' }).click()
  await expect(page.getByRole('textbox', { name: 'Nom du circuit' })).toHaveCount(0)
  await carte(page, 'a').getByRole('button', { name: 'Renommer le circuit Le rond' }).click()
  await expect(page.getByRole('textbox', { name: 'Nom du circuit' })).toHaveValue('Le rond')
})

test('après une copie remise à la place des données, le vieux texte ne revient pas', async ({ page }) => {
  await ouvrir(page)
  await ouvrirReglages(page)
  const [fichier] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Enregistrer une copie' }).click()])
  const onglet = (nom: string) => page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: nom }).click()
  await onglet('Mes circuits')
  await carte(page, 'a').getByRole('button', { name: /^Renommer/ }).click()
  await taper(page, 'Vieux brouillon')
  await ouvrirReglages(page)
  await page.getByLabel('Fichier de copie').setInputFiles(await fichier.path())
  await page.getByRole('button', { name: 'Remplacer par la copie' }).click()
  await onglet('Mes circuits')
  await expect(carte(page, 'a').getByRole('heading')).toHaveText('Le rond')
  await expect(page.getByRole('textbox', { name: 'Nom du circuit' })).toHaveCount(0)
})

for (const taille of [100, 200])
  test(`un nom très long, sans espace, tient à 320 px, texte à ${taille} %`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await ouvrir(page)
    if (taille > 100) await page.addStyleTag({ content: `html { font-size: ${taille}% !important }` })
    const large = () => page.evaluate(() => document.documentElement.scrollWidth)
    const debordent = () =>
      page.locator('.idee').evaluateAll((l) =>
        l.flatMap((c) => {
          const { left, right } = c.getBoundingClientRect()
          return [...c.querySelectorAll('.nom-circuit, .nom-circuit *, h3')].filter((e) => e.getBoundingClientRect().right > right + 0.5 || e.getBoundingClientRect().left < left - 0.5).map((e) => e.className || e.tagName)
        }),
      )
    await carte(page, 'a').getByRole('button', { name: /^Renommer/ }).click()
    expect(await debordent()).toEqual([])
    const champ = await taper(page, 'Anticonstitutionnellementanticonstitutionnellement')
    await expect(champ).toHaveValue('Anticonstitutionnellementanticonstitutio')
    for (const nom of ['Enregistrer', 'Annuler']) expect((await page.getByRole('button', { name: nom, exact: true }).boundingBox())!.height).toBeGreaterThanOrEqual(60)
    await page.keyboard.press('Enter')
    expect(await debordent()).toEqual([])
    expect((await carte(page, 'a').getByRole('button', { name: /^Renommer/ }).boundingBox())!.height).toBeGreaterThanOrEqual(60)
    expect(await large()).toBeLessThanOrEqual(320)
    await carte(page, 'a').locator('.apercu').click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Anticonstitutionnellementanticonstitutio')
    expect(await large()).toBeLessThanOrEqual(320)
  })

for (const width of [360, 390])
  test(`sur une carte, à ${width} px, « Enregistrer » et « Annuler » ne se coupent pas (issue 1050)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 780 })
    await ouvrir(page)
    await carte(page, 'a').getByRole('button', { name: /^Renommer/ }).click()
    for (const nom of ['Enregistrer', 'Annuler']) {
      const bouton = carte(page, 'a').getByRole('button', { name: nom, exact: true })
      const lignes = await bouton.evaluate((e) => {
        const mot = document.createRange()
        mot.selectNodeContents(e)
        return new Set([...mot.getClientRects()].map((r) => Math.round(r.top))).size
      })
      expect(lignes, nom).toBe(1)
      expect((await bouton.boundingBox())!.height).toBeGreaterThanOrEqual(60)
    }
  })

test('à 320 × 568, texte à 200 %, le champ, « Enregistrer » et « Annuler » s’ouvrent au-dessus du menu (issue 1049)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrir(page)
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  await carte(page, 'a').getByRole('button', { name: /^Renommer/ }).click()
  await expect(page.getByRole('textbox', { name: 'Nom du circuit' })).toBeFocused()
  const menu = (await page.getByRole('navigation', { name: 'Menu principal' }).boundingBox())!.y
  for (const element of [page.getByRole('textbox', { name: 'Nom du circuit' }), ...['Enregistrer', 'Annuler'].map((name) => page.getByRole('button', { name, exact: true }))]) {
    const boite = (await element.boundingBox())!
    expect(boite.y).toBeGreaterThanOrEqual(0)
    expect(boite.y + boite.height).toBeLessThanOrEqual(menu + 0.5)
  }
})
