import { expect, test, type Page } from '@playwright/test'
import type { SondeRelief } from '../../src/babylon/relief'

// La 3D est calculée sans carte graphique dans le navigateur de test : ces parcours sont lents.
test.describe.configure({ timeout: 150_000 })

/** Un ovale avec sa gare. */
const OVALE = '/#circuit=LGGGGLGGGG&nom=Essai'
const SANS_BOUTONS = '.scene > :not(.toile) { visibility: hidden !important }'
const toile = (page: Page) => page.locator('.scene canvas')
const sonde = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sonde: () => SondeRelief | undefined }).sonde()!)
const comparer = (page: Page) => page.getByRole('group', { name: 'Comparer les deux vues en relief' })
const dansLaLoco = async (page: Page) => {
  await page.addInitScript(() => localStorage.setItem('tchoutchou-nouvelle-vue', 'oui'))
  await page.goto(OVALE)
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await comparer(page).getByRole('button', { name: 'Nouvelle vue' }).click()
  await expect.poll(async () => (await sonde(page))?.prete ?? false, { timeout: 60_000 }).toBe(true)
  const { images } = await sonde(page)
  await expect.poll(async () => (await sonde(page)).images, { timeout: 60_000 }).toBeGreaterThan(images + 2)
}
const arreter = async (page: Page) => {
  await page.getByRole('button', { name: 'Arrêter le train' }).click()
  await expect.poll(async () => (await sonde(page)).train!.vitesse, { timeout: 60_000 }).toBe(0)
}

/** La part des points d'une couleur dans la bande de l'image comprise entre ces deux hauteurs (de 0, en haut, à 1). */
async function part(page: Page, couleur: 'bois' | 'capot', haut: number, bas: number, gauche = 0, droite = 1) {
  const png = (await toile(page).screenshot({ scale: 'css', style: SANS_BOUTONS })).toString('base64')
  return page.evaluate(async ([png, couleur, haut, bas, gauche, droite]) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const feuille = document.createElement('canvas')
    feuille.width = image.width
    feuille.height = image.height
    const trait = feuille.getContext('2d')!
    trait.drawImage(image, 0, 0)
    const d = trait.getImageData(image.width * gauche, image.height * haut, image.width * (droite - gauche), image.height * (bas - haut)).data
    let n = 0
    for (let i = 0; i < d.length; i += 4) {
      const [r, v, b] = [d[i]!, d[i + 1]!, d[i + 2]!]
      // Le bois du cadre : un brun chaud. Le capot de la locomotive à piles : un bleu-vert franc et un dôme jaune, dont
      // la part de chacun dépend de la courbe où le train s’arrête.
      const capot = (v > 100 && v > r * 1.8 && b > r * 1.8) || (r > 170 && v > 170 && b < 90)
      if (couleur === 'bois' ? r > 90 && r > v * 1.2 && v > b * 1.2 : capot) n++
    }
    return n / (d.length / 4)
  }, [png, couleur, haut, bas, gauche, droite] as const)
}

test('dans la locomotive, la nouvelle vue montre la cabine de bois, le capot au-dessus des commandes, et le levier arrête le train', async ({ page }, info) => {
  await dansLaLoco(page)
  await expect(toile(page)).toHaveAttribute('data-vue', 'locomotive')
  await expect(toile(page)).toHaveAttribute('aria-label', 'Le circuit vu depuis la locomotive, dans la nouvelle vue')
  const s = await sonde(page)
  expect(s.cabine).toMatchObject({ douce: false, champ: 68 })
  expect(s.cabine!.horizon).toBeGreaterThan(0.2)
  expect(s.cabine!.horizon).toBeLessThan(0.36)
  await expect(page.getByRole('button', { name: 'Tout voir' })).toHaveCount(0)
  await expect(page.getByText('Un doigt : tourner')).toHaveCount(0)
  await arreter(page)
  await info.attach('cabine', { body: await page.locator('.scene').screenshot({ scale: 'css' }), contentType: 'image/png' })
  // Le montant de bois à gauche, tout le long de l'image ; le capot au milieu, au-dessus de la rangée du levier.
  expect(await part(page, 'bois', 0.3, 0.6, 0, 0.03)).toBeGreaterThan(0.6)
  const levier = (await page.getByRole('group', { name: 'Vitesse du train' }).boundingBox())!
  const image = (await toile(page).boundingBox())!
  const bord = (levier.y - image.y) / image.height
  // Sur un écran large, les commandes sont dans le coin : le capot se voit jusqu'au rebord.
  const bas = image.width > image.height ? 0.95 : bord
  expect(await part(page, 'capot', bas - 0.12, bas, 0.3, 0.7), 'le capot visible').toBeGreaterThan(0.1)
  // La ligne de vue ne se commande pas au doigt : glisser ne tourne rien.
  const avant = await sonde(page)
  await page.mouse.move(image.x + image.width / 2, image.y + image.height * 0.45)
  await page.mouse.down()
  await page.mouse.move(image.x + image.width / 2 + 120, image.y + image.height * 0.45, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await sonde(page)).images).toBeGreaterThan(avant.images + 1)
  expect((await sonde(page)).cabine!.horizon).toBeCloseTo(avant.cabine!.horizon, 5)
  expect((await sonde(page)).dessin.triangles, 'à l’arrêt').toBeLessThan(34_000)
})

test('« Vue douce » élargit l’image, et revenir au relief garde le train à sa place', async ({ page }) => {
  await dansLaLoco(page)
  const douce = page.getByRole('button', { name: 'Vue douce' })
  await expect(douce).toHaveAttribute('aria-pressed', 'false')
  await douce.click()
  await expect(douce).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => (await sonde(page)).cabine).toMatchObject({ douce: true, champ: 80 })
  await arreter(page)
  const { train } = await sonde(page)
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(toile(page)).toHaveAttribute('data-vue', 'ensemble')
  await expect.poll(async () => (await sonde(page)).cabine).toBeNull()
  expect((await sonde(page)).train!.distance).toBeCloseTo(train!.distance, 5)
  await expect(douce).toHaveCount(0)
})

test('envoyé à la gare, le conducteur tourne la tête vers le quai quand les voyageurs montent', async ({ page }) => {
  await dansLaLoco(page)
  await page.getByRole('button', { name: 'Aller à la gare' }).click()
  await expect.poll(async () => (await sonde(page)).cabine!.coupOeil, { timeout: 120_000 }).toBeGreaterThan(0.9)
  await expect.poll(async () => (await sonde(page)).gare!.voyageurs, { timeout: 60_000 }).toBeGreaterThan(0)
  // Puis il regarde de nouveau la voie.
  await expect.poll(async () => (await sonde(page)).cabine!.coupOeil, { timeout: 60_000 }).toBe(0)
})

for (const [nom, width, height] of [['petit téléphone', 320, 568], ['téléphone couché', 640, 360]] as const) {
  test(`${nom} : dans la locomotive, les commandes font 60 px et ne se couvrent pas`, async ({ page }, info) => {
    test.skip(info.project.name !== 'telephone')
    await page.setViewportSize({ width, height })
    await dansLaLoco(page)
    await page.locator('.scene').scrollIntoViewIfNeeded()
    const noms = [/^Arrêter le train$/, /^Rouler vite$/, /^Vue douce$/, /^Pupitre/, /avertisseur|du train$/]
    const boites: { x: number; y: number; width: number; height: number }[] = []
    for (const n of noms) {
      const b = (await page.getByRole('button', { name: n }).first().boundingBox())!
      expect(Math.min(b.width, b.height), String(n)).toBeGreaterThanOrEqual(59.5)
      boites.push(b)
    }
    boites.forEach((a, i) => boites.slice(i + 1).forEach((b) => {
      expect(a.x + a.width <= b.x + 0.5 || b.x + b.width <= a.x + 0.5 || a.y + a.height <= b.y + 0.5 || b.y + b.height <= a.y + 0.5).toBe(true)
    }))
    await info.attach(nom, { body: await page.screenshot({ scale: 'css' }), contentType: 'image/png' })
  })
}

test('un doigt posé dans la locomotive ne fige pas la vue d’en haut : au retour, le circuit se recadre', async ({ page }) => {
  await dansLaLoco(page)
  const cadre = (await toile(page).boundingBox())!
  await page.mouse.click(cadre.x + cadre.width / 2, cadre.y + cadre.height * 0.45)
  // L'écran change de forme pendant qu'on est dans la cabine.
  const { width, height } = page.viewportSize()!
  await page.setViewportSize({ width: Math.round(width * 1.3), height })
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect.poll(async () => (await sonde(page)).vue).toBe('ensemble')
  const { images } = await sonde(page)
  await expect.poll(async () => (await sonde(page)).images).toBeGreaterThan(images + 2)
  await expect(page.getByRole('button', { name: 'Tout voir' })).toHaveCount(0)
})
