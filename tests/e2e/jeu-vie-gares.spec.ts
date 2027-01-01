import { expect, test, type Page } from '@playwright/test'

/** La vie autour des gares : elle remue, répond au doigt et au train, sans prendre un appui à un aiguillage. */
interface Etat {
  images: number
  vue: string
  aiguilles: Record<string, number>
  aiguillages: Record<string, { x: number; y: number }>
  rames: Array<{ vitesse: number }>
  vie: Array<{ gare: string; genre: string; x: number; y: number; entier: boolean; reponses: number; ailes: number }>
  cri: string
}

const toile = (page: Page) => page.getByRole('img', { name: 'La table de rails en trois dimensions' })
const etat = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sonde: () => unknown }).sonde()) as Promise<Etat>
const reponses = async (page: Page, gare: string) => (await etat(page)).vie.filter((v) => v.gare === gare).map((v) => v.reponses)

async function ouvrir(page: Page, niveau: number) {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('tchoutchou-jeu-v1', JSON.stringify(Object.fromEntries(['depart', 'trois-gares', 'colline', 'aiguillage', 'wagon-oublie', 'deux-boucles', 'train-lent', 'croisement', 'deux-trains'].map((n) => [n, 1])))))
  await page.reload()
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await page.getByRole('button', { name: new RegExp(`^Niveau ${niveau},`) }).click()
  await expect.poll(async () => (await etat(page)).images, { timeout: 60_000 }).toBeGreaterThan(2)
}

/** Moins de 300 ms après un appui, Babylon prend le suivant pour la fin d'un double appui et le jeu l'ignore. */
const DOUBLE_APPUI = 350
let dernier = 0
async function toucher(page: Page, p: { x: number; y: number }) {
  await expect.poll(() => Date.now() - dernier, { intervals: [50] }).toBeGreaterThan(DOUBLE_APPUI)
  const cadre = (await toile(page).boundingBox())!
  await page.mouse.click(cadre.x + p.x, cadre.y + p.y)
  dernier = Date.now()
}

test('le moulin tourne tout seul ; la mare répond au doigt, et chaque gare au train qui s’arrête chez elle', async ({ page }) => {
  test.setTimeout(150_000)
  await ouvrir(page, 1)
  const moulin = async () => (await etat(page)).vie.find((v) => v.genre === 'moulin')!.ailes
  const depart = await moulin()
  await expect.poll(moulin).toBeGreaterThan(depart + 0.1)
  // Tout se voit à l'ouverture : le milieu de chaque coin est sur la toile.
  const cadre = (await toile(page).boundingBox())!
  const { vie } = await etat(page)
  for (const v of vie) {
    expect(v.x > 0 && v.x < cadre.width && v.y > 0 && v.y < cadre.height, `${v.genre} de ${v.gare}`).toBe(true)
  }
  await toucher(page, vie.find((v) => v.gare === 'plage' && v.genre === 'etang')!)
  await expect.poll(async () => (await etat(page)).vie.filter((v) => v.reponses > 0).map((v) => `${v.gare} ${v.genre}`)).toEqual(['plage etang'])
  // Le train n'a rien fait de cet appui.
  expect((await etat(page)).rames[0]!.vitesse).toBe(0)
  await page.getByRole('button', { name: 'Vite' }).click()
  await expect.poll(() => toile(page).evaluate((c) => {
    const d = (c as unknown as { devant: () => Record<string, number | null> }).devant().ville
    return d != null && d > 120 && d < 420
  }), { timeout: 40_000, intervals: [50] }).toBe(true)
  expect(await reponses(page, 'ville')).toEqual([0, 0])
  await page.getByRole('button', { name: 'Arrêt' }).click()
  await expect.poll(() => reponses(page, 'ville'), { timeout: 30_000 }).toEqual([1, 1])
  expect(Math.max(...(await reponses(page, 'plage')))).toBe(1)
})

test('un aiguillage touché au doigt bascule, et rien d’autre ne répond', async ({ page }) => {
  await ouvrir(page, 4)
  await toucher(page, (await etat(page)).aiguillages['p:avant']!)
  await expect.poll(async () => (await etat(page)).aiguilles['p:avant']).toBe(1)
  expect((await etat(page)).vie.every((v) => v.reponses === 0)).toBe(true)
})

for (const niveau of [7, 8, 9, 10]) {
  test(`niveau ${niveau} : toucher le milieu d’une mare la fait répondre, sans tourner l’aiguillage voisin ; un appui à côté d’un bouton le tourne encore`, async ({ page }) => {
    test.setTimeout(150_000)
    for (const ecran of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(ecran)
      await ouvrir(page, niveau)
      const { aiguilles, aiguillages, vie } = await etat(page)
      for (const v of vie) expect(v.entier, `${v.genre} de ${v.gare} tient dans l’image`).toBe(true)
      expect(vie.some((v) => v.genre === 'etang')).toBe(true)
      for (const [i, v] of vie.entries()) {
        if (v.genre !== 'etang') continue
        await toucher(page, v)
        await expect.poll(async () => (await etat(page)).vie[i]!.reponses, { message: `la mare de ${v.gare}` }).toBe(1)
      }
      expect((await etat(page)).aiguilles).toEqual(aiguilles)
      // À 16 pixels du bouton le plus proche d'une mare, du côté de la mare.
      const paires = vie.filter((v) => v.genre === 'etang').flatMap((v) => Object.entries(aiguillages).map(([id, a]) => ({ id, a, v, d: Math.hypot(v.x - a.x, v.y - a.y) })))
      const { id, a, v, d } = paires.sort((p, q) => p.d - q.d)[0]!
      await toucher(page, { x: a.x + ((v.x - a.x) * 16) / d, y: a.y + ((v.y - a.y) * 16) / d })
      await expect.poll(async () => (await etat(page)).aiguilles[id]).not.toBe(aiguilles[id])
    }
  })
}

for (const [nom, prepare] of [
  ['« moins d’animations »', (page: Page) => page.emulateMedia({ reducedMotion: 'reduce' })],
  ['« Le train tressaute » arrêté dans « Au calme »', (page: Page) => page.addInitScript(() => localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ secousses: false, fumee: false })))],
] as const) {
  test(`avec ${nom}, la vie est là et ne bouge pas, même touchée`, async ({ page }) => {
    await prepare(page)
    await ouvrir(page, 1)
    const { vie, images } = await etat(page)
    expect(vie.length).toBeGreaterThan(1)
    await toucher(page, vie.find((v) => v.genre === 'etang')!)
    await expect.poll(async () => (await etat(page)).images, { timeout: 30_000 }).toBeGreaterThan(images + 6)
    expect((await etat(page)).vie).toEqual(vie)
  })
}

test('en jeu libre, le moulin et la mare de la fiche vivent aussi', async ({ page }) => {
  test.setTimeout(150_000)
  // Au téléphone debout, un troupeau était coupé par le bord droit.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: /^Voir le train rouler/ }).first().click()
  await page.getByRole('button', { name: 'Piloter dans le jeu' }).click()
  await expect.poll(async () => (await etat(page)).images, { timeout: 60_000 }).toBeGreaterThan(2)
  // Chaque coin tient en entier dans l'image, ses bêtes comprises.
  for (const v of (await etat(page)).vie) expect(v.entier, `${v.genre} de ${v.gare}`).toBe(true)
  const moulin = async () => (await etat(page)).vie.find((v) => v.genre === 'moulin')!.ailes
  const depart = await moulin()
  await expect.poll(moulin).toBeGreaterThan(depart + 0.1)
  const mare = (await etat(page)).vie.find((v) => v.genre === 'etang')!
  await toucher(page, mare)
  await expect.poll(async () => (await etat(page)).vie.find((v) => v.genre === 'etang' && v.gare === mare.gare)!.reponses).toBe(1)
})

const CRIS: Record<string, string> = { vaches: 'meuh', animal: 'meuh', ferme: 'meuh', moutons: 'bêê', etang: 'coin-coin', moulin: 'souffle' }

for (const niveau of [1, 4]) {
  test(`niveau ${niveau} : la bête, la mare ou le moulin touché se fait entendre (issue 833)`, async ({ page }) => {
    test.setTimeout(150_000)
    await ouvrir(page, niveau)
    const { vie } = await etat(page)
    expect((await etat(page)).cri).toBe('')
    for (const v of vie) {
      await toucher(page, v)
      await expect.poll(async () => (await etat(page)).cri, { message: `${v.genre} de ${v.gare}` }).toBe(CRIS[v.genre])
    }
  })
}

test('le son coupé, le coin touché répond sans bruit (issue 833)', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ son: false })))
  await ouvrir(page, 1)
  const mare = (await etat(page)).vie.find((v) => v.genre === 'etang')!
  await toucher(page, mare)
  await expect.poll(async () => (await etat(page)).vie.find((v) => v.genre === 'etang' && v.gare === mare.gare)!.reponses).toBe(1)
  expect((await etat(page)).cri).toBe('')
})
