import { expect, test, type Page } from '@playwright/test'

// Le train doit faire un tour ou deux : sur une machine qui peint quatre images par seconde, il avance au ralenti.
test.describe.configure({ timeout: 120_000 })

const OVALE = '/#circuit=LGGGGLGGGG&nom=Ovale'
const point = async (page: Page) => {
  await expect(page.locator('.mini-carte .train')).toHaveAttribute('transform', /translate/)
  const t = await page.locator('.mini-carte .train').getAttribute('transform')
  const [, x, y] = /translate\((-?[\d.]+) (-?[\d.]+)\)/.exec(t ?? '')!
  return { x: Number(x), y: Number(y) }
}
/** Distance, en millimètres, entre le rond du train et le tracé dessiné. */
const horsVoie = (page: Page) =>
  page.locator('.mini-carte').evaluate((svg) => {
    const voie = svg.querySelector<SVGPathElement>('.voie')!
    const m = svg.querySelector<SVGGElement>('.train')!.transform.baseVal.getItem(0).matrix
    let mieux = Infinity
    const n = voie.getTotalLength()
    for (let l = 0; l < n; l += 4) {
      const p = voie.getPointAtLength(l)
      mieux = Math.min(mieux, Math.hypot(p.x - m.e, p.y - m.f))
    }
    return mieux
  })

test('depuis la locomotive, la petite carte montre le train qui avance sur la voie', async ({ page }) => {
  await page.goto(OVALE)
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await expect(page.getByRole('img', { name: /Petite carte/ })).toBeVisible()
  const a = await point(page)
  await expect.poll(async () => { const b = await point(page); return Math.hypot(b.x - a.x, b.y - a.y) }, { timeout: 30_000 }).toBeGreaterThan(150)
  expect(await horsVoie(page)).toBeLessThan(6)
})

test('le train arrêté en gare est sur le carré de la gare', async ({ page }) => {
  await page.goto(OVALE)
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await page.locator('.va-gare').click()
  await expect(page.locator('.voyage')).toContainText('montent', { timeout: 60_000 })
  const [train, quai] = await Promise.all([page.locator('.mini-carte .train').boundingBox(), page.locator('.mini-carte .quai').boundingBox()])
  const milieu = (b: { x: number; y: number; width: number; height: number }) => [b.x + b.width / 2, b.y + b.height / 2] as const
  const [tx, ty] = milieu(train!)
  const [qx, qy] = milieu(quai!)
  expect(Math.hypot(tx - qx, ty - qy)).toBeLessThan(8)
})

test('en relief, on voit déjà tout le circuit : pas de petite carte', async ({ page }) => {
  await page.goto(OVALE)
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('.voyage')).toBeVisible()
  await expect(page.locator('.mini-carte')).toHaveCount(0)
})

for (const largeur of [320, 360, 390, 412]) {
  test(`à ${largeur} px, compteur, « Gare » et petite carte tiennent sur la ligne, entiers`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 780 })
    await page.goto(OVALE)
    await page.getByRole('button', { name: 'Dans la locomotive' }).click()
    await expect(page.locator('.mini-carte')).toBeVisible()
    const scene = (await page.locator('.scene').boundingBox())!
    const tenir = async () => {
    let droite = scene.x
    for (const quoi of ['.voyage', '.va-gare', '.mini-carte']) {
      const b = (await page.locator(quoi).boundingBox())!
      expect(b.x, quoi).toBeGreaterThanOrEqual(droite)
      droite = b.x + b.width
    }
    expect(droite).toBeLessThanOrEqual(scene.x + scene.width)
    }
    const places = () => Promise.all(['.va-gare', '.mini-carte'].map(async (q) => { const b = (await page.locator(q).boundingBox())!; return [b.x, b.width].map(Math.round) }))
    await tenir()
    const avant = await places()
    // Pendant « 2 voyageurs montent ! », la carte garde sa taille et le bouton ne bouge pas sous le doigt.
    await page.locator('.va-gare').click()
    await expect(page.locator('.voyage')).toContainText('mont', { timeout: 60_000 })
    await tenir()
    expect(await places()).toEqual(avant)
  })
}

test('le nez du rond montre où va le train, et le pont se dessine par-dessus la voie', async ({ page }) => {
  await page.goto('/#circuit=MLNDDCDDCDDCCCLGGCGGCGG&nom=Pont')
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await expect(page.locator('.mini-carte .pont')).toHaveCount(1)
  // Quarante déplacements de 2 cm, virages compris, relevés dans la page, image par image : entre deux lectures faites du dehors, une machine
  // lente laissait le train tourner trop loin pour comparer.
  const ecarts = await page.locator('.mini-carte .train').evaluate(
    (g) =>
      new Promise<number[]>((fini) => {
        const lire = () => {
          const t = (g as SVGGElement).transform.baseVal
          return { x: t.getItem(0).matrix.e, y: t.getItem(0).matrix.f, cap: t.numberOfItems > 1 ? t.getItem(1).angle : NaN }
        }
        let avant = lire()
        const vus: number[] = []
        const suivre = () => {
          const la = lire()
          const [dx, dy] = [la.x - avant.x, la.y - avant.y]
          if (Math.hypot(dx, dy) > 20) {
            vus.push(Math.abs(((((Math.atan2(dy, dx) * 180) / Math.PI - avant.cap + 540) % 360) + 360) % 360 - 180))
            avant = la
          }
          if (vus.length < 40) requestAnimationFrame(suivre)
          else fini(vus)
        }
        suivre()
      }),
  )
  expect(Math.max(...ecarts)).toBeLessThan(30)
})

test('sans pont, rien ne passe par-dessus la voie', async ({ page }) => {
  await page.goto(OVALE)
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await expect(page.locator('.mini-carte .voie')).toHaveCount(1)
  await expect(page.locator('.mini-carte .pont')).toHaveCount(0)
})
