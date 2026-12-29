import { expect, test, type Page } from '@playwright/test'

/** Jouer à deux : à qui le tour, le record rappelé, « Mon circuit », et rien ne part avant l'enfant. */
interface Etat {
  images: number
  temps: number
  commencee: boolean
  rames: Array<{ id: string; vitesse: number }>
}

const toile = (page: Page) => page.getByRole('img', { name: 'La table de rails en trois dimensions' })
const etat = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sonde: () => unknown }).sonde()) as Promise<Etat>
const devant = (page: Page, gare: string) => toile(page).evaluate((c, g) => (c as unknown as { devant: () => Record<string, number | null> }).devant()[g], gare)
const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true })
const animal = (page: Page, nom: string) => page.getByRole('group', { name: 'Qui joue ?' }).getByRole('button', { name: nom })
const etoilesGardees = (page: Page) =>
  page.evaluate(() => ({ renard: JSON.parse(localStorage.getItem('tchoutchou-jeu-v1') ?? '{}'), autres: JSON.parse(localStorage.getItem('tchoutchou-jeu-joueurs-v1') ?? '{}') }))

type Etoiles = Record<string, number>
async function ouvrirLeJeu(page: Page, renard: Etoiles = {}, etoiles: Record<string, Etoiles> = {}, favoris: unknown[] = []) {
  await page.goto('/')
  await page.evaluate(
    ([renard, etoiles, favoris]) => {
      localStorage.setItem('tchoutchou-jeu-v1', JSON.stringify(renard))
      localStorage.setItem('tchoutchou-jeu-joueurs-v1', JSON.stringify({ courant: 'renard', etoiles }))
      if (favoris.length) localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { favoris }, version: 0 }))
    },
    [renard, etoiles, favoris] as const,
  )
  await page.reload()
  await bouton(page, 'Jouer').click()
  await expect(page.getByRole('heading', { name: 'Chef de gare' })).toBeVisible()
}

/** Roule vite jusqu'à l'approche de la gare, puis demande l'arrêt : le train vient se ranger tout seul. */
async function arreterA(page: Page, gare: string) {
  await bouton(page, 'Vite').click()
  await expect.poll(async () => {
    const d = await devant(page, gare)
    return d != null && d > 120 && d < 420
  }, { timeout: 40_000, intervals: [50] }).toBe(true)
  await bouton(page, 'Arrêt').click()
  await expect.poll(async () => (await etat(page)).rames[0]!.vitesse, { timeout: 30_000 }).toBe(0)
}

async function gagner(page: Page) {
  await arreterA(page, 'ville')
  await arreterA(page, 'plage')
  await expect(page.getByRole('dialog', { name: 'Bravo !' })).toBeVisible()
}

test('à deux : une partie moins bonne rappelle le record, puis la main passe et les étoiles vont à l’autre', async ({ page }) => {
  test.setTimeout(240_000)
  await ouvrirLeJeu(page, { depart: 3 }, { grenouille: { depart: 1 } })
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  // Le temps court dès le premier geste : on le laisse passer pour perdre la troisième étoile.
  await bouton(page, 'Arrêt').click()
  await expect.poll(async () => (await etat(page)).temps, { timeout: 120_000 }).toBeGreaterThan(45)
  await gagner(page)
  const carte = page.getByRole('dialog', { name: 'Bravo !' })
  await expect(carte.getByRole('img', { name: 'Renard', exact: true })).toBeVisible()
  await expect(carte.getByLabel('2 étoiles sur 3', { exact: true })).toBeVisible()
  await expect(carte.getByRole('img', { name: 'Ton record : 3 étoiles sur 3' })).toBeVisible()
  const relais = carte.getByRole('group', { name: 'À qui le tour ?' }).getByRole('button')
  await expect(relais).toHaveCount(1)
  for (const [largeur, hauteur] of [[320, 568], [360, 740], [390, 844], [740, 360], [820, 1180]] as const) {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await expect(relais).toBeInViewport({ ratio: 1 })
    const b = (await relais.boundingBox())!
    expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(60)
    for (const nom of ['Niveau suivant', 'Rejouer', 'Retour']) await expect(carte.getByRole('button', { name: nom, exact: true })).toBeInViewport({ ratio: 1 })
    // Rien à faire défiler, rien qui sorte sur les côtés.
    expect(await page.locator('.jeu-bravo').evaluate((e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight])).toEqual([0, 0])
  }
  await carte.getByRole('button', { name: 'Au tour de Grenouille' }).click()

  // Le même niveau, neuf, pour la grenouille.
  await expect(carte).toBeHidden()
  await expect(page.getByRole('heading', { name: '1. Premier départ' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Joueur : Grenouille' })).toBeVisible()
  await expect(page.getByTestId('livres')).toHaveText('0/2')
  expect(await etat(page)).toMatchObject({ commencee: false, temps: 0 })
  await gagner(page)
  await expect(carte.getByRole('img', { name: 'Grenouille', exact: true })).toBeVisible()
  // Sa partie bat son record : rien à rappeler. Et la main peut revenir au renard.
  await expect(carte.getByRole('img', { name: /^Ton record/ })).toHaveCount(0)
  await expect(carte.getByRole('button', { name: 'Au tour de Renard' })).toBeVisible()
  const { renard, autres } = await etoilesGardees(page)
  expect(renard).toEqual({ depart: 3 })
  expect(autres.etoiles.grenouille.depart).toBeGreaterThan(1)
  await carte.getByRole('button', { name: 'Retour' }).click()
  await expect(animal(page, 'Grenouille')).toHaveAttribute('aria-pressed', 'true')
})

test('seul à jouer : la carte de fin ne propose personne d’autre', async ({ page }) => {
  test.setTimeout(150_000)
  await ouvrirLeJeu(page)
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  await gagner(page)
  const carte = page.getByRole('dialog', { name: 'Bravo !' })
  await expect(carte.getByRole('img', { name: 'Renard', exact: true })).toBeVisible()
  await expect(carte.getByRole('group', { name: 'À qui le tour ?' })).toHaveCount(0)
  await expect(carte.getByRole('img', { name: /^Ton record/ })).toHaveCount(0)
  await expect(carte.getByRole('button')).toHaveText(['Niveau suivant', 'Rejouer', 'Retour'])
})

const SEPT = { depart: 1, 'trois-gares': 1, colline: 1, aiguillage: 1, 'wagon-oublie': 1, 'deux-boucles': 1, 'train-lent': 1 }

for (const n of [7, 8]) {
  test(`niveau ${n} : le train gris et le temps attendent le premier geste, et l’écran dit « À toi ! »`, async ({ page }) => {
    await ouvrirLeJeu(page, SEPT)
    await page.getByRole('button', { name: new RegExp(`^Niveau ${n},`) }).click()
    await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(3)
    await expect(page.getByRole('status')).toContainText('À toi !')
    await expect(bouton(page, 'Doucement')).toHaveClass(/appel/)
    // Regarder et écouter n'est pas jouer.
    await page.getByRole('button', { name: /^Changer de vue/ }).click()
    await bouton(page, 'Son').click()
    await bouton(page, 'Klaxon').click()
    await page.getByRole('button', { name: /^Changer le temps/ }).click()
    const images = (await etat(page)).images
    await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(images + 5)
    const attente = await etat(page)
    expect(attente).toMatchObject({ commencee: false, temps: 0 })
    expect(attente.rames.find((r) => r.id === 'gris')!.vitesse).toBe(0)
    await page.getByRole('button', { name: /^Aiguillage 1 :/ }).click()
    await expect.poll(async () => (await etat(page)).rames.find((r) => r.id === 'gris')!.vitesse).toBeGreaterThan(20)
    await expect(page.getByText('À toi !')).toHaveCount(0)
    await expect(bouton(page, 'Doucement')).not.toHaveClass(/appel/)
  })
}

const courbes = (n: number) => Array.from({ length: n }, () => ({ piece: 'courbe-grande', sens: 1 }))
const ROND = { circuit: { id: 'rond', nom: 'Le rond de Zélie', elements: courbes(8) }, ajoute: 1 }
const OUVERT = { circuit: { id: 'ouvert', nom: 'Pas fini', elements: courbes(3) }, ajoute: 2 }

test('« Mon circuit », en haut du menu, ouvre le dernier circuit gardé où l’on peut jouer', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 })
  await ouvrirLeJeu(page, {}, {}, [ROND, OUVERT])
  const raccourci = page.getByRole('button', { name: /^Mon circuit/ })
  await expect(raccourci).toHaveAccessibleName('Mon circuit Le rond de Zélie')
  await expect(raccourci).toBeInViewport({ ratio: 1 })
  const b = (await raccourci.boundingBox())!
  expect(b.height).toBeGreaterThanOrEqual(60)
  expect(b.y).toBeLessThan((await page.getByRole('button', { name: /^Niveau 1,/ }).boundingBox())!.y)
  // Bien plus loin dans les niveaux, l'arrivée défile jusqu'au train sans l'emporter, ni lui ni les animaux.
  const huit = { ...SEPT, croisement: 1 }
  await ouvrirLeJeu(page, huit, {}, [ROND, OUVERT])
  await expect.poll(() => page.evaluate(() => document.scrollingElement!.scrollTop)).toBeGreaterThan(100)
  await expect(raccourci).toBeInViewport({ ratio: 0.99 })
  const [r, qui, ici] = await Promise.all([raccourci, page.getByRole('group', { name: 'Qui joue ?' }), page.locator('.jeu-niveaux [aria-current="step"]')].map(async (l) => (await l.boundingBox())!))
  expect(qui!.y).toBeGreaterThanOrEqual(r!.y + r!.height)
  expect(ici!.y).toBeGreaterThanOrEqual(qui!.y + qui!.height)
  await raccourci.click()
  await expect(page.getByRole('heading', { name: 'Le rond de Zélie' })).toBeVisible()
  await expect(toile(page)).toBeVisible()
})

test('sans circuit gardé, ou quand aucun ne se joue, pas de raccourci', async ({ page }) => {
  await ouvrirLeJeu(page)
  await expect(page.getByRole('button', { name: /^Mon circuit/ })).toHaveCount(0)
  await ouvrirLeJeu(page, {}, {}, [OUVERT])
  await expect(bouton(page, 'Pas fini')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Mon circuit/ })).toHaveCount(0)
})
