import { expect, test, type Page } from '@playwright/test'

/** La fête de la victoire : le train fait son tour, les voyageurs sautent, et rien n'attend la fin pour continuer. */
interface Etat {
  images: number
  vue: string
  gagnee: boolean
  rames: Array<{ vitesse: number }>
  fete?: { genre: string; temps: number; duree: number; sauts: number[]; visage: { x: number; y: number }; panneaux: number; camera: number[] }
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
  // Le panneau de la gare ne passe pas devant ceux qu'on fête.
  expect((await fete(page))!.panneaux).toBe(0)
  // Les confettis tombent le temps de la fête, puis plus rien : le dernier a fini sa chute avant elle.
  const { duree } = (await fete(page))!
  const fins = await page.locator('.jeu-confettis i').evaluateAll((es) => es.map((e) => Number(e.getAnimations()[0]!.effect!.getComputedTiming().endTime) / 1000))
  expect(fins).toHaveLength(24)
  expect(Math.max(...fins)).toBeLessThanOrEqual(duree + 0.01)
  expect(Math.min(...fins)).toBeGreaterThan(duree - 2.7)
  // Les étoiles gagnées se voient sur la carte crème : 3 pour 1 au moins.
  const contraste = await page.locator('.jeu-bravo > .jeu-etoiles').evaluate((e) => {
    const clarte = (c: string) => {
      const [r, v, b] = c.match(/[\d.]+/g)!.slice(0, 3).map((n) => (Number(n) / 255 <= 0.03928 ? Number(n) / 255 / 12.92 : ((Number(n) / 255 + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r! + 0.7152 * v! + 0.0722 * b!
    }
    return (clarte(getComputedStyle(e.parentElement!).backgroundColor) + 0.05) / (clarte(getComputedStyle(e).color) + 0.05)
  })
  expect(contraste).toBeGreaterThanOrEqual(3)
  // La table et la carte se partagent l'écran, à toutes les tailles.
  const taille = page.viewportSize()!
  for (const [largeur, hauteur] of [[390, 844], [320, 568], [740, 360], [820, 1180]] as const) {
    await page.setViewportSize({ width: largeur, height: hauteur })
    const [table, bravo] = [(await toile(page).boundingBox())!, (await page.locator('.jeu-bravo').boundingBox())!]
    expect(table.y + table.height <= bravo.y + 1 || table.x + table.width <= bravo.x + 1, `${largeur} × ${hauteur} : la carte couvre la table`).toBe(true)
    expect(table.width * table.height, `${largeur} × ${hauteur}`).toBeGreaterThan(largeur * hauteur * 0.28)
    // Téléphone couché : la carte n'est pas plus large que la fête.
    if (hauteur === 360) expect(table.width, 'la fête, téléphone couché').toBeGreaterThan(bravo.width)
    if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/fete-${largeur}x${hauteur}.png` })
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
