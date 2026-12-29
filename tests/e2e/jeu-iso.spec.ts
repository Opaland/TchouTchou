import { expect, test, type Page } from '@playwright/test'

/** Un circuit fermé qui emploie chaque pièce particulière, avec un pont. */
const CODE = 'GGGGYyPKAMNLLLGGGGOFHQVVVL'
const LIEN = `/#circuit=${CODE}&nom=Tout`
/** Ce que la famille a posé : une gare, deux arbres, deux vaches, un tunnel et un passage à niveau. */
const POSES = [
  { genre: 'gare', x: 258, y: 43, variante: 0 },
  { genre: 'arbre', x: 300, y: 200, variante: 1 },
  { genre: 'arbre', x: 375, y: 400, variante: 2 },
  { genre: 'animal', x: 375, y: 250, variante: 3 },
  { genre: 'animal', x: 375, y: 150, variante: 4 },
  { genre: 'tunnel', x: 0, y: 0, rang: 25, variante: 5 },
  { genre: 'passage', x: 0, y: 0, rang: 24, variante: 6 },
]

interface Chose {
  sorte: string
  x: number
  y: number
  /** Les sommets réellement peints autour de sa place. */
  sommets: number
}

interface Iso {
  images: number
  iso: { choses: Chose[]; modele: string; train: string[] }
  rames: Array<{ id: string; vitesse: number }>
}

const toile = (page: Page) => page.getByRole('img', { name: 'La table de rails en trois dimensions' })
const sonde = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sonde: () => unknown }).sonde()) as Promise<Iso>

async function preparer(page: Page) {
  await page.goto(LIEN)
  await expect(page.getByRole('button', { name: 'Piloter dans le jeu' })).toBeVisible()
  await page.evaluate(
    ([code, poses]) => {
      const garde = JSON.parse(localStorage.getItem('tchoutchou-v1')!) as { state: Record<string, unknown> }
      garde.state.decors = { [code as string]: poses }
      garde.state.inventaire = { 'courbe-grande': 12, 'droite-longue': 6, pilier: 4, tunnel: 2, rampe: 2 }
      garde.state.materiel = { locomotive: 1, wagon: 2, voiture: 1 }
      localStorage.setItem('tchoutchou-v1', JSON.stringify(garde))
      localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ modele: 'diesel' }))
    },
    [CODE, POSES] as const,
  )
  await page.reload()
}

async function verifier(page: Page, plan: Array<[string, number, number]>) {
  await expect.poll(async () => (await sonde(page)).images, { timeout: 60_000 }).toBeGreaterThan(2)
  const { iso } = await sonde(page)
  const de = (sorte: string) => iso.choses.filter((c) => c.sorte === sorte)
  const compte = Object.fromEntries(
    ['aiguillage-gauche', 'aiguillage-droit', 'passage', 'clochette', 'pont-arcs', 'grand-pont', 'y-un', 'y-deux', 'plaque', 'pilier', 'decor:gare', 'decor:arbre', 'decor:animal', 'decor:tunnel'].map((s) => [s, de(s).length]),
  )
  expect(compte).toEqual({
    'aiguillage-gauche': 1, 'aiguillage-droit': 1, passage: 2, clochette: 1, 'pont-arcs': 1, 'grand-pont': 1, 'y-un': 1, 'y-deux': 1, plaque: 1,
    pilier: 1, 'decor:gare': 1, 'decor:arbre': 2, 'decor:animal': 2, 'decor:tunnel': 1,
  })
  // Chacun est vraiment dans la scène, et pas seulement compté.
  expect(iso.choses.filter((c) => c.sommets === 0).map((c) => c.sorte)).toEqual([])
  // Aux mêmes places que sur le plan de la fiche.
  expect(plan.length).toBe(5)
  for (const [genre, x, y] of plan) expect(de(`decor:${genre}`).some((c) => Math.hypot(c.x - x, c.y - y) < 2), `${genre} en ${x} ; ${y}`).toBe(true)
  // Le paysage de « En relief » : sa ferme et ses bêtes, son étang, son moulin, ses maisons, ses jouets.
  for (const sorte of ['paysage:ferme', 'paysage:etang', 'paysage:moulin', 'paysage:maison', 'paysage:fleurs']) expect(de(sorte).length, sorte).toBeGreaterThan(0)
  expect(iso.choses.some((c) => c.sorte.startsWith('jouet:'))).toBe(true)
  // La locomotive choisie, et les wagons comptés dans « Mes rails ».
  expect(iso.modele).toBe('diesel')
  expect(iso.train).toEqual(['locomotive', 'wagon', 'wagon', 'voiture'])
}

const placesDuPlan = (page: Page) =>
  page.locator('.tapis:not(.pour-impression) [data-decor]').evaluateAll((l) =>
    l.map((g) => {
      const [, x, y] = /translate\((-?[\d.]+) (-?[\d.]+)\)/.exec(g.getAttribute('transform')!)!
      return [g.getAttribute('data-decor')!, Number(x), -Number(y)] as [string, number, number]
    }),
  )

test('piloté depuis sa fiche, le circuit a dans le jeu tout ce qu’il a sur la fiche', async ({ page }) => {
  test.setTimeout(150_000)
  await preparer(page)
  const plan = await placesDuPlan(page)
  await page.getByRole('button', { name: 'Piloter dans le jeu' }).click()
  await verifier(page, plan)
  // Et le train roule toujours.
  await page.getByRole('button', { name: 'Vite' }).click()
  await expect.poll(async () => (await sonde(page)).rames[0]!.vitesse, { timeout: 30_000 }).toBeGreaterThan(50)
})

test('ouvert depuis la liste de « Chef de gare », le circuit a les mêmes choses', async ({ page }) => {
  test.setTimeout(150_000)
  await preparer(page)
  const plan = await placesDuPlan(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await page.getByRole('button', { name: 'Tout', exact: true }).click()
  await verifier(page, plan)
})

interface Bord {
  assis: number[]
  devantOeil: number
  rames: Array<{ id: string; vitesse: number }>
  trains: Array<{ aBord: string[] }>
}

test('après « Demi-tour », chacun est assis une seule fois, et la cabine ne regarde pas à travers eux', async ({ page }) => {
  test.setTimeout(300_000)
  await preparer(page)
  await page.getByRole('button', { name: 'Piloter dans le jeu' }).click()
  const bord = async () => (await sonde(page)) as unknown as Bord
  const assis = async () => (await bord()).assis.reduce((s, n) => s + n, 0)
  // Jusqu'à la première gare : « Arrêt » en approchant, le train se range à quai et des voyageurs montent.
  await page.getByRole('button', { name: 'Doucement' }).click()
  const proche = () => toile(page).evaluate((c) => Object.values((c as unknown as { devant: () => Record<string, number | null> }).devant()).some((d) => d !== null && d > 0 && d < 250))
  await expect.poll(proche, { timeout: 120_000, intervals: [200] }).toBe(true)
  await page.getByRole('button', { name: /Arrêt/ }).click()
  await expect.poll(assis, { timeout: 60_000 }).toBeGreaterThan(0)
  await expect.poll(async () => (await bord()).rames[0]!.vitesse, { timeout: 30_000 }).toBe(0)
  const montes = await assis()
  await page.getByRole('button', { name: 'Changer de sens' }).click()
  const depuis = (await sonde(page)).images
  await expect.poll(async () => (await sonde(page)).images, { timeout: 30_000 }).toBeGreaterThan(depuis + 2)
  expect(await assis()).toBe(montes)
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: /Changer de vue/ }).click()
  const vu = (await sonde(page)).images
  await expect.poll(async () => (await sonde(page)).images, { timeout: 30_000 }).toBeGreaterThan(vu + 2)
  expect((await bord()).devantOeil).toBe(0)
})

test('depuis la liste de « Chef de gare », les rails mis à la place sur la fiche sont gardés', async ({ page }) => {
  test.setTimeout(150_000)
  await preparer(page)
  // Un montage en cours, avec une droite de même longueur à la place du rail à clochette.
  await page.evaluate(([code]) => {
    const garde = JSON.parse(localStorage.getItem('tchoutchou-v1')!) as { state: Record<string, unknown> }
    garde.state.montage = { circuit: code, etape: 1, absentes: [], adapte: code!.replace('K', 'T') }
    localStorage.setItem('tchoutchou-v1', JSON.stringify(garde))
  }, [CODE] as const)
  await page.goto('/')
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await page.getByRole('button', { name: 'Tout', exact: true }).click()
  await expect.poll(async () => (await sonde(page)).images, { timeout: 60_000 }).toBeGreaterThan(2)
  const { iso } = await sonde(page)
  expect(iso.choses.filter((c) => c.sorte === 'clochette')).toHaveLength(0)
  expect(iso.choses.filter((c) => c.sorte === 'pont-arcs')).toHaveLength(1)
})
