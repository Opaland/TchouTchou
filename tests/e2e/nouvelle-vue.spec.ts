import { expect, test, type Page } from '@playwright/test'
import type { SondeRelief } from '../../src/babylon/relief'
import { CAISSE_500 } from '../unit/caisses'
import { arriver } from './entree'
import { ouvrirReglages } from './porte'

// La 3D est calculée sans carte graphique dans le navigateur de test : ces parcours sont lents.
test.describe.configure({ timeout: 120_000 })

/** « Le huit » : des rails au sol, deux rampes, le pont, un pilier et un tunnel dessous. */
const HUIT = '/#circuit=MLNDDCDDCDDCCCLGGCGGCGG&nom=Le%20huit'
const toile = (page: Page) => page.locator('.scene canvas')
const sonde = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sonde: () => SondeRelief | undefined }).sonde()!)
const comparer = (page: Page) => page.getByRole('group', { name: 'Comparer les deux vues en relief' })
const demander = (page: Page) => page.addInitScript(() => localStorage.setItem('tchoutchou-nouvelle-vue', 'oui'))
const enRelief = (page: Page) => page.getByRole('button', { name: 'En relief' }).click()
const ouvrirNouvelle = async (page: Page) => {
  await enRelief(page)
  await comparer(page).getByRole('button', { name: 'Nouvelle vue' }).click()
}
/** Peinte pour de bon : les premières images peuvent manquer du pré ou de la voie, tant que leurs matières se préparent. */
const dessinee = async (page: Page) => {
  await expect.poll(async () => (await sonde(page))?.prete ?? false, { timeout: 60_000 }).toBe(true)
  const { images } = await sonde(page)
  await expect.poll(async () => (await sonde(page)).images, { timeout: 60_000 }).toBeGreaterThan(images + 2)
}

/** La couleur peinte à chaque repère, et celle du pré au bord gauche, lues sur une vraie capture : [nom, rouge, vert, bleu]. */
async function peint(page: Page): Promise<[string, number, number, number][]> {
  const reperes = [...(await sonde(page)).reperes, ['pré', 8, Math.round((await toile(page).boundingBox())!.height * 0.75)] as [string, number, number]]
  const png = (await toile(page).screenshot({ scale: 'css' })).toString('base64')
  return page.evaluate(async ([png, reperes]) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const feuille = document.createElement('canvas')
    feuille.width = image.width
    feuille.height = image.height
    const trait = feuille.getContext('2d')!
    trait.drawImage(image, 0, 0)
    return reperes.map(([nom, x, y]) => [nom, ...trait.getImageData(x, y, 1, 1).data.slice(0, 3)] as [string, number, number, number])
  }, [png, reperes] as const)
}

/** Le vert contre le bleu, au milieu de l'image, sur une vraie capture : le pré est vert, le ciel et la brume bleus. */
async function verdeur(page: Page) {
  const png = (await toile(page).screenshot({ scale: 'css' })).toString('base64')
  return page.evaluate(async (png) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const feuille = document.createElement('canvas')
    feuille.width = image.width
    feuille.height = image.height
    const trait = feuille.getContext('2d')!
    trait.drawImage(image, 0, 0)
    const d = trait.getImageData(0, image.height * 0.4, image.width, image.height * 0.2).data
    let [v, b] = [0, 0]
    for (let i = 0; i < d.length; i += 4) {
      v += d[i + 1]!
      b += d[i + 2]!
    }
    return v / b
  }, png)
}

test('sans rien demander, « En relief » reste la vue de toujours, et le nouveau moteur n’est pas chargé', async ({ page }) => {
  const recus: string[] = []
  page.on('request', (r) => recus.push(r.url()))
  await page.goto(HUIT)
  await enRelief(page)
  await expect(toile(page)).toHaveAttribute('data-vitesse', /\d+/, { timeout: 60_000 })
  await expect(comparer(page)).toHaveCount(0)
  expect(recus.filter((u) => /VueChantier|voie-/.test(u))).toEqual([])
})

test('un parent coche la case dans Réglages : deux boutons comparent les deux vues, et la case se décoche', async ({ page }) => {
  const recus: string[] = []
  page.on('request', (r) => recus.push(r.url()))
  await arriver(page)
  await ouvrirReglages(page)
  const case_ = page.getByRole('checkbox', { name: 'Comparer avec la nouvelle vue' })
  await expect(case_).not.toBeChecked()
  await case_.check()
  await page.goto(HUIT)
  await page.reload()
  await expect(page.getByRole('button', { name: 'En relief' })).toBeVisible()
  await expect(comparer(page)).toHaveCount(0)
  await enRelief(page)
  // On arrive toujours sur la vue où le train roule : « Voir le train rouler » mène ici.
  await expect(comparer(page).getByRole('button', { name: 'Vue actuelle' })).toHaveAttribute('aria-pressed', 'true')
  await expect(toile(page)).toHaveAttribute('data-vitesse', /\d+/, { timeout: 60_000 })
  await comparer(page).getByRole('button', { name: 'Nouvelle vue' }).click()
  await dessinee(page)
  await expect(page.getByText('En chantier : la voie seule')).toBeVisible()
  // Le témoin du test d'avant : ce sont bien ces fichiers-là qui portent le nouveau moteur.
  for (const f of [/VueChantier/, /voie-/]) expect(recus.some((u) => f.test(u)), String(f)).toBe(true)

  await comparer(page).getByRole('button', { name: 'Vue actuelle' }).click()
  await expect(toile(page)).toHaveAttribute('data-vitesse', /\d+/, { timeout: 60_000 })
  await expect(page.getByText('En chantier : la voie seule')).toHaveCount(0)
  await comparer(page).getByRole('button', { name: 'Nouvelle vue' }).click()
  await dessinee(page)

  // Dans la locomotive, rien n'a changé : c'est la vue de toujours, sans rien à comparer.
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await expect(toile(page)).toHaveAttribute('data-vue', 'locomotive', { timeout: 60_000 })
  await expect(comparer(page)).toHaveCount(0)

  await arriver(page)
  await ouvrirReglages(page)
  await case_.uncheck()
  expect(await page.evaluate(() => localStorage.getItem('tchoutchou-nouvelle-vue'))).toBeNull()
})

for (const nuit of [false, true]) {
  test(`${nuit ? 'la nuit' : 'le jour'}, la voie, le pont et ses appuis gardent les couleurs de la légende`, async ({ page }) => {
    await page.addInitScript((nuit) => localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ nuit })), nuit)
    await demander(page)
    await page.goto(HUIT)
    await ouvrirNouvelle(page)
    await dessinee(page)
    const points = await peint(page)
    const de = (nom: string) => points.filter((p) => p[0] === nom)
    expect(new Set(points.map((p) => p[0]))).toEqual(new Set(['sol', 'pente', 'haut', 'pilier', 'tunnel', 'pré']))
    // Bois clair : du rouge au vert, l'écart est faible. Rampe orange : il est grand. Un rail peut en cacher un autre : on juge la majorité.
    const majorite = (nom: string, vrai: (r: number, v: number, b: number) => boolean) => de(nom).filter(([, r, v, b]) => vrai(r, v, b)).length / de(nom).length
    expect(majorite('sol', (r, v, b) => r > b * 1.03 && v > r * 0.7), 'bois clair').toBeGreaterThan(0.7)
    expect(majorite('pente', (r, v, b) => r > b * 1.5 && v < r * 0.8), 'orange').toBeGreaterThan(0.7)
    expect(majorite('haut', (r, v, b) => r > v * 2 && r > b * 2), 'rouge').toBe(1)
    expect(majorite('pilier', (r, v, b) => b > r * 1.5 && b > v), 'bleu').toBe(1)
    // Le bois garde le miel de la légende : ni beige verdâtre le jour, ni gris de pierre la nuit.
    const vives = de('sol').map(([, r, v, b]) => (Math.max(r, v, b) - Math.min(r, v, b)) / Math.max(r, v, b)).sort((a, b) => a - b)
    expect(vives[vives.length >> 1]!, 'chaleur du bois').toBeGreaterThan(nuit ? 0.28 : 0.35)
    // Au sens des règles d'accessibilité : comme dans le jeu, la voie se détache du pré, la nuit aussi.
    const clarte = (p: (typeof points)[number]) => {
      const [r, v, b] = p.slice(1).map((c) => (Number(c) / 255 <= 0.04045 ? Number(c) / 255 / 12.92 : ((Number(c) / 255 + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r! + 0.7152 * v! + 0.0722 * b!
    }
    // Et il fait bien nuit, ou bien jour.
    if (nuit) expect(clarte(de('pré')[0]!), 'le pré').toBeLessThan(0.07)
    else expect(clarte(de('pré')[0]!), 'le pré').toBeGreaterThan(0.07)
    const rails = de('sol').map(clarte).sort((a, b) => a - b)
    expect((rails[rails.length >> 1]! + 0.05) / (clarte(de('pré')[0]!) + 0.05), 'contraste').toBeGreaterThan(1.35)
  })
}

test('un géant de 500 pièces garde ses couleurs : la brume ne le délave pas', async ({ page }) => {
  await demander(page)
  await page.addInitScript((e) => localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: e, version: 0 })), { inventaire: CAISSE_500, grand: true })
  await page.goto('/')
  await page.getByRole('button', { name: /^Ouvrir le circuit / }).first().click()
  await ouvrirNouvelle(page)
  await dessinee(page)
  // De si loin, un rail ne fait que quelques pixels : c'est le pré qui se mesure. Sous la brume, il vire au gris bleu.
  expect(await verdeur(page)).toBeGreaterThan(1.35)
  // Tout dézoomé, le ciel ne passe pas devant le circuit.
  const { recul } = await sonde(page)
  await toile(page).hover()
  const hauteur = await page.evaluate(() => scrollY)
  await expect.poll(async () => {
    for (let i = 0; i < 10; i++) await page.mouse.wheel(0, 400)
    return (await sonde(page)).recul
  }, { timeout: 60_000 }).toBeGreaterThan(recul * 2)
  expect(await page.evaluate(() => scrollY), 'la page ne défile pas en même temps').toBe(hauteur)
  await page.waitForTimeout(1500)
  expect(await verdeur(page)).toBeGreaterThan(1.2)
})

test('tout le circuit tient dans l’image, et le doigt fait tourner la vue', async ({ page }) => {
  await demander(page)
  await page.goto(HUIT)
  await ouvrirNouvelle(page)
  await dessinee(page)
  await toile(page).scrollIntoViewIfNeeded()
  const cadre = (await toile(page).boundingBox())!
  const avant = (await sonde(page)).reperes
  for (const [nom, x, y] of avant) {
    expect(x, nom).toBeGreaterThan(0)
    expect(x, nom).toBeLessThan(cadre.width)
    expect(y, nom).toBeGreaterThan(0)
    expect(y, nom).toBeLessThan(cadre.height)
  }
  const [x, y] = [cadre.x + cadre.width / 2, cadre.y + cadre.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 90, y, { steps: 6 })
  await page.mouse.up()
  await expect.poll(async () => Math.hypot((await sonde(page)).reperes[0]![1] - avant[0]![1], (await sonde(page)).reperes[0]![2] - avant[0]![2])).toBeGreaterThan(15)
})

test('sans carte graphique non plus, le pont ne flotte pas : il porte son ombre sur le pré', async ({ page }) => {
  await demander(page)
  await page.goto(HUIT)
  await ouvrirNouvelle(page)
  await dessinee(page)
  const png = (await toile(page).screenshot({ scale: 'css' })).toString('base64')
  // Des points de pré nettement plus sombres que lui, au milieu de l'image, loin du bord assombri.
  const sombres = await page.evaluate(async (png) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const feuille = document.createElement('canvas')
    feuille.width = image.width
    feuille.height = image.height
    const trait = feuille.getContext('2d')!
    trait.drawImage(image, 0, 0)
    const [l, h] = [image.width, image.height]
    const d = trait.getImageData(l * 0.2, h * 0.2, l * 0.6, h * 0.5).data
    const verts: number[] = []
    for (let i = 0; i < d.length; i += 4) if (d[i + 1]! > d[i]! * 1.3 && d[i + 1]! > d[i + 2]! * 1.25) verts.push(d[i + 1]!)
    verts.sort((a, b) => a - b)
    const pre = verts[verts.length >> 1]!
    return verts.filter((v) => v < pre * 0.8).length / verts.length
  }, png)
  // Mesuré : 0,011 à 0,014 avec l'ombre, 0,001 à 0,004 sans.
  expect(sombres).toBeGreaterThan(0.008)
  // Rien ne bouge : l'ombre se calcule une fois, puis on ne dessine plus que la scène.
  await expect.poll(async () => (await sonde(page)).dessin.triangles, { timeout: 15000 }).toBeLessThan(15000)
})

test('deux doigts qui s’écartent approchent la vue, même doucement', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone')
  // Le téléphone imité n'annonce qu'un point de contact, et Babylon ignore alors le deuxième doigt : un vrai en annonce cinq.
  await page.addInitScript(() => Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }))
  await demander(page)
  await page.goto(HUIT)
  await ouvrirNouvelle(page)
  await dessinee(page)
  await toile(page).evaluate((c) => c.scrollIntoView({ block: 'center' }))
  const cadre = (await toile(page).boundingBox())!
  const [x, y] = [cadre.x + cadre.width / 2, cadre.y + cadre.height / 2]
  const cdp = await page.context().newCDPSession(page)
  const doigts = (d: number) => [{ x: x - d, y, id: 0 }, { x: x + d, y, id: 1 }]
  const { recul } = await sonde(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: doigts(30) })
  for (let d = 35; d <= 130; d += 5) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: doigts(d) })
    await page.waitForTimeout(40)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect.poll(async () => (await sonde(page)).recul).toBeLessThan(recul * 0.8)
})

for (const { nom, taille, texte } of [
  { nom: 'à 320 px', taille: { width: 320, height: 640 }, texte: 100 },
  { nom: 'à 390 px et texte à 200 %', taille: { width: 390, height: 844 }, texte: 200 },
]) {
  test(`${nom}, la nouvelle vue dit qu’elle est en chantier, et ses deux boutons font la paire`, async ({ page }, info) => {
    test.skip(info.project.name !== 'telephone')
    await page.setViewportSize(taille)
    await demander(page)
    await page.goto(HUIT)
    await page.addStyleTag({ content: `html { font-size: ${texte}% !important }` })
    await enRelief(page)
    await comparer(page).getByRole('button', { name: 'Nouvelle vue' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'En chantier' })).toBeVisible()
    const [a, b] = await comparer(page).getByRole('button').evaluateAll((l) => l.map((e) => e.getBoundingClientRect().toJSON() as DOMRect))
    expect(a!.y).toBe(b!.y)
    expect(Math.abs(a!.width - b!.width)).toBeLessThan(2)
    expect(Math.min(a!.height, b!.height)).toBeGreaterThanOrEqual(44)
  })
}

test('au clavier, l’image n’est pas un arrêt : Tab suit l’ordre de la page', async ({ page }) => {
  await demander(page)
  await page.goto(HUIT)
  await ouvrirNouvelle(page)
  await dessinee(page)
  expect(await toile(page).evaluate((c) => c.tabIndex)).toBe(-1)
})

test('passer dix fois d’une vue à l’autre ne casse pas la 3D', async ({ page }) => {
  await demander(page)
  const plaintes: string[] = []
  page.on('console', (m) => /context/i.test(m.text()) && plaintes.push(m.text()))
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  await page.goto(HUIT)
  await ouvrirNouvelle(page)
  for (let i = 0; i < 10; i++) {
    await comparer(page).getByRole('button', { name: 'Vue actuelle' }).click()
    await expect(toile(page)).toHaveAttribute('data-vitesse', /\d+/, { timeout: 60_000 })
    await comparer(page).getByRole('button', { name: 'Nouvelle vue' }).click()
    await expect.poll(async () => (await sonde(page))?.images ?? 0, { timeout: 60_000 }).toBeGreaterThan(0)
  }
  expect(plaintes.filter((p) => /too many|oldest/i.test(p))).toEqual([])
  expect(erreurs).toEqual([])
  await expect(page.locator('.scene canvas')).toHaveCount(1)
})
