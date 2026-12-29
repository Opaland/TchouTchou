import { expect, test, type Page } from '@playwright/test'
import { deuxAppuis } from './entree'

/** Le contenu du premier coffret : douze courbes, deux droites, un pont et le tunnel qui le porte. */
const COFFRET_20 = { 'courbe-grande': 12, 'droite-longue': 2, rampe: 2, tunnel: 1 }

async function ouvrir(page: Page, state: Record<string, unknown> = { inventaire: COFFRET_20 }) {
  await page.addInitScript((s) => {
    if (sessionStorage.getItem('deja')) return
    sessionStorage.setItem('deja', '1')
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: s, version: 0 }))
  }, state)
  await page.goto('/')
  await page.getByRole('button', { name: 'Des défis' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Les défis' })).toBeVisible()
}
const relever = (page: Page, titre: string) => page.getByRole('button', { name: new RegExp(`^${titre}.*J’essaie$`) })
const poser = async (page: Page, nom: RegExp, fois: number) => {
  for (let i = 0; i < fois; i++) await page.getByRole('group', { name: 'Pièces à poser' }).getByRole('button', { name: nom }).click()
}
const etat = (page: Page) => page.locator('.etat')

test('un défi raté dit ce qui manque ; réussi, il gagne son étoile, gardée après rechargement', async ({ page }) => {
  await ouvrir(page)
  await relever(page, 'Tourne des deux côtés').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Défi\s: Tourne des deux côtés/)
  await poser(page, /^Grande courbe à gauche/, 8)
  await expect(etat(page)).toContainText('Pas encore…')
  // La règle reste en image, même ratée.
  await expect(page.locator('h1 .image-defi svg')).toBeVisible()
  await expect(etat(page)).toContainText('Il tourne d’un seul côté.')
  // Ici, garder n'est pas le geste utile, et « Finir tout seul » ne connaît pas la règle.
  await expect(page.getByRole('button', { name: 'Garder ce circuit' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Retirer la dernière pièce' })).toHaveClass(/principal/)
  await page.waitForTimeout(800)
  await deuxAppuis(page.getByRole('button', { name: 'Tout effacer' }))
  await expect(page.getByRole('button', { name: 'Finir tout seul' })).toHaveCount(0)
  // Le défi reste : D, cinq G, D, cinq G.
  await page.waitForTimeout(800)
  for (let k = 0; k < 2; k++) {
    await poser(page, /^Grande courbe à droite/, 1)
    await poser(page, /^Grande courbe à gauche/, 5)
  }
  await expect(etat(page)).toContainText('Défi réussi !')
  await page.waitForTimeout(800)
  await page.getByRole('button', { name: 'Un autre défi' }).click()
  await expect(page.getByText('1 défi réussi sur 6.')).toBeVisible()
  await expect(page.locator('.collection .gagnee')).toHaveCount(1)
  await expect(page.locator('.defi .image .gagnee')).toHaveCount(1)
  await page.reload()
  await page.getByRole('button', { name: 'Des défis' }).click()
  await expect(relever(page, 'Tourne des deux côtés. Réussi !')).toContainText('Réussi !')
})

test('« La solution » ouvre un circuit qui se monte, et revient aux défis', async ({ page }) => {
  await ouvrir(page)
  await page.getByRole('button', { name: /^La solution : Passe sous ton pont$/ }).click()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  await expect(page.getByText('Il manque des pièces')).toHaveCount(0)
  await page.getByRole('button', { name: 'Retour aux défis' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Les défis' })).toBeVisible()
})

test('le bouton « retour » du téléphone remonte d’un écran à la fois : atelier, défis, idées', async ({ page }) => {
  await ouvrir(page)
  await relever(page, 'Fais un pont').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Défi\s: Fais un pont/)
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Les défis' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
})

test('caisse vide : les défis sont ceux du coffret d’essai ; trop peu de rails : on le dit', async ({ page }) => {
  await ouvrir(page, {})
  await expect(page.locator('.defi').first()).toBeVisible()
  await page.getByRole('button', { name: 'Retour' }).click()
  await page.evaluate(() => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: { 'droite-longue': 3 } }, version: 0 })))
  await page.reload()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Des défis' }).click()
  await expect(page.getByText(/Pas de défi pour l’instant/)).toBeVisible()
  await expect(page.locator('.defi')).toHaveCount(0)
})

test('garder un défi réussi ramène aux défis, pas à « Mes circuits »', async ({ page }) => {
  await ouvrir(page)
  await relever(page, 'Que des virages').click()
  await poser(page, /^Grande courbe à gauche/, 8)
  await page.waitForTimeout(800)
  await page.getByRole('button', { name: 'Garder ce circuit' }).click()
  await page.getByRole('button', { name: 'Retour aux défis' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Les défis' })).toBeFocused()
})

test('recharger la fiche d’un défi gardé y ramène, et « Retour aux défis » aussi', async ({ page }) => {
  await ouvrir(page)
  await relever(page, 'Que des virages').click()
  await poser(page, /^Grande courbe à gauche/, 8)
  await page.waitForTimeout(800)
  await page.getByRole('button', { name: 'Garder ce circuit' }).click()
  const titre = await page.getByRole('heading', { level: 1 }).innerText()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre)
  // Le bouton « retour » du téléphone referme la fiche, sans quitter l'application.
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Les défis' })).toBeVisible()
  // Refermée, elle ne revient pas.
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
})

/** Tout ce qui se met à sonner dans la page : la hauteur de chaque cloche enregistrée, et les notes calculées. */
async function ecouter(page: Page, reglages: Record<string, unknown> = {}) {
  await page.addInitScript((r) => {
    localStorage.setItem('tchoutchou-train-v1', JSON.stringify(r))
    const entendus: number[] = []
    ;(window as unknown as { entendus: number[] }).entendus = entendus
    const cloche = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...a: Parameters<typeof cloche>) {
      entendus.push(Math.round(this.playbackRate.value * 100))
      return cloche.apply(this, a)
    }
    const note = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...a: Parameters<typeof note>) {
      entendus.push(-1)
      return note.apply(this, a)
    }
  }, reglages)
}
const entendus = (page: Page) => page.evaluate(() => (window as unknown as { entendus: number[] }).entendus)

test('un défi réussi se fête au carillon de gare, une fois ; le rouvrir déjà réussi ne le fait pas sonner', async ({ page }) => {
  await ecouter(page)
  const cloche = page.waitForResponse(/carillon-cloche\.mp3/)
  await ouvrir(page)
  await relever(page, 'Que des virages').click()
  await poser(page, /^Grande courbe à gauche/, 7)
  // La cloche se prépare dès la première pièce.
  await (await cloche).finished()
  await page.waitForTimeout(500)
  expect(await entendus(page)).toEqual([])
  await poser(page, /^Grande courbe à gauche/, 1)
  await expect(etat(page)).toContainText('Défi réussi !')
  // La, do dièse, si, mi : les hauteurs du carillon de gare.
  await expect.poll(() => entendus(page)).toEqual([168, 212, 189, 252])
  await page.waitForTimeout(800)
  await page.getByRole('button', { name: 'Un autre défi' }).click()
  await relever(page, 'Que des virages').click()
  await expect(etat(page)).toContainText('Défi réussi !')
  await page.waitForTimeout(500)
  expect(await entendus(page)).toHaveLength(4)
})

test('cloche arrivée trop tard, la boucle déjà rouverte : elle ne sonne pas', async ({ page }) => {
  await ecouter(page)
  let laisser = () => {}
  const attente = new Promise<void>((r) => (laisser = r))
  await page.route(/assets\/son-.*\.js/, async (route) => {
    await attente
    await route.continue()
  })
  await ouvrir(page)
  await relever(page, 'Que des virages').click()
  await poser(page, /^Grande courbe à gauche/, 8)
  await expect(etat(page)).toContainText('Défi réussi !')
  await page.getByRole('button', { name: /Retirer la dernière/ }).click()
  await expect(etat(page)).not.toContainText('Défi réussi !')
  const cloche = page.waitForResponse(/carillon-cloche\.mp3/)
  laisser()
  await (await cloche).finished()
  await page.waitForTimeout(700)
  expect(await entendus(page)).toEqual([])
})

for (const [quoi, reglages] of [['le son coupé', { son: false }], ['les bruits du train coupés dans « Au calme »', { volumes: { train: 'coupe' } }]] as const)
  test(`${quoi} : un défi réussi se fête en silence, et rien n’est chargé`, async ({ page }) => {
    const demandes: string[] = []
    page.on('request', (r) => r.url().includes('/sons/') && demandes.push(r.url()))
    await ecouter(page, reglages)
    await ouvrir(page)
    await relever(page, 'Que des virages').click()
    await poser(page, /^Grande courbe à gauche/, 8)
    await expect(etat(page)).toContainText('Défi réussi !')
    await page.waitForTimeout(800)
    expect(await entendus(page)).toEqual([])
    expect(demandes).toEqual([])
  })

for (const largeur of [320, 360, 390])
  test(`l’entrée des défis se voit dès l’ouverture, au-dessus du circuit, à ${largeur} pixels`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 700 })
    await page.addInitScript((c) => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: c }, version: 0 })), COFFRET_20)
    await page.goto('/')
    const hauts = await Promise.all(['Je veux…', 'Inventer un circuit', 'Des défis'].map(async (name) => (await page.getByRole('button', { name }).boundingBox())!.y))
    expect(new Set(hauts.map(Math.round)).size).toBe(1)
  })

for (const police of ['Baloo 2 Variable', 'Inter', 'DejaVu Sans'])
  for (const largeur of [320, 360, 375, 390, 412])
    test(`les trois entrées tiennent sur une ligne, mots entiers, en ${police}, à ${largeur} pixels`, async ({ page }) => {
      // La ligne tenait à 1,6 pixel près : la police de secours d'une autre machine la coupait en deux.
      await page.setViewportSize({ width: largeur, height: 700 })
      await page.addInitScript((c) => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: c }, version: 0 })), COFFRET_20)
      await page.goto('/')
      await page.addStyleTag({ content: `body, button { font-family: '${police}', 'DejaVu Sans' !important; }` })
      await page.evaluate(() => document.fonts.ready)
      const ligne = page.locator('.je-veux > .actions')
      const mesures = await ligne.evaluate((e) => {
        const boutons = [...e.querySelectorAll('button')]
        return {
          hauts: new Set(boutons.map((b) => Math.round(b.getBoundingClientRect().y))).size,
          // Contre l'écran, même marge à droite qu'à gauche : la page, elle, s'élargirait avec ses boutons.
          marge: window.innerWidth - e.getBoundingClientRect().left - Math.max(...boutons.map((b) => b.getBoundingClientRect().right)),
          coupes: boutons.filter((b) => b.scrollWidth > b.clientWidth).map((b) => b.textContent),
        }
      })
      expect(mesures.hauts).toBe(1)
      expect(mesures.marge).toBeGreaterThanOrEqual(0)
      expect(mesures.coupes).toEqual([])
    })
