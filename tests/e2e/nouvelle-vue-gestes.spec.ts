import { expect, test, type Page } from '@playwright/test'
import type { SondeRelief } from '../../src/babylon/relief'

// La 3D est calculée sans carte graphique dans le navigateur de test : ces parcours sont lents.
test.describe.configure({ timeout: 120_000 })

const OVALE = '/#circuit=LGGGGLGGGG&nom=Essai'
/** Les boutons posés sur l'image ne comptent pas dans ses couleurs. */
const SANS_BOUTONS = '.scene > :not(.toile) { visibility: hidden !important }'
const toile = (page: Page) => page.locator('.scene canvas')
const sonde = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sonde: () => SondeRelief }).sonde())

async function ouvrir(page: Page, adresse = OVALE) {
  await page.addInitScript(() => {
    localStorage.setItem('tchoutchou-nouvelle-vue', 'oui')
    // Le téléphone imité n'annonce qu'un point de contact, et Babylon ignore alors le deuxième doigt : un vrai en annonce cinq.
    Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 })
  })
  await page.goto(adresse)
  await page.getByRole('button', { name: 'En relief' }).click()
  await page.getByRole('group', { name: 'Comparer les deux vues en relief' }).getByRole('button', { name: 'Nouvelle vue' }).click()
  await peinte(page)
}
/** Peinte pour de bon : tout est prêt, et quelques images sont passées depuis. */
async function peinte(page: Page) {
  await expect.poll(async () => (await sonde(page))?.prete ?? false, { timeout: 60_000 }).toBe(true)
  const { images } = await sonde(page)
  await expect.poll(async () => (await sonde(page)).images, { timeout: 60_000 }).toBeGreaterThan(images + 2)
}
/** Attend que tant d'images de plus aient été peintes. */
async function imagesPeintes(page: Page, n: number) {
  const { images } = await sonde(page)
  await expect.poll(async () => (await sonde(page)).images, { timeout: 60_000 }).toBeGreaterThanOrEqual(images + n)
}
/** De vrais doigts : chaque point est un doigt posé sur la page. */
async function doigtsDe(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  return (type: 'touchStart' | 'touchMove' | 'touchEnd', points: [number, number][]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) })
}
/** Deux doigts s'écartent, puis glissent cinq fois du même côté : le circuit sort de l'image. */
async function perdre(page: Page) {
  const { x, y } = await milieu(page)
  const toucher = await doigtsDe(page)
  const geste = async (de: (d: number) => [number, number][]) => {
    await toucher('touchStart', de(0))
    for (let d = 1; d <= 6; d++) await toucher('touchMove', de(d))
    await toucher('touchEnd', [])
    await imagesPeintes(page, 2)
  }
  await geste((d) => [[x - 30 - d * 12, y], [x + 30 + d * 12, y]])
  for (let i = 0; i < 5; i++) await geste((d) => [[x - 40 + d * 15, y + d * 8], [x + 40 + d * 15, y + d * 8]])
  expect(await railsVus(page), 'le circuit est sorti de l’image').toBeLessThan(0.5)
}
/** La part des rails qui sont dans l'image. */
async function railsVus(page: Page) {
  const [s, cadre] = [await sonde(page), (await toile(page).boundingBox())!]
  return s.reperes.filter(([, x, y]) => x > 0 && y > 0 && x < cadre.width && y < cadre.height).length / s.reperes.length
}
/** Le milieu de l'image, dans la page, une fois l'image au milieu de l'écran. */
async function milieu(page: Page) {
  await toile(page).evaluate((c) => c.scrollIntoView({ block: 'center' }))
  const b = (await toile(page).boundingBox())!
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
const ecart = ({ cible }: SondeRelief) => Math.max(Math.abs(cible.x), Math.abs(cible.y))

/** La clarté du pré, au bord gauche de l'image, sur une vraie capture : de 0 à 255. */
async function clarteDuPre(page: Page) {
  const png = (await toile(page).screenshot({ scale: 'css', style: SANS_BOUTONS })).toString('base64')
  return page.evaluate(async (png) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const feuille = document.createElement('canvas')
    feuille.width = image.width
    feuille.height = image.height
    const trait = feuille.getContext('2d')!
    trait.drawImage(image, 0, 0)
    const d = trait.getImageData(4, image.height * 0.6, 24, image.height * 0.15).data
    let somme = 0
    for (let i = 0; i < d.length; i += 4) somme += d[i + 1]!
    return somme / (d.length / 4)
  }, png)
}

test('un doigt tourne sans déplacer ; deux doigts qui glissent emmènent le circuit, qui les suit', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone')
  await ouvrir(page)
  const { x, y } = await milieu(page)
  const toucher = await doigtsDe(page)
  const depart = await sonde(page)
  await toucher('touchStart', [[x, y]])
  for (let d = 10; d <= 60; d += 10) await toucher('touchMove', [[x + d, y]])
  await toucher('touchEnd', [])
  const place = (s: SondeRelief) => s.reperes[0]!
  await expect.poll(async () => Math.hypot(place(await sonde(page))[1] - place(depart)[1], place(await sonde(page))[2] - place(depart)[2])).toBeGreaterThan(10)
  expect((await sonde(page)).cible).toEqual(depart.cible)
  // L'élan de la rotation s'éteint avant qu'on mesure la suite.
  // Entre deux lectures, des images ont été peintes : sur une machine lente, 500 ms peuvent passer sans une seule.
  await expect.poll(async () => {
    const a = await sonde(page)
    await imagesPeintes(page, 3)
    return place(await sonde(page)).join() === place(a).join()
  }, { timeout: 30_000 }).toBe(true)

  const avant = await sonde(page)
  const doigts = (d: number): [number, number][] => [[x - 40 + d, y - d], [x + 40 + d, y - d]]
  await toucher('touchStart', doigts(0))
  for (let d = 5; d <= 50; d += 5) await toucher('touchMove', doigts(d))
  await toucher('touchEnd', [])
  await expect.poll(async () => ecart(await sonde(page))).toBeGreaterThan(ecart(avant) + 20)
  await page.waitForTimeout(500)
  const apres = await sonde(page)
  // Le milieu des rails a suivi les doigts : 50 pixels à droite, 50 vers le haut.
  const bouge = (i: 1 | 2) => apres.reperes.reduce((s, r, k) => s + r[i] - avant.reperes[k]![i], 0) / apres.reperes.length
  expect(bouge(1), 'vers la droite').toBeGreaterThan(25)
  expect(bouge(1)).toBeLessThan(90)
  expect(-bouge(2), 'vers le haut').toBeGreaterThan(25)
  expect(-bouge(2)).toBeLessThan(90)
  // Les doigts ne se sont pas écartés : la vue ne s'est pas approchée.
  // Le téléphone imité bouge un doigt après l'autre, d'où quelques centièmes d'écart.
  expect(Math.abs(apres.recul / avant.recul - 1)).toBeLessThan(0.15)
})

test('à la souris, le bouton droit déplace la vue, et on ne perd jamais le circuit', async ({ page }) => {
  await ouvrir(page)
  const { x, y } = await milieu(page)
  const { recul } = await sonde(page)
  for (let i = 0; i < 8; i++) {
    await page.mouse.move(x - 120, y)
    await page.mouse.down({ button: 'right' })
    await page.mouse.move(x + 120, y, { steps: 6 })
    await page.mouse.up({ button: 'right' })
  }
  await expect.poll(async () => ecart(await sonde(page))).toBeGreaterThan(100)
  const s = await sonde(page)
  expect(ecart(s)).toBeLessThanOrEqual(s.cible.portee + 1)
  expect(s.recul).toBeCloseTo(recul, 0)
  const cadre = (await toile(page).boundingBox())!
  const vus = s.reperes.filter(([, x, y]) => x > 0 && y > 0 && x < cadre.width && y < cadre.height)
  expect(vus.length, 'des rails encore dans l’image').toBeGreaterThan(0)
})

test('le bouton « Nuit » fait tomber la nuit et revenir le jour, sans que le train perde sa place', async ({ page }) => {
  await ouvrir(page)
  const bouton = page.getByRole('button', { name: 'Nuit', exact: true })
  await expect(bouton).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(async () => (await sonde(page)).train!.distance, { timeout: 60_000 }).toBeGreaterThan(100)
  const jour = await clarteDuPre(page)
  const { train, dessin } = await sonde(page)
  // Un petit doigt tape deux fois : la nuit tombe, elle ne repart pas.
  await bouton.dblclick()
  await expect(bouton).toHaveAttribute('aria-pressed', 'true')
  await peinte(page)
  expect((await sonde(page)).nuit).toBe(true)
  expect(await clarteDuPre(page), 'le pré la nuit').toBeLessThan(jour * 0.65)
  expect((await sonde(page)).train!.distance).toBeGreaterThanOrEqual(train!.distance)
  expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('tchoutchou-train-v1')!) as { nuit: boolean }).nuit)).toBe(true)

  await page.waitForTimeout(500)
  await bouton.click()
  await peinte(page)
  const revenu = await clarteDuPre(page)
  expect(revenu / jour, 'le jour est revenu tel quel').toBeGreaterThan(0.9)
  expect(revenu / jour).toBeLessThan(1.1)
  // Rien ne s'accumule d'une nuit à l'autre.
  expect((await sonde(page)).dessin.maillages).toBe(dessin.maillages)
})

test('« Gare » envoie le train au quai : il s’y arrête, les voyageurs montent et se comptent', async ({ page }) => {
  await ouvrir(page)
  await expect(page.locator('.voyage')).toContainText('0 voyageur')
  const gare = page.getByRole('button', { name: 'Aller à la gare' })
  const annonce = page.locator('.scene .cache[role="status"]')
  await gare.click()
  await expect(gare).toHaveAttribute('data-en-route', 'true')
  await expect(annonce).toHaveText('Le train va à la gare.')
  await expect(page.locator('.voyage')).toContainText('+2 montent', { timeout: 90_000 })
  await expect(page.getByRole('button', { name: 'Arrêter le train' })).toHaveAttribute('aria-pressed', 'true')
  await expect(gare).not.toHaveAttribute('data-en-route', 'true')
  await expect(annonce).toContainText('2 voyageurs montent')
  await expect.poll(async () => (await sonde(page)).paysage, { timeout: 30_000 }).toMatchObject({ surLeQuai: 0, enMontee: 0, signal: false })
  await page.getByRole('button', { name: 'Rouler vite' }).click()
  await expect.poll(async () => (await sonde(page)).paysage.surLeQuai, { timeout: 60_000 }).toBeGreaterThan(0)
  await expect(page.locator('.voyage')).toContainText('2 voyageurs')
  await expect(page.locator('.voyage')).toContainText('1 tour', { timeout: 60_000 })
})

test('toucher la gare dans l’image y envoie le train, et le levier le reprend', async ({ page }) => {
  // Le train attend : rien ne bouge sous le doigt.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await ouvrir(page)
  await milieu(page)
  const [, x, y] = (await sonde(page)).paysage.reperes.find((r) => r[0] === 'quai')!
  await toile(page).click({ position: { x, y } })
  const gare = page.getByRole('button', { name: 'Aller à la gare' })
  await expect(gare).toHaveAttribute('data-en-route', 'true')
  await expect(page.getByRole('button', { name: 'Rouler doucement' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Rouler vite' }).click()
  await expect(gare).not.toHaveAttribute('data-en-route', 'true')
})

const toutVoir = (page: Page) => page.getByRole('button', { name: 'Tout voir' })

test('perdu à deux doigts, « Tout voir » ramène tout le circuit, puis s’en va', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone')
  await ouvrir(page)
  await expect(toutVoir(page)).toHaveCount(0)
  const { recul } = await sonde(page)
  await perdre(page)
  const { width, height } = (await toutVoir(page).boundingBox())!
  expect(Math.min(width, height)).toBeGreaterThanOrEqual(48)
  // Un petit doigt tape deux fois.
  await toutVoir(page).dblclick()
  await expect(toutVoir(page)).toHaveCount(0)
  await imagesPeintes(page, 2)
  expect(await railsVus(page)).toBe(1)
  expect((await sonde(page)).recul).toBeCloseTo(recul, 0)
  // Le bouton est parti sans emporter le focus.
  await expect(toile(page)).toBeFocused()
  // Tourner suffit à le faire revenir.
  const { x, y } = await milieu(page)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 60, y, { steps: 5 })
  await page.mouse.up()
  await expect(toutVoir(page)).toBeVisible()
})

test('perdu à deux doigts, « Gare » ramène la vue sur la gare et le train ; déjà dans l’image, elle ne bouge pas', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone')
  await ouvrir(page)
  await perdre(page)
  const gare = page.getByRole('button', { name: 'Aller à la gare' })
  await gare.click()
  await expect(toutVoir(page)).toHaveCount(0)
  await imagesPeintes(page, 2)
  const [s, cadre] = [await sonde(page), (await toile(page).boundingBox())!]
  for (const [nom, x, y] of [s.paysage.reperes.find((r) => r[0] === 'quai')!, ['locomotive', s.train!.vehicules[0]!.x, s.train!.vehicules[0]!.y] as const]) {
    expect(x > 0 && x < cadre.width && y > 0 && y < cadre.height, `${nom} dans l’image : ${x}, ${y}`).toBe(true)
  }
  // Un peu tournée, tout y est encore : « Gare » la laisse comme l'enfant l'a mise.
  const { x, y } = await milieu(page)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 30, y, { steps: 3 })
  await page.mouse.up()
  await expect(toutVoir(page)).toBeVisible()
  await gare.click()
  await page.waitForTimeout(1500)
  await imagesPeintes(page, 2)
  await expect(toutVoir(page)).toBeVisible()
})

test('mouvements réduits : « Tout voir » recadre d’un coup', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await ouvrir(page)
  const { recul } = await sonde(page)
  await perdre(page)
  const juste = await toutVoir(page).evaluate((b) => {
    ;(b as HTMLButtonElement).click()
    return (document.querySelector('.scene canvas') as unknown as { sonde: () => SondeRelief }).sonde().recul
  })
  expect(juste).toBeCloseTo(recul, 3)
  await expect(toutVoir(page)).toHaveCount(0)
})

for (const { nom, taille, texte } of [
  { nom: '320 × 568', taille: { width: 320, height: 568 }, texte: 100 },
  { nom: '740 × 360, couché', taille: { width: 740, height: 360 }, texte: 100 },
  { nom: '390 × 844, texte à 200 %', taille: { width: 390, height: 844 }, texte: 200 },
]) {
  test(`${nom} : les commandes tiennent dans l’image, sans se couvrir`, async ({ page }, info) => {
    test.skip(info.project.name !== 'telephone')
    await page.setViewportSize(taille)
    await page.addInitScript((t) => document.addEventListener('DOMContentLoaded', () => document.head.insertAdjacentHTML('beforeend', `<style>html { font-size: ${t}% !important }</style>`)), texte)
    await ouvrir(page)
    await expect(page.locator('.voyage')).toBeVisible()
    // La vue tournée : « Tout voir » est là aussi, sans que le levier ait bougé.
    const { x, y } = await milieu(page)
    const levier = await page.locator('.levier').boundingBox()
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 60, y, { steps: 5 })
    await page.mouse.up()
    await expect(toutVoir(page)).toBeVisible()
    expect(await page.locator('.levier').boundingBox()).toEqual(levier)
    const [cadre, ...boites] = await page.locator('.scene, .scene .en-chantier, .scene .rond, .scene .voyage, .scene .va-gare, .scene .mini-carte, .scene .levier, .scene .vers-pupitre, .scene .avertisseur, .scene .tout-voir').evaluateAll((l) => l.map((e) => ({ nom: e.getAttribute('class')!, ...(e.getBoundingClientRect().toJSON() as DOMRect) })))
    expect(boites).toHaveLength(12)
    const bouton = boites.find((b) => b.nom === 'tout-voir')!
    expect(Math.min(bouton.width, bouton.height)).toBeGreaterThanOrEqual(48)
    expect(await page.locator('.tout-voir').evaluate((e) => e.scrollWidth - e.clientWidth), 'le mot tient dans le rond').toBeLessThanOrEqual(0)
    for (const a of boites) {
      expect(a.left, a.nom).toBeGreaterThanOrEqual(cadre!.left - 1)
      expect(a.right, a.nom).toBeLessThanOrEqual(cadre!.right + 1)
      expect(a.bottom, a.nom).toBeLessThanOrEqual(cadre!.bottom + 1)
      for (const b of boites) if (a !== b) expect(a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1, `${a.nom} couvre ${b.nom}`).toBe(false)
    }
  })
}
