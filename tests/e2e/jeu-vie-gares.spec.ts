import { expect, test, type Page } from '@playwright/test'

/** La vie autour des gares : elle remue, répond au doigt et au train, sans prendre un appui à un aiguillage. */
interface Etat {
  images: number
  vue: string
  aiguilles: Record<string, number>
  aiguillages: Record<string, { x: number; y: number }>
  rames: Array<{ vitesse: number }>
  vie: Array<{ gare: string; genre: string; x: number; y: number; reponses: number; ailes: number }>
}

const toile = (page: Page) => page.getByRole('img', { name: 'La table de rails en trois dimensions' })
const etat = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sonde: () => unknown }).sonde()) as Promise<Etat>
const reponses = async (page: Page, gare: string) => (await etat(page)).vie.filter((v) => v.gare === gare).map((v) => v.reponses)

async function ouvrir(page: Page, niveau: number) {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('tchoutchou-jeu-v1', JSON.stringify({ depart: 1, 'trois-gares': 1, colline: 1 })))
  await page.reload()
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await page.getByRole('button', { name: new RegExp(`^Niveau ${niveau},`) }).click()
  await expect.poll(async () => (await etat(page)).images, { timeout: 60_000 }).toBeGreaterThan(2)
}

async function toucher(page: Page, p: { x: number; y: number }) {
  const cadre = (await toile(page).boundingBox())!
  await page.mouse.click(cadre.x + p.x, cadre.y + p.y)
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
  await page.goto('/')
  await page.getByRole('button', { name: /^Voir le train rouler/ }).first().click()
  await page.getByRole('button', { name: 'Piloter dans le jeu' }).click()
  await expect.poll(async () => (await etat(page)).images, { timeout: 60_000 }).toBeGreaterThan(2)
  const moulin = async () => (await etat(page)).vie.find((v) => v.genre === 'moulin')!.ailes
  const depart = await moulin()
  await expect.poll(moulin).toBeGreaterThan(depart + 0.1)
  const mare = (await etat(page)).vie.find((v) => v.genre === 'etang')!
  await toucher(page, mare)
  await expect.poll(async () => (await etat(page)).vie.find((v) => v.genre === 'etang' && v.gare === mare.gare)!.reponses).toBe(1)
})
