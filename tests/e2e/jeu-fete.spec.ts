import { expect, test, type Page } from '@playwright/test'

/** La fête de la victoire : le train fait son tour, les voyageurs sautent, et rien n'attend la fin pour continuer. */
interface Etat {
  images: number
  vue: string
  gagnee: boolean
  rames: Array<{ vitesse: number }>
  fete?: { genre: string; temps: number; duree: number; sauts: number[]; visage: { x: number; y: number }; camera: number[] }
}

const toile = (page: Page) => page.getByRole('img', { name: 'La table de rails en trois dimensions' })
const etat = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sonde: () => unknown }).sonde()) as Promise<Etat>
const fete = async (page: Page) => (await etat(page)).fete
const carte = (page: Page) => page.getByRole('dialog', { name: 'Bravo !' })

async function gagner(page: Page) {
  for (const gare of ['ville', 'plage']) {
    await page.getByRole('button', { name: 'Vite' }).click()
    await expect.poll(() => toile(page).evaluate((c, g) => {
      const d = (c as unknown as { devant: () => Record<string, number | null> }).devant()[g]
      return d != null && d > 120 && d < 420
    }, gare), { timeout: 40_000, intervals: [50] }).toBe(true)
    await page.getByRole('button', { name: 'Arrêt' }).click()
    await expect.poll(async () => (await etat(page)).rames[0]!.vitesse, { timeout: 30_000 }).toBe(0)
  }
  await expect(carte(page)).toBeVisible()
}

async function ouvrirLeNiveau1(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
}

test('la fête : le train roule, on voit son visage et ceux qui sautent, la carte ne cache rien ; on peut rejouer au milieu', async ({ page }) => {
  test.setTimeout(150_000)
  await ouvrirLeNiveau1(page)
  await gagner(page)
  // Les étoiles sont déjà gardées, la fête à peine commencée.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-jeu-v1') ?? '{}').depart)).toBeGreaterThan(0)
  await expect.poll(async () => (await fete(page))?.genre).toBe('boucle')
  await expect.poll(async () => Math.max(...(await fete(page))!.sauts), { intervals: [50] }).toBeGreaterThan(0.5)
  // La table et la carte se partagent l'écran, à toutes les tailles.
  const taille = page.viewportSize()!
  for (const [largeur, hauteur] of [[390, 844], [320, 568], [740, 360], [820, 1180]] as const) {
    await page.setViewportSize({ width: largeur, height: hauteur })
    const [table, bravo] = [(await toile(page).boundingBox())!, (await page.locator('.jeu-bravo').boundingBox())!]
    expect(table.y + table.height <= bravo.y + 1 || table.x + table.width <= bravo.x + 1, `${largeur} × ${hauteur} : la carte couvre la table`).toBe(true)
    expect(table.width * table.height, `${largeur} × ${hauteur}`).toBeGreaterThan(largeur * hauteur * 0.28)
  }
  await page.setViewportSize(taille)
  // Tout au long du tour, le visage reste dans l'image.
  const { camera } = (await fete(page))!
  await expect.poll(async () => {
    const c = (await fete(page))!.camera
    return Math.hypot(c[0]! - camera[0]!, c[2]! - camera[2]!)
  }).toBeGreaterThan(5)
  const { visage } = (await fete(page))!
  const cadre = (await toile(page).boundingBox())!
  expect(visage.x).toBeGreaterThan(0)
  expect(visage.x).toBeLessThan(cadre.width)
  expect(visage.y).toBeGreaterThan(0)
  expect(visage.y).toBeLessThan(cadre.height)
  // Rejouer pendant la fête : une partie neuve, vue d'en haut, sans fête.
  await carte(page).getByRole('button', { name: 'Rejouer' }).click()
  await expect(carte(page)).toBeHidden()
  await expect(page.getByTestId('livres')).toHaveText('0/2')
  await expect.poll(async () => { const { vue, gagnee, fete } = await etat(page); return { vue, gagnee, fete } }).toEqual({ vue: 'table', gagnee: false, fete: undefined })
})

test('avec « moins d’animations », la fête est une image : ni tour, ni saut, ni confettis', async ({ page }) => {
  test.setTimeout(150_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await ouvrirLeNiveau1(page)
  await gagner(page)
  await expect.poll(async () => (await fete(page))?.genre).toBe('sobre')
  await expect(page.locator('.jeu-confettis')).toBeHidden()
  // La table prend sa nouvelle taille, puis plus rien ne bouge.
  const debut = (await etat(page)).images
  await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(debut + 4)
  const avant = await toile(page).screenshot()
  const images = (await etat(page)).images
  await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(images + 6)
  expect((await toile(page).screenshot()).equals(avant)).toBe(true)
  // Ils sont là, posés sur le quai.
  expect((await fete(page))!.sauts).toEqual([0, 0])
})

test('« Le train tressaute » arrêté dans « Au calme » : la fête ne remue pas, et l’enfant qui insiste sur « Arrêt » ne passe pas la carte', async ({ page }) => {
  test.setTimeout(150_000)
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ secousses: false })))
  await ouvrirLeNiveau1(page)
  // Tout écran ouvert ensuite se croit ouvert dans une minute : sa garde dure tout le test.
  await page.evaluate(() => {
    const vraie = performance.now.bind(performance)
    performance.now = () => vraie() + 60_000
  })
  await gagner(page)
  await expect.poll(async () => (await fete(page))?.genre).toBe('sobre')
  await expect(page.locator('.jeu-confettis')).toHaveCount(0)
  const suite = carte(page).getByRole('button', { name: 'Niveau suivant' })
  await suite.evaluate((b) => {
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }))
    b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
  })
  await expect(carte(page)).toBeVisible()
  // Au clavier, elle répond tout de suite.
  await expect(suite).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: '2. Trois gares' })).toBeVisible()
})
