import { expect, test, type Page } from '@playwright/test'
import { semerAuPremierChargement } from './memoire'

// Lot « cent tickets », groupe paysage : ce qui est peint en relief, jugé sur de vraies captures ; et « Décorer » au clavier.
// La 3D est calculée sans carte graphique dans le navigateur de test : ces parcours sont lents.
test.describe.configure({ timeout: 120_000 })

const OVALE = '/#circuit=LGGGGLGGGG&nom=Ovale'
const toile = (page: Page) => page.locator('.scene canvas')
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
interface Sonde { images: number; prete: boolean; recul: number; dessin: { appels: number; triangles: number } }
const sonde = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sonde: () => Sonde }).sonde())

/** Une bande de l'image telle qu'elle est peinte, sans les boutons : [haut, bas] en parts de sa hauteur. */
async function bande(page: Page, haut: number, bas: number) {
  const image = await toile(page).screenshot({ style: '.scene > :not(.toile) { visibility: hidden !important }' })
  return page.evaluate(async ([src, haut, bas]) => {
    const im = new Image()
    im.src = src
    await im.decode()
    const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height })
    const g = c.getContext('2d')!
    g.drawImage(im, 0, 0)
    const [l, y, h] = [im.width, Math.round(im.height * haut), Math.round(im.height * (bas - haut))]
    const d = g.getImageData(0, y, l, h).data
    const lum = (x: number, y: number) => 0.3 * d[4 * (y * l + x)]! + 0.59 * d[4 * (y * l + x) + 1]! + 0.11 * d[4 * (y * l + x) + 2]!
    let [bleus, n, court, long] = [0, 0, 0, 0]
    // Les coins de l'image sont arrondis : on reste en dedans.
    for (let j = 0; j < h - 4; j++) for (let i = Math.round(l * 0.05); i < l * 0.95 - 80; i++) {
      n++
      if (d[4 * (j * l + i) + 2]! > d[4 * (j * l + i) + 1]!) bleus++
      court += Math.abs(lum(i, j) - lum(i, j + 4))
      long += Math.abs(lum(i, j) - lum(i + 80, j))
    }
    return { ciel: bleus / n, finesse: court / long }
  }, [`data:image/png;base64,${image.toString('base64')}`, haut, bas] as const)
}
async function nouvelleVue(page: Page) {
  await page.setViewportSize({ width: 1000, height: 900 })
  await page.addInitScript(() => localStorage.setItem('tchoutchou-nouvelle-vue', 'oui'))
  await page.goto(OVALE)
  await bouton(page, 'En relief').click()
  await page.getByRole('group', { name: /Comparer/ }).getByRole('button', { name: 'Nouvelle vue' }).click()
  await expect.poll(async () => (await sonde(page))?.prete ?? false, { timeout: 60_000 }).toBe(true)
  await bouton(page, 'Arrêter le train').click()
}
const passer = async (page: Page, n: number) => {
  const { images } = await sonde(page)
  await expect.poll(async () => (await sonde(page)).images, { timeout: 60_000 }).toBeGreaterThanOrEqual(images + n)
}

/** La molette a de l'élan : la caméra recule encore quelques images après elle. On juge la vue posée, pas en route. */
const poseeAuLoin = async (page: Page) => {
  let avant = -1
  await expect.poll(async () => {
    await passer(page, 4)
    const { recul } = await sonde(page)
    const fixe = Math.abs(recul - avant) < 0.5
    avant = recul
    return fixe
  }, { timeout: 90_000 }).toBe(true)
}

test('nouvelle vue, tout au loin : le pré continue jusqu’en haut de l’image', async ({ page }, info) => {
  test.skip(info.project.name !== 'ordinateur')
  await nouvelleVue(page)
  for (let i = 0; i < 25; i++) {
    await toile(page).dispatchEvent('wheel', { deltaY: 200, bubbles: true, cancelable: true })
    await page.waitForTimeout(60)
  }
  await poseeAuLoin(page)
  expect((await bande(page, 0.02, 0.09)).ciel).toBeLessThan(0.2)
})

test('nouvelle vue, au ras du sol : l’herbe du premier plan est faite de brins, pas de longues traînées', async ({ page }, info) => {
  test.skip(info.project.name !== 'ordinateur')
  await nouvelleVue(page)
  const b = (await toile(page).boundingBox())!
  await page.mouse.move(b.x + 500, b.y + 200)
  await page.mouse.down()
  await page.mouse.move(b.x + 500, b.y - 200, { steps: 10 })
  await page.mouse.up()
  await passer(page, 8)
  expect((await bande(page, 0.8, 0.95)).finesse).toBeGreaterThan(0.42)
})

test('mode casque : les ombres se calculent une fois pour les deux yeux', async ({ page }, info) => {
  test.skip(info.project.name !== 'ordinateur')
  await page.goto(OVALE)
  await bouton(page, 'Dans la locomotive').click()
  await bouton(page, 'Arrêter le train').click()
  await expect.poll(async () => (await sonde(page))?.dessin.appels ?? 0).toBeGreaterThan(0)
  await page.waitForTimeout(1500)
  const seul = (await sonde(page)).dessin
  await bouton(page, 'Mode casque').click()
  await page.waitForTimeout(1500)
  const deux = (await sonde(page)).dessin
  expect(deux.appels).toBeGreaterThan(seul.appels)
  expect(deux.triangles).toBeLessThan(seul.triangles * 1.9)
})

test('l’image en relief revient après que l’appareil a repris sa carte graphique', async ({ page }, info) => {
  test.skip(info.project.name !== 'ordinateur')
  await page.goto(OVALE)
  await bouton(page, 'En relief').click()
  await expect.poll(async () => (await sonde(page))?.dessin.appels ?? 0).toBeGreaterThan(0)
  await toile(page).evaluate(async (c) => {
    const ext = ((c as HTMLCanvasElement).getContext('webgl2'))!.getExtension('WEBGL_lose_context')!
    const attendre = (nom: string) => new Promise((r) => c.addEventListener(nom, r, { once: true }))
    const perdu = attendre('webglcontextlost')
    ext.loseContext()
    await perdu
    await new Promise((r) => setTimeout(r, 300))
    const rendu = attendre('webglcontextrestored')
    ext.restoreContext()
    await rendu
  })
  await page.waitForTimeout(1000)
  const { ciel, finesse } = await bande(page, 0.3, 0.9)
  expect(ciel).toBeLessThan(0.5)
  expect(finesse).toBeGreaterThan(0.05)
})

const outil = (page: Page, nom: string) => page.getByRole('group', { name: 'Décors à poser' }).getByRole('button', { name: nom, exact: true })
/** Vaches et arbres tous au même coin, comme après de nouvelles mesures : les derniers n'ont plus de place. */
const tas = (genre: string, n: number) => Array.from({ length: n }, (_, variante) => ({ genre, x: 3000, y: -3000, variante }))
/** Les dessins, avec leur place et leur sens. */
const dessins = (page: Page, genre: string) => page.locator(`.decorer .plan [data-decor="${genre}"]`).evaluateAll((l) => l.map((e) => e.outerHTML))

test('« Déplacer » et « Tourner » au clavier, avec des décors gardés sans place : c’est un décor qu’on voit qui bouge', async ({ page }) => {
  await semerAuPremierChargement(page, { decors: { GGGGLLGGGGLL: [...tas('arbre', 20), ...tas('animal', 12)] } })
  await page.goto('/#circuit=GGGGLLGGGGLL&nom=Ovale')
  await bouton(page, 'Décorer').click()
  await expect(outil(page, 'Déplacer')).toBeVisible()
  const [arbres, vaches] = [await dessins(page, 'arbre'), await dessins(page, 'animal')]
  expect(arbres.length + vaches.length).toBeLessThan(32)
  await outil(page, 'Tourner').press('Enter')
  await expect.poll(async () => (await dessins(page, 'animal')).filter((d) => !vaches.includes(d)).length).toBe(1)
  await expect(page.locator('.decorer .consigne')).toHaveText('La vache a tourné !')
  await outil(page, 'Déplacer').press('Enter')
  const avant = [...(await dessins(page, 'arbre')), ...(await dessins(page, 'animal'))]
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft')
  await expect.poll(async () => [...(await dessins(page, 'arbre')), ...(await dessins(page, 'animal'))].filter((d) => !avant.includes(d)).length).toBeGreaterThan(0)
})

test('sans caisse remplie, la fiche ne dit pas qu’il manque des tunnels ; avec une caisse, elle le dit', async ({ page }) => {
  const decors = { GGGGLLGGGGLL: [4, 5].map((rang) => ({ genre: 'tunnel', x: 0, y: 0, rang, variante: 0 })) }
  const note = page.locator('.fiche .trop-de-tunnels')
  await semerAuPremierChargement(page, { decors })
  await page.goto('/#circuit=GGGGLLGGGGLL&nom=Ovale')
  await expect(page.locator('.fiche .tapis [data-habit="tunnel"]')).toHaveCount(2)
  await expect(note).toHaveCount(0)
  await page.evaluate((decors) => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { decors, inventaire: { 'courbe-grande': 8, 'droite-longue': 4, tunnel: 1 } }, version: 0 })), decors)
  await page.reload()
  await expect(page.locator('.fiche .tapis [data-habit="tunnel"]')).toHaveCount(2)
  await expect(note).toBeVisible()
})
