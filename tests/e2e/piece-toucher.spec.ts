import { expect, test, type Locator, type Page } from '@playwright/test'
import { arriver } from './entree'
import { ecrireMemoire } from './memoire'

/** Lot 263 : Basile et Michel déplacent un meuble sans jamais glisser. */
const SALON = {
  largeur: 3000,
  profondeur: 3000,
  meubles: [
    { id: 'a', genre: 'canape', x: 0, y: 0, largeur: 1600, profondeur: 800 },
    { id: 'b', genre: 'autre', x: 2400, y: 0, largeur: 500, profondeur: 500 },
  ],
}

async function maPiece(page: Page, piece: object = SALON) {
  await arriver(page)
  await ecrireMemoire(page, { inventaire: { 'courbe-grande': 16 }, graine: 1, piece })
  await page.reload()
  await page.getByRole('button', { name: 'Modifier ma pièce' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ma pièce' })).toBeVisible()
  await page.locator('.plan-piece.editable').scrollIntoViewIfNeeded()
}
const meuble = (page: Page, id: string) => page.locator(`.plan-piece.editable [data-meuble="${id}"]`)
const suivi = (page: Page) => page.locator('.suivi [role=status]')
const ou = async (m: Locator) => ({ x: Number(await m.getAttribute('data-x')), y: Number(await m.getAttribute('data-y')) })

/** Le point du plan, en millimètres, tel qu'il est à l'écran à cet instant. */
async function point(page: Page, x: number, y: number) {
  const s = (await page.locator('.plan-piece.editable [data-sol]').boundingBox())!
  return { x: s.x + (x / 3000) * s.width, y: s.y + (y / 3000) * s.height }
}
/** La page ne défile plus depuis un moment : un appui n'est pas celui d'un doigt qui l'arrête. */
const calmer = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((fini) => {
        let depuis = performance.now()
        let y = scrollY
        const voir = () => {
          if (scrollY !== y) [y, depuis] = [scrollY, performance.now()]
          if (performance.now() - depuis > 200) fini()
          else requestAnimationFrame(voir)
        }
        voir()
      }),
  )
async function toucher(page: Page, x: number, y: number) {
  await calmer(page)
  const p = await point(page, x, y)
  if (test.info().project.name === 'telephone') await page.touchscreen.tap(p.x, p.y)
  else await page.mouse.click(p.x, p.y)
}

test('au toucher seul : le meuble choisi va là où l’on touche, contre le mur s’il le faut, et cela se défait', async ({ page }) => {
  await maPiece(page)
  await expect(page.getByText('touche-le, puis touche l’endroit où il va')).toBeVisible()
  const canape = meuble(page, 'a')
  // Rien de choisi : rien ne bouge, et on dit par où commencer.
  await toucher(page, 1500, 2000)
  await expect(suivi(page)).toHaveText('Touche d’abord le meuble à déplacer.')
  expect(await ou(canape)).toEqual({ x: 0, y: 0 })

  await toucher(page, 800, 400)
  await expect(canape).toHaveAttribute('aria-pressed', 'true')
  expect(await ou(canape)).toEqual({ x: 0, y: 0 })
  const cadre = await page.locator('.plan-piece.editable').boundingBox()
  await toucher(page, 1500, 2000)
  await expect(suivi(page)).toContainText('Déplacé : Canapé, à ')
  const pose = await ou(canape)
  expect(Math.abs(pose.x - 700)).toBeLessThanOrEqual(15)
  expect(Math.abs(pose.y - 1600)).toBeLessThanOrEqual(15)
  // Le plan ne change pas de taille sous le doigt.
  expect((await page.locator('.plan-piece.editable').boundingBox())!.width).toBe(cadre!.width)
  // Dans le coin : contre les deux murs, sans sortir.
  await toucher(page, 2950, 2950)
  await expect.poll(() => ou(canape)).toEqual({ x: 1400, y: 2200 })
  // Les flèches finissent de le placer : le clavier est resté dessus.
  await expect(canape).toBeFocused()

  const defaire = page.getByRole('button', { name: 'Défaire le déplacement' })
  expect((await defaire.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  await defaire.click()
  await expect.poll(() => ou(canape)).toEqual(pose)
  await expect(suivi(page)).toHaveText('Canapé est revenu à sa place d’avant.')
  await page.waitForTimeout(500)
  await defaire.click()
  await expect.poll(() => ou(canape)).toEqual({ x: 0, y: 0 })
  await expect(defaire).toHaveCount(0)
  await expect(canape).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => ou(canape)).toEqual({ x: 50, y: 0 })
  // Choisi autrement, dans la liste : l'autre meuble y va de même, et la pièce s'en souvient.
  await page.getByRole('list', { name: 'Meubles posés' }).getByRole('button', { name: /^Autre/ }).click()
  await page.locator('.plan-piece.editable').scrollIntoViewIfNeeded()
  await toucher(page, 1500, 2500)
  await expect.poll(async () => Math.abs((await ou(meuble(page, 'b'))).y - 2250)).toBeLessThanOrEqual(15)
  const b = await ou(meuble(page, 'b'))
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.piece.meubles[1])).toMatchObject(b)
})

test('poser le meuble sur un autre le dit', async ({ page }) => {
  await maPiece(page, { ...SALON, meubles: [SALON.meubles[1], { id: 'c', genre: 'lit', x: 0, y: 1600, largeur: 1400, profondeur: 1400 }] })
  await toucher(page, 2650, 250)
  await toucher(page, 1650, 2300)
  await expect(suivi(page)).not.toContainText('recouvre')
  await toucher(page, 700, 2300)
  await expect(meuble(page, 'c')).toHaveAttribute('aria-pressed', 'true')
  await toucher(page, 1450, 1400)
  await expect(suivi(page)).toContainText('Déplacé : Lit, à ')
  await expect(suivi(page)).toContainText('Il recouvre un autre meuble')
})

test('au doigt : faire défiler la page sur le plan ne déplace rien, un appui long ou tremblé déplace', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone', 'Geste tactile : écran de téléphone seulement.')
  await maPiece(page)
  const canape = meuble(page, 'a')
  await toucher(page, 800, 400)
  await expect(canape).toHaveAttribute('aria-pressed', 'true')
  const client = await page.context().newCDPSession(page)
  const doigt = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: { x: number; y: number }) => client.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] })
  const avant = await page.evaluate(() => scrollY)
  const p = await point(page, 1500, 2600)
  await doigt('touchStart', p)
  for (const pas of [10, 30, 60, 100, 140]) await doigt('touchMove', { x: p.x, y: p.y - pas })
  await doigt('touchEnd')
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(avant + 40)
  expect(await ou(canape)).toEqual({ x: 0, y: 0 })
  await expect(page.getByRole('button', { name: 'Défaire le déplacement' })).toHaveCount(0)

  // Le doigt qui arrête la page encore lancée ne vise rien.
  await calmer(page)
  const arret = await point(page, 1500, 2000)
  await page.evaluate(({ x, y }) => {
    const sol = document.elementFromPoint(x, y)!
    window.dispatchEvent(new Event('scroll'))
    for (const type of ['pointerdown', 'pointerup']) sol.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 9, pointerType: 'touch', button: 0, clientX: x, clientY: y }))
  }, arret)
  expect(await ou(canape)).toEqual({ x: 0, y: 0 })

  // Basile reste appuyé, et son doigt tremble : c'est un appui.
  await calmer(page)
  const q = await point(page, 1500, 2000)
  await doigt('touchStart', q)
  await doigt('touchMove', { x: q.x + 5, y: q.y + 4 })
  await page.waitForTimeout(900)
  await doigt('touchMove', { x: q.x + 2, y: q.y - 3 })
  await doigt('touchEnd')
  await expect.poll(async () => (await ou(canape)).y).toBeGreaterThan(1400)
  // Sur le meuble aussi, un doigt qui tremble ne le pousse pas.
  const la = await ou(canape)
  const r = await point(page, la.x + 800, la.y + 400)
  await doigt('touchStart', r)
  await doigt('touchMove', { x: r.x + 6, y: r.y + 5 })
  await doigt('touchEnd')
  expect(await ou(canape)).toEqual(la)
})

test('avec « Appuis lents », le second appui à 600 ms, un peu à côté, ne redéplace pas le meuble', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('tchoutchou-appuis-lents-v1', 'oui'))
  // Un petit meuble : à 34 px de son milieu, le doigt est déjà retombé sur le sol.
  await maPiece(page, { ...SALON, meubles: [{ ...SALON.meubles[1], largeur: 200, profondeur: 200 }] })
  const petit = meuble(page, 'b')
  await toucher(page, 2500, 100)
  await expect(petit).toHaveAttribute('aria-pressed', 'true')
  await toucher(page, 1500, 1500)
  await expect.poll(async () => (await ou(petit)).y).toBeGreaterThan(1000)
  const pose = await ou(petit)
  // Hors du meuble, mais à moins de 40 px du premier appui.
  const px = (await page.locator('.plan-piece.editable [data-sol]').boundingBox())!.width / 3000
  await page.evaluate(async ({ x, y }) => {
    await new Promise((r) => setTimeout(r, 300))
    const sol = document.elementFromPoint(x, y)!
    if (sol.closest('.meuble')) throw new Error('Le second appui est retombé sur le meuble : il ne prouverait rien.')
    for (const type of ['pointerdown', 'pointerup']) sol.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 9, pointerType: 'touch', button: 0, clientX: x, clientY: y }))
  }, await point(page, 1500 + 34 / px, 1500))
  expect(await ou(petit)).toEqual(pose)
})
