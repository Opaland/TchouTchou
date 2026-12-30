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
  await expect(suivi(page)).toHaveText('Canapé choisi. Touche l’endroit où il va.')
  expect(await ou(canape)).toEqual({ x: 0, y: 0 })
  // Touché de nouveau, il ne bouge pas, et on dit pourquoi.
  await toucher(page, 1300, 600)
  await expect(suivi(page)).toHaveText('Canapé est déjà choisi. Touche le sol, là où il va.')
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

const defaire = (page: Page) => page.getByRole('button', { name: 'Défaire le déplacement' })
const remettre = (page: Page) => page.getByRole('button', { name: 'Remettre le meuble' })
const gardes = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.piece.meubles)

test('un double appui sur « Défaire le déplacement » ne tourne ni ne retire le meuble monté sous le doigt', async ({ page }, info) => {
  await maPiece(page)
  await toucher(page, 800, 400)
  await toucher(page, 1500, 2000)
  await defaire(page).scrollIntoViewIfNeeded()
  await calmer(page)
  const b = (await defaire(page).boundingBox())!
  // Un peu à gauche du milieu : c'est là que « Tourner » remontait.
  const [x, y] = [b.x + b.width * 0.35, b.y + b.height / 2]
  const appuyer = () => (info.project.name === 'telephone' ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
  await appuyer()
  await expect(defaire(page)).toHaveCount(0)
  await appuyer()
  await expect(suivi(page)).toHaveText('Canapé est revenu à sa place d’avant.')
  expect(await gardes(page)).toEqual(SALON.meubles)
})

test('« Défaire » reste après une flèche et un glisser, et rend la place d’avant le toucher', async ({ page }) => {
  await maPiece(page)
  await toucher(page, 800, 400)
  await toucher(page, 1500, 2000)
  await page.keyboard.press('ArrowRight')
  await expect(suivi(page)).toContainText('Déplacé : Canapé, à ')
  await expect(defaire(page)).toBeVisible()
  // Un glisser à la souris, sur les deux écrans.
  const m = await ou(meuble(page, 'a'))
  const [p, q] = [await point(page, m.x + 800, m.y + 400), await point(page, m.x + 800, m.y - 200)]
  await page.mouse.move(p.x, p.y)
  await page.mouse.down()
  await page.mouse.move(q.x, q.y, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await ou(meuble(page, 'a'))).y).toBeLessThan(m.y - 300)
  await defaire(page).click()
  await expect.poll(() => gardes(page)).toEqual(SALON.meubles)
})

test('défaire dans une pièce rétrécie : agrandie de nouveau, le meuble retrouve sa vraie place', async ({ page }) => {
  await maPiece(page)
  await toucher(page, 2650, 250)
  await toucher(page, 1000, 2000)
  const largeur = page.getByLabel('Largeur', { exact: true })
  await largeur.fill('200')
  await defaire(page).click()
  await expect.poll(async () => (await ou(meuble(page, 'b'))).x).toBe(1500)
  await largeur.fill('300')
  await expect.poll(() => gardes(page)).toEqual(SALON.meubles)
})

test('un retrait puis un déplacement se rattrapent l’un après l’autre', async ({ page }) => {
  await maPiece(page)
  await toucher(page, 2650, 250)
  await page.getByRole('button', { name: 'Retirer ce meuble' }).click()
  await expect(remettre(page)).toBeFocused()
  await page.locator('.plan-piece.editable').scrollIntoViewIfNeeded()
  await toucher(page, 800, 400)
  await toucher(page, 1500, 2000)
  await defaire(page).click()
  await expect.poll(() => ou(meuble(page, 'a'))).toEqual({ x: 0, y: 0 })
  await expect(remettre(page)).toBeVisible()
  await calmer(page)
  // Le même bouton a changé de nom : un appui posé, passé le délai d'un double appui.
  await expect(async () => {
    await remettre(page).click({ timeout: 1000 })
    await expect(remettre(page)).toHaveCount(0, { timeout: 200 })
  }).toPass()
  expect(await gardes(page)).toEqual(SALON.meubles)
})

for (const [largeur, hauteur, gros] of [[390, 844, false], [320, 640, false], [390, 844, true], [320, 640, true]] as const)
  test(`${largeur} × ${hauteur}${gros ? ', texte à 200 %' : ''} : dès qu’on voit le plan, on voit le message et « Défaire », et rien ne bouge`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await maPiece(page)
    if (gros) await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    // Défilé juste assez : le bas du plan affleure la barre du bas, ou le menu.
    const affleurer = () =>
      page.evaluate(() => {
        const barre = document.querySelector('.barre-bas')!
        const bas = (getComputedStyle(barre).position === 'sticky' ? barre : document.querySelector('nav.train')!).getBoundingClientRect().top
        const ecart = document.querySelector('.cadre-piece')!.getBoundingClientRect().bottom - bas
        scrollBy(0, ecart)
        return Math.abs(ecart)
      })
    await page.evaluate(() => scrollTo(0, 0))
    await expect.poll(affleurer).toBeLessThan(2)
    await calmer(page)
    const etat = () => page.evaluate(() => [scrollY, ...(({ x, y, width, height }) => [x, y, width, height])(document.querySelector('.plan-piece.editable')!.getBoundingClientRect())].map(Math.round))
    const visible = (l: Locator) =>
      l.evaluate((e) => {
        const r = e.getBoundingClientRect()
        return [r.top + 2, r.bottom - 2].every((y) => y > 0 && e.contains(document.elementFromPoint(r.x + 4 + (e.matches('button') ? r.width / 2 : 0), y)))
      })
    const depart = await etat()
    for (const [x, y, dit] of [[2700, 2700, 'Touche d’abord'], [800, 400, 'Canapé choisi.'], [1500, 2000, 'Déplacé : Canapé']] as const) {
      await toucher(page, x, y)
      await expect(suivi(page)).toContainText(dit)
      expect(await visible(suivi(page)), dit).toBe(true)
      expect(await etat(), dit).toEqual(depart)
    }
    expect(await visible(defaire(page))).toBe(true)
    // Rien de ce qu'on vient de déplacer n'est sous le message.
    expect((await page.locator('.mot').boundingBox())!.y + (await page.locator('.mot').boundingBox())!.height).toBeLessThanOrEqual((await page.locator('.cadre-piece').boundingBox())!.y)
  })
