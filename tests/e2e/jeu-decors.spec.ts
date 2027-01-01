import { expect, test, type Page } from '@playwright/test'

/** Les décors à thème : on les choisit au menu avec de gros boutons qui disent leur nom, et la table change. */
interface Etat {
  images: number
  triangles: number
  appels: number
  decor: { theme: string; genres: string[] }
}
type Voix = Window & { dites: string[] }

const NOMS = ['Campagne', 'Ville', 'Métro', 'Far West', 'Espace']
const toile = (page: Page) => page.getByRole('img', { name: 'La table de rails en trois dimensions' })
const etat = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sonde: () => unknown }).sonde()) as Promise<Etat>
const choix = (page: Page) => page.getByRole('group', { name: 'Le décor' })
const bouton = (page: Page, nom: string) => choix(page).getByRole('button', { name: nom, exact: true })

const ouvrant = (page: Page) => page.getByRole('button', { name: /^Le décor/ })
/** Les cinq décors se montrent sous le bouton « Le décor », en haut du menu. */
async function montrer(page: Page) {
  if ((await ouvrant(page).getAttribute('aria-expanded')) !== 'true') await ouvrant(page).click()
}

async function ouvrirLeMenu(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Voix
    w.dites = []
    const s = window.speechSynthesis
    s.getVoices = () => [{ lang: 'fr-FR', name: 'essai', localService: true }] as SpeechSynthesisVoice[]
    s.cancel = () => {}
    s.speak = (p) => void w.dites.push(p.text)
    window.SpeechSynthesisUtterance = class {
      constructor(public text: string) {}
    } as unknown as typeof SpeechSynthesisUtterance
  })
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('tchoutchou-jeu-v1', JSON.stringify(Object.fromEntries(['depart', 'trois-gares', 'colline', 'aiguillage', 'wagon-oublie', 'deux-boucles', 'train-lent', 'croisement'].map((n) => [n, 1])))))
  await page.reload()
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Chef de gare' })).toBeVisible()
}

test('le décor se choisit d’un gros bouton, son nom est dit, il est gardé, et la table le montre', async ({ page }) => {
  test.setTimeout(150_000)
  await ouvrirLeMenu(page)
  await montrer(page)
  await expect(choix(page).getByRole('button')).toHaveText(NOMS.map((n) => new RegExp(n)))
  await expect(bouton(page, 'Campagne')).toHaveAttribute('aria-pressed', 'true')
  await bouton(page, 'Far West').click()
  await expect(bouton(page, 'Far West')).toHaveAttribute('aria-pressed', 'true')
  await expect(bouton(page, 'Campagne')).toHaveAttribute('aria-pressed', 'false')
  expect(await page.evaluate(() => (window as unknown as Voix).dites)).toEqual(['Le Far West'])
  await page.reload()
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await montrer(page)
  await expect(bouton(page, 'Far West')).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(2)
  expect((await etat(page)).decor).toEqual({ theme: 'farwest', genres: expect.arrayContaining(['cactus']) })
})

for (const [largeur, hauteur] of [[320, 568], [390, 844]] as const)
  test(`à ${largeur} px, texte à 200 %, les cinq boutons font 60 px et rien ne sort`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await ouvrirLeMenu(page)
    await montrer(page)
    for (const taille of ['100%', '200%']) {
      await page.addStyleTag({ content: `html { font-size: ${taille} !important }` })
      const boites = await choix(page).getByRole('button').evaluateAll((bs) => bs.map((b) => {
        const r = b.getBoundingClientRect()
        return { l: r.width, h: r.height, x: r.x, fin: r.right, deborde: b.scrollWidth - b.clientWidth }
      }))
      expect(boites).toHaveLength(5)
      for (const b of boites) {
        expect(b.l, taille).toBeGreaterThanOrEqual(60)
        expect(b.h, taille).toBeGreaterThanOrEqual(60)
        expect(b.x, taille).toBeGreaterThanOrEqual(0)
        expect(b.fin, taille).toBeLessThanOrEqual(largeur + 1)
        expect(b.deborde, taille).toBeLessThanOrEqual(1)
      }
    }
  })

// Il était sous les dix niveaux : l’enfant devait faire défiler pour le trouver.
for (const [largeur, hauteur] of [[390, 700], [320, 568]] as const)
  test(`à ${largeur} × ${hauteur}, « Le décor » se voit sans défiler et ne pousse ni « Mon circuit » ni les niveaux`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.addInitScript(() => localStorage.setItem('tchoutchou-v1', JSON.stringify({ version: 0, state: { favoris: [{ ajoute: 1, circuit: { id: 'r', nom: 'Rond', elements: Array(8).fill({ piece: 'courbe-grande', sens: 1 }) } }] } })))
    await ouvrirLeMenu(page)
    for (const taille of ['100%', '200%']) {
      await page.addStyleTag({ content: `html { font-size: ${taille} !important }` })
      await page.evaluate(() => scrollTo(0, 0))
      await expect(ouvrant(page)).toBeInViewport({ ratio: 1 })
      const b = (await ouvrant(page).boundingBox())!
      expect(b.width, taille).toBeGreaterThanOrEqual(60)
      expect(b.height, taille).toBeGreaterThanOrEqual(60)
      // À 200 %, il passe sous « Retour » plutôt que de le recouvrir.
      const r = (await page.locator('.jeu-menu .retour').boundingBox())!
      expect(r.x + r.width <= b.x || r.y + r.height <= b.y, `${taille} : « Retour » recouvert`).toBe(true)
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
    }
    await page.addStyleTag({ content: 'html { font-size: 100% !important }' })
    await page.evaluate(() => scrollTo(0, 0))
    if (largeur === 390) {
      await expect(page.getByRole('button', { name: /^Mon circuit/ }).first()).toBeInViewport({ ratio: 1 })
      await expect(page.getByRole('button', { name: /^Niveau 1,/ })).toBeInViewport({ ratio: 0.9 })
    }
    await ouvrant(page).click()
    for (const nom of NOMS) await expect(bouton(page, nom)).toBeInViewport({ ratio: 1 })
    await ouvrant(page).click()
    await expect(choix(page)).toHaveCount(0)
  })

test('sans carte graphique, chaque décor reste léger à dessiner', async ({ page }) => {
  test.setTimeout(240_000)
  await ouvrirLeMenu(page)
  // Figé, pour que le test dise la même chose sur une machine avec carte graphique.
  await page.evaluate(() => localStorage.setItem('tchoutchou-jeu-qualite', 'econome'))
  const mesures: Record<string, Etat> = {}
  for (const nom of NOMS) {
    await montrer(page)
    await bouton(page, nom).click()
    await page.getByRole('button', { name: /^Niveau 9,/ }).click()
    await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(3)
    mesures[nom] = await etat(page)
    await page.getByRole('button', { name: 'Retour', exact: true }).click()
  }
  console.log(Object.entries(mesures).map(([n, m]) => `${n} : ${m.triangles} triangles, ${m.appels} dessins`).join('\n'))
  expect(new Set(Object.values(mesures).map((m) => m.decor.theme)).size).toBe(5)
  for (const [nom, m] of Object.entries(mesures)) {
    expect(m.triangles, `${nom} : triangles`).toBeLessThan(220_000)
    // Les planètes de l'espace : trois dessins de plus au plus.
    expect(m.appels, `${nom} : dessins`).toBeLessThanOrEqual(mesures.Campagne!.appels + 3)
  }
})

test('sous terre et dans l’espace, le temps choisi ne promet ni pluie ni neige (issue 1065)', async ({ page }) => {
  test.setTimeout(150_000)
  await ouvrirLeMenu(page)
  const message = page.locator('.jeu-message')
  for (const [theme, lieu] of [['metro', 'sous terre'], ['espace', 'dans l’espace']] as const) {
    await page.evaluate((t) => {
      localStorage.setItem('tchoutchou-jeu-decor', t)
      localStorage.setItem('tchoutchou-jeu-ambiance', 'nuit')
    }, theme)
    await page.reload()
    await page.getByRole('button', { name: 'Jouer', exact: true }).click()
    await page.getByRole('button', { name: /^Niveau 1,/ }).click()
    const temps = page.getByRole('button', { name: /^Changer le temps/ })
    for (const nom of ['Pluie', 'Neige']) {
      await temps.press('Enter')
      await expect(message).toHaveText(new RegExp(`^${nom}\\s: ${lieu}, rien ne tombe$`))
    }
    // Le brouillard, lui, se voit partout.
    await temps.press('Enter')
    await expect(message).toHaveText('Brouillard')
  }
})
