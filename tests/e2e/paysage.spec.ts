import { expect, test, type Page } from '@playwright/test'

// Le train doit faire un tour ou deux : sur une machine qui peint quatre images par seconde, il avance au ralenti.
test.describe.configure({ timeout: 120_000 })

type Coin = 'betes' | 'moulin' | 'etang'
interface Sonde {
  paysage: { betes: number; sautPx: number; ailes: number; canards: number }
  reperes: [string, number, number][]
}
const sonde = (page: Page) => page.locator('canvas').evaluate((c) => (c as unknown as { sonde: () => Sonde }).sonde())
const bruits = (page: Page) => page.locator('canvas').evaluate((c) => (c as unknown as { sondeSon: () => { paysages: number } | null }).sondeSon()?.paysages ?? 0)

const dernierCri = (page: Page) => page.locator('canvas').evaluate((c) => (c as unknown as { sondeSon: () => { cri: string } | null }).sondeSon()?.cri)

/** Commence à relever, image après image, le plus grand mouvement : lu de loin en loin, un saut d'un quart de seconde s'échappe. */
const relever = (page: Page) =>
  page.locator('canvas').evaluate((c) => {
    const toile = c as unknown as { sonde: () => Sonde }
    const plus = { betes: 0, sautPx: 0, ailes: 0, canards: 0 }
    ;(window as unknown as { plus: Sonde['paysage'] }).plus = plus
    const suivre = () => {
      const m = toile.sonde().paysage
      for (const k of ['betes', 'sautPx', 'ailes', 'canards'] as const) plus[k] = Math.max(plus[k], m[k])
      requestAnimationFrame(suivre)
    }
    suivre()
  })
const releve = (page: Page) => page.evaluate(() => (window as unknown as { plus: Sonde['paysage'] }).plus)

async function enRelief(page: Page) {
  await page.goto('/#circuit=LGGGGLGGGG&nom=Essai')
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('canvas')).toBeVisible()
  // Plein écran : tout le paysage a la place de se montrer.
  await page.getByRole('button', { name: 'Plein écran' }).click()
  // On recule jusqu'à voir la ferme, l'étang et le moulin : au départ, l'image cadre le circuit.
  const b = (await page.locator('canvas').boundingBox())!
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await expect
    .poll(async () => {
      const vus = (await sonde(page)).reperes.filter((r) => ['betes', 'moulin', 'etang'].includes(r[0]))
      const tous = vus.every(([, x, y]) => x > 20 && x < b.width - 20 && y > 150 && y < b.height - 170)
      if (!tous) await page.mouse.wheel(0, 240)
      return tous
    }, { timeout: 20_000, intervals: [150] })
    .toBe(true)
  // La vue finit de glisser avant qu'on vise.
  let avant = (await sonde(page)).reperes
  await expect
    .poll(async () => {
      await page.waitForTimeout(150)
      const suite = (await sonde(page)).reperes
      const ecart = Math.max(...suite.map((r, i) => (r[0] === 'moulin' || r[0] === 'betes' ? Math.hypot(r[1] - avant[i]![1], r[2] - avant[i]![2]) : 0)))
      avant = suite
      return ecart
    }, { timeout: 20_000 })
    .toBeLessThan(1.5)
}

/** Le point de la page où se voit ce coin du paysage, dégagé des boutons. */
async function ou(page: Page, coin: Coin) {
  const p = (await sonde(page)).reperes.find((r) => r[0] === coin)!
  const b = (await page.locator('canvas').boundingBox())!
  const point = { x: b.x + p[1], y: b.y + p[2] }
  const dessus = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, point)
  expect(dessus, `${coin} en (${Math.round(point.x)}, ${Math.round(point.y)}) doit être à l'écran, sans bouton dessus`).toBe('CANVAS')
  return point
}

for (const { coin, quoi, lire, repos, touche, cri } of [
  { coin: 'betes', quoi: 'les bêtes sautent et la vache meugle', lire: (m: Sonde['paysage']) => m.betes, repos: 0, touche: 18, cri: 'meuh' },
  { coin: 'moulin', quoi: 'les ailes du moulin s’emballent', lire: (m: Sonde['paysage']) => m.ailes, repos: 0.9, touche: 3, cri: 'souffle' },
  { coin: 'etang', quoi: 'les canards filent et cancanent', lire: (m: Sonde['paysage']) => m.canards, repos: 0.25, touche: 1.2, cri: 'coin-coin' },
] as const) {
  test(`toucher le paysage : ${quoi}, puis tout se calme`, async ({ page }) => {
    await enRelief(page)
    await expect.poll(async () => lire((await sonde(page)).paysage)).toBeCloseTo(repos, 2)
    const avant = await bruits(page)
    const p = await ou(page, coin)
    await relever(page)
    await page.mouse.click(p.x, p.y)
    // Au-dessus du petit bond d'invitation (14 mm), que les bêtes font sans qu'on les touche.
    await expect.poll(async () => lire(await releve(page))).toBeGreaterThan(touche)
    expect(await bruits(page)).toBe(avant + 1)
    expect(await dernierCri(page)).toBe(cri)
    // Rien d'autre n'a répondu, et surtout pas la gare.
    await expect(page.locator('.va-gare')).not.toHaveAttribute('data-en-route', 'true')
    await expect.poll(async () => lire((await sonde(page)).paysage), { timeout: 45_000 }).toBeCloseTo(repos, 2)
  })
}

test('toucher l’herbe ne fait rien', async ({ page }) => {
  await enRelief(page)
  const avant = await bruits(page)
  const b = (await page.locator('canvas').boundingBox())!
  // Un point de l'image loin de tout ce qui répond, trouvé d'après ce qui est à l'écran.
  const vivants = (await sonde(page)).reperes.filter((r) => ['betes', 'moulin', 'etang', 'quai'].includes(r[0]))
  const loin = (x: number, y: number) => Math.min(...vivants.map((r) => Math.hypot(r[1] - x, r[2] - y)))
  let libre = { x: 0, y: 0 }
  let mieux = 0
  for (let x = 30; x < b.width - 30; x += 20) for (let y = 160; y < b.height - 180; y += 20) if (loin(x, y) > mieux) [mieux, libre] = [loin(x, y), { x: b.x + x, y: b.y + y }]
  expect(mieux).toBeGreaterThan(80)
  await page.mouse.click(libre.x, libre.y)
  await page.waitForTimeout(300)
  expect(await bruits(page)).toBe(avant)
  const { betes, ailes, canards } = (await sonde(page)).paysage
  expect(ailes).toBeCloseTo(0.9, 2)
  expect(canards).toBeCloseTo(0.25, 2)
  expect(betes).toBeLessThanOrEqual(14)
})

test('sans qu’on les touche, les bêtes font un petit bond : elles invitent, sans bruit', async ({ page }) => {
  await enRelief(page)
  const avant = await bruits(page)
  await relever(page)
  await expect.poll(async () => (await releve(page)).betes, { timeout: 60_000 }).toBeGreaterThan(5)
  expect(await bruits(page)).toBe(avant)
})

// Le petit rond n'a pas la place de tout montrer sur un téléphone : l'étang y passe sous le compteur.
for (const [nom, trace, attendus] of [['ovale', 'LGGGGLGGGG', 3], ['rond', 'GGGGGGGG', 2], ['huit à pont', 'MLNDDCDDCDDCCCLGGCGGCGG', 3]] as const) {
  test(`${nom}, à l’ouverture : au moins ${attendus} des trois coins qui répondent sont dans l’image, sans bouton dessus`, async ({ page }) => {
    await page.goto(`/#circuit=${trace}&nom=Essai`)
    await page.getByRole('button', { name: 'En relief' }).click()
    await expect.poll(async () => (await sonde(page)).reperes.length).toBeGreaterThan(0)
    // Une toile plus haute que la fenêtre se montre par le bas ou par le haut : seule l'image compte ici.
    const vus: string[] = []
    for (const coin of ['betes', 'moulin', 'etang'] as const) {
      const [, x, y] = (await sonde(page)).reperes.find((r) => r[0] === coin)!
      const vu = await page.locator('canvas').evaluate((c, { x, y }) => {
        c.scrollIntoView({ block: 'center' })
        const b = c.getBoundingClientRect()
        const dessus = document.elementFromPoint(b.x + x, b.y + y)
        return x > 0 && y > 0 && x < b.width && y < b.height && (dessus === c || dessus === null)
      }, { x, y })
      if (vu) vus.push(coin)
    }
    expect(vus.length, `vus : ${vus.join(', ')}`).toBeGreaterThanOrEqual(attendus)
  })
}

test('un doigt qui tremble touche quand même : 12 px de glissé ne perdent pas l’appui', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'le doigt : sur téléphone seulement')
  await enRelief(page)
  const avant = await bruits(page)
  const p = await ou(page, 'moulin')
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x + 12, y: p.y }] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect.poll(() => bruits(page)).toBe(avant + 1)
})

test('sur un grand circuit vu de loin, le saut des bêtes se voit encore', async ({ page }) => {
  await page.goto('/#circuit=LLLLGGGGLLLLGGGG&nom=Grand')
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect.poll(async () => (await sonde(page)).reperes.length).toBeGreaterThan(0)
  await page.locator('canvas').scrollIntoViewIfNeeded()
  await relever(page)
  const p = await ou(page, 'betes')
  await page.mouse.click(p.x, p.y)
  await expect.poll(async () => (await releve(page)).sautPx).toBeGreaterThan(9)
})

test('mouvements réduits : le bruit répond, et la sonde ne raconte pas un mouvement qui n’existe pas', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#circuit=LGGGGLGGGG&nom=Essai')
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect.poll(async () => (await sonde(page)).reperes.length).toBeGreaterThan(0)
  await page.locator('canvas').scrollIntoViewIfNeeded()
  const avant = await bruits(page)
  const p = await ou(page, 'moulin')
  await page.mouse.click(p.x, p.y)
  await expect.poll(() => bruits(page)).toBe(avant + 1)
  expect((await sonde(page)).paysage).toMatchObject({ betes: 0, ailes: 0, canards: 0 })
})
