import { expect, test, type Page } from '@playwright/test'
import type { SondeRelief } from '../../src/babylon/relief'
import { CAISSE_500 } from '../unit/caisses'
import { arriver } from './entree'
import { ouvrirReglages } from './porte'
import { semerAChaqueChargement } from './memoire'

// La 3D est calculée sans carte graphique dans le navigateur de test : ces parcours sont lents.
test.describe.configure({ timeout: 120_000 })

/** « Le huit » : des rails au sol, deux rampes, le pont, un pilier et un tunnel dessous. */
const HUIT = '/#circuit=MLNDDCDDCDDCCCLGGCGGCGG&nom=Le%20huit'
/** Un ovale avec sa gare, sa ferme, son moulin et son étang. */
const OVALE = '/#circuit=LGGGGLGGGG&nom=Essai'
/** Les boutons posés sur l'image ne comptent pas dans ses couleurs. */
const SANS_BOUTONS = '.scene > :not(.toile) { visibility: hidden !important }'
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

const arreter = async (page: Page) => {
  await page.getByRole('button', { name: 'Arrêter le train' }).click()
  await expect.poll(async () => (await sonde(page)).train!.vitesse, { timeout: 60_000 }).toBe(0)
}

/** La couleur peinte à chaque repère, et celle du pré au bord gauche, lues sur une vraie capture : [nom, rouge, vert, bleu]. */
async function peint(page: Page): Promise<[string, number, number, number][]> {
  const reperes = [...(await sonde(page)).reperes, ['pré', 8, Math.round((await toile(page).boundingBox())!.height * 0.75)] as [string, number, number]]
  const png = (await toile(page).screenshot({ scale: 'css', style: SANS_BOUTONS })).toString('base64')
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
  await expect(page.getByText('En chantier : des boutons manquent')).toBeVisible()
  // Le témoin du test d'avant : ce sont bien ces fichiers-là qui portent le nouveau moteur.
  for (const f of [/VueChantier/, /voie-/]) expect(recus.some((u) => f.test(u)), String(f)).toBe(true)

  await comparer(page).getByRole('button', { name: 'Vue actuelle' }).click()
  await expect(toile(page)).toHaveAttribute('data-vitesse', /\d+/, { timeout: 60_000 })
  await expect(page.getByText('En chantier : des boutons manquent')).toHaveCount(0)
  await comparer(page).getByRole('button', { name: 'Nouvelle vue' }).click()
  await dessinee(page)

  // Dans la locomotive, la comparaison reste, et la vue choisie aussi.
  await page.getByRole('button', { name: 'Dans la locomotive' }).click()
  await expect(toile(page)).toHaveAttribute('data-vue', 'locomotive', { timeout: 60_000 })
  await expect(comparer(page).getByRole('button', { name: 'Nouvelle vue' })).toHaveAttribute('aria-pressed', 'true')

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
    await arreter(page)
    await dessinee(page)
    // Le train à l'arrêt cache un bout de voie : ces points-là ne disent rien d'elle.
    const { vehicules } = (await sonde(page)).train!
    const caches = (await sonde(page)).reperes.map(([, x, y]) => vehicules.some((v) => Math.hypot(v.x - x, v.y - y) < 20))
    const points = (await peint(page)).filter((_, i) => !caches[i])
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

/** La part des points de cette couleur autour de la locomotive, sur une vraie capture. */
async function autourDuTrain(page: Page, couleur: 'bleu' | 'orange') {
  const { vehicules } = (await sonde(page)).train!
  const [{ x, y }, suivant] = [vehicules[0]!, vehicules[1]!]
  // Un carré à la taille de la locomotive : arrêtée tout près, un petit carré ne montrerait que son toit.
  const demi = Math.max(20, Math.round(Math.hypot(suivant.x - x, suivant.y - y) * 0.45))
  const png = (await toile(page).screenshot({ scale: 'css', style: SANS_BOUTONS })).toString('base64')
  return page.evaluate(async ([png, x, y, demi, couleur]) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const feuille = document.createElement('canvas')
    feuille.width = image.width
    feuille.height = image.height
    const trait = feuille.getContext('2d')!
    trait.drawImage(image, 0, 0)
    const d = trait.getImageData(x - demi, y - demi, demi * 2, demi * 2).data
    let n = 0
    for (let i = 0; i < d.length; i += 4) {
      const [r, v, b] = [d[i]!, d[i + 1]!, d[i + 2]!]
      if (couleur === 'bleu' ? b > 140 && b > r * 1.8 && b > v * 1.15 : r > b * 2.5 && r > v * 1.6) n++
    }
    return n / (d.length / 4)
  }, [png, x, y, demi, couleur] as const)
}

test('le train choisi roule sur la voie : ses roues tournent, il monte la rampe et la redescend, et le levier l’arrête', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ modele: 'diesel' }))
    localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { inventaire: {}, materiel: { locomotive: 1, wagon: 3, voiture: 1 } }, version: 0 }))
  })
  await demander(page)
  await page.goto(HUIT)
  await ouvrirNouvelle(page)
  await dessinee(page)
  const levier = page.getByRole('group', { name: 'Vitesse du train' })
  await expect(levier.getByRole('button', { name: 'Rouler doucement' })).toHaveAttribute('aria-pressed', 'true')
  expect((await sonde(page)).train!.vehicules.map((v) => v.genre)).toEqual(['locomotive', 'wagon', 'wagon', 'wagon', 'voiture'])
  await levier.getByRole('button', { name: 'Rouler vite' }).click()
  const avant = (await sonde(page)).train!
  // La pente vue par la locomotive : le nez en l'air dans une rampe, en bas dans l'autre.
  let [haut, bas, loin] = [0, 0, 0]
  await expect.poll(async () => {
    const { tangage, x, y } = (await sonde(page)).train!.vehicules[0]!
    loin = Math.max(loin, Math.hypot(x - avant.vehicules[0]!.x, y - avant.vehicules[0]!.y))
    haut = Math.max(haut, tangage)
    bas = Math.min(bas, tangage)
    return haut > 0.15 && bas < -0.15
  }, { timeout: 90_000, intervals: [100] }).toBe(true)
  const apres = (await sonde(page)).train!
  expect(apres.distance).toBeGreaterThan(avant.distance + 200)
  expect(apres.vehicules[0]!.roue).not.toBe(avant.vehicules[0]!.roue)
  expect(loin, 'à l’écran').toBeGreaterThan(40)
  await arreter(page)
  const { distance } = (await sonde(page)).train!
  await page.waitForTimeout(600)
  expect((await sonde(page)).train!.distance).toBe(distance)
})

for (const [modele, couleur, autre, vehicules] of [['tramtrain', 'bleu', 'orange', 4], ['grandeVitesse', 'orange', 'bleu', 3]] as const) {
  test(`${modele} : la locomotive se voit sur la voie, à sa couleur`, async ({ page }) => {
    await page.addInitScript((modele) => localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ modele })), modele)
    await demander(page)
    await page.goto('/#circuit=GGGGGGGG&nom=Rond')
    await ouvrirNouvelle(page)
    await dessinee(page)
    // On l'arrête devant, vu de côté et sans rien autour : au fond, les habits bleus d'un passant se comptaient avec lui.
    const { width, height } = (await toile(page).boundingBox())!
    await expect.poll(async () => {
      const { x, y } = (await sonde(page)).train!.vehicules[0]!
      return x < width / 2 && y > height * 0.57
    }, { timeout: 90_000, intervals: [100] }).toBe(true)
    await arreter(page)
    expect((await sonde(page)).train!.vehicules).toHaveLength(vehicules)
    // À la gare, un voyageur en bleu passe devant : on attend qu'il soit monté.
    await expect(async () => {
      const [vue, pas] = [await autourDuTrain(page, couleur), await autourDuTrain(page, autre)]
      expect(vue, `${couleur} ${vue}, ${autre} ${pas}`).toBeGreaterThan(0.06)
      expect(pas, `${couleur} ${vue}, ${autre} ${pas}`).toBeLessThan(0.02)
    }).toPass({ timeout: 30_000 })
  })
}

/** Tous les points peints autour de la locomotive, sur une vraie capture : rouge, vert, bleu. */
async function pointsDeLaLoco(page: Page): Promise<[number, number, number][]> {
  const [loco, wagon] = (await sonde(page)).train!.vehicules
  // Du milieu de l'une au milieu de l'autre : une locomotive de long, quelle que soit la taille de l'écran.
  const demi = Math.round(Math.hypot(loco!.x - wagon!.x, loco!.y - wagon!.y) * 0.8)
  const png = (await toile(page).screenshot({ scale: 'css', style: SANS_BOUTONS })).toString('base64')
  return page.evaluate(async ([png, x, y, demi]) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const feuille = document.createElement('canvas')
    feuille.width = image.width
    feuille.height = image.height
    const trait = feuille.getContext('2d')!
    trait.drawImage(image, 0, 0)
    const d = trait.getImageData(x - demi, y - demi, 2 * demi, 2 * demi).data
    return Array.from({ length: d.length / 4 }, (_, i) => [d[4 * i]!, d[4 * i + 1]!, d[4 * i + 2]!] as [number, number, number])
  }, [png, loco!.x, loco!.y, demi] as const)
}

test('la nuit, la chaudière de la locomotive à vapeur n’est pas une tache noire, et ses feux sont d’un jaune chaud', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ modele: 'vapeur', nuit: true })))
  await demander(page)
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await ouvrirNouvelle(page)
  await dessinee(page)
  const points = await pointsDeLaLoco(page)
  // Le noir de la locomotive tire sur le bleu de la nuit, ni vert comme le pré ni brun comme le bois : on le reconnaît, clair ou perdu.
  const noirs = points.filter(([r, v, b]) => b >= v && b >= r && b < 130)
  expect(noirs.length / points.length, 'le noir de la locomotive').toBeGreaterThan(0.05)
  const clartes = noirs.map((p) => Math.max(...p)).sort((a, b) => a - b)
  // Rapporté au vert du pré, car les bords de l'image s'assombrissent. Mesuré : 0,4 quand il se perd dans la nuit, 0,8 quand on distingue le toit et les roues.
  const pre = (await peint(page)).find(([nom]) => nom === 'pré')!
  expect(clartes[clartes.length >> 1]! / pre[2], 'clarté du noir').toBeGreaterThan(0.6)
  // La fenêtre de la cabine : une quarantaine de points crème avant, une centaine de points jaunes maintenant.
  const feux = points.filter(([r]) => r > 190)
  const jaunes = feux.filter(([r, v, b]) => v > r * 0.65 && b < r * 0.5).length
  expect(jaunes, 'points jaune chaud').toBeGreaterThan(30)
  expect(feux.filter(([r, , b]) => b > r * 0.6).length, 'points crème, ceux du quai voisin compris').toBeLessThan(jaunes / 2)
})

test('avec moins d’animations, le train attend qu’on le lance', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await demander(page)
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await ouvrirNouvelle(page)
  await dessinee(page)
  await expect(page.getByRole('button', { name: 'Arrêter le train' })).toHaveAttribute('aria-pressed', 'true')
  expect((await sonde(page)).train).toMatchObject({ vitesse: 0, distance: 0 })
  await page.getByRole('button', { name: 'Rouler doucement' }).click()
  await expect.poll(async () => (await sonde(page)).train!.distance, { timeout: 60_000 }).toBeGreaterThan(20)
})

test('un géant de 500 pièces garde ses couleurs : la brume ne le délave pas', async ({ page }) => {
  await demander(page)
  await semerAChaqueChargement(page, { inventaire: CAISSE_500, grand: true })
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
  await arreter(page)
  await dessinee(page)
  // Le pré sous le pont, juste à côté du pilier, sur une petite zone : les arbres ont leurs propres sombres.
  const { reperes, dessin } = await sonde(page)
  const [pilier, tunnel] = ['pilier', 'tunnel'].map((nom) => reperes.find((r) => r[0] === nom)!) as [[string, number, number], [string, number, number]]
  const portee = pilier[1] - tunnel[1]
  const zone = { x: pilier[1] - portee * 0.4, y: pilier[2] - portee * 0.05, l: portee * 0.25, h: portee * 0.13 }
  const png = (await toile(page).screenshot({ scale: 'css', style: SANS_BOUTONS })).toString('base64')
  const sombres = await page.evaluate(async ([png, zone]) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const feuille = document.createElement('canvas')
    feuille.width = image.width
    feuille.height = image.height
    const trait = feuille.getContext('2d')!
    trait.drawImage(image, 0, 0)
    const verts = (x: number, y: number, l: number, h: number) => {
      const d = trait.getImageData(x, y, l, h).data
      const v: number[] = []
      for (let i = 0; i < d.length; i += 4) if (d[i + 1]! > d[i]! * 1.3 && d[i + 1]! > d[i + 2]! * 1.1) v.push(d[i + 1]!)
      return v.sort((a, b) => a - b)
    }
    const partout = verts(image.width * 0.2, image.height * 0.2, image.width * 0.6, image.height * 0.5)
    const pre = partout[partout.length >> 1]!
    const la = verts(zone.x, zone.y, zone.l, zone.h)
    return { part: la.filter((v) => v < pre * 0.8).length / la.length, points: la.length }
  }, [png, zone] as const)
  expect(sombres.points, 'c’est bien du pré').toBeGreaterThan(30)
  // Mesuré, sur les deux appareils : 0,93 et 0,94 avec les ombres, 0 sans celle du pont.
  expect(sombres.part).toBeGreaterThan(0.5)
  // Le train arrêté, rien ne bouge : l'ombre se calcule une fois, puis on ne dessine plus que la scène.
  // Un plafond aussi : le téléphone modeste paie chaque triangle à chaque image (30 492 à l'arrêt, 45 610 en marche).
  expect(dessin.triangles, 'à l’arrêt').toBeLessThan(34_000)
  await page.getByRole('button', { name: 'Rouler doucement' }).click()
  await expect.poll(async () => (await sonde(page)).dessin.triangles, { timeout: 15000 }).toBeGreaterThan(dessin.triangles + 3000)
  const enMarche: number[] = []
  for (let i = 0; i < 10; i++) {
    enMarche.push((await sonde(page)).dessin.triangles)
    await page.waitForTimeout(150)
  }
  expect(Math.max(...enMarche), 'en marche').toBeLessThan(50_000)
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

type Bouge = 'sautPx' | 'betes' | 'vache' | 'elan' | 'ailes' | 'canards'
/** Relève, image après image, le plus grand mouvement : lu de loin en loin, un saut s'échappe. */
const relever = (page: Page) =>
  toile(page).evaluate((c) => {
    const w = window as unknown as { plus: Record<Bouge, number> }
    w.plus = { sautPx: 0, betes: 0, vache: 0, elan: 0, ailes: 0, canards: 0 }
    const suivre = () => {
      const m = (c as unknown as { sonde: () => SondeRelief }).sonde().paysage
      for (const k of Object.keys(w.plus) as Bouge[]) w.plus[k] = Math.max(w.plus[k], k === 'elan' ? Math.max(m.elan.ferme, m.elan.vache) : m[k])
      requestAnimationFrame(suivre)
    }
    suivre()
  })
const releve = (page: Page) => page.evaluate(() => (window as unknown as { plus: Record<Bouge, number> }).plus)
const sons = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sondeSon: () => { paysages: number; cri: string; fichiers: object } | null }).sondeSon())
/** Le point de la page où se voit ce coin, vu d'assez loin pour qu'il ne soit sous aucun bouton. */
async function viser(page: Page, coin: string) {
  await toile(page).evaluate((c) => c.scrollIntoView({ block: 'center' }))
  let point = { x: 0, y: 0 }
  await expect.poll(async () => {
    const [, x, y] = (await sonde(page)).paysage.reperes.find((r) => r[0] === coin)!
    const cadre = (await toile(page).boundingBox())!
    point = { x: cadre.x + x, y: cadre.y + y }
    const degage = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, point)
    if (degage === 'CANVAS') return true
    await page.mouse.move(cadre.x + cadre.width / 2, cadre.y + cadre.height / 2)
    await page.mouse.wheel(0, 200)
    await page.waitForTimeout(500)
    return false
  }, { timeout: 40_000 }).toBe(true)
  // La vue finit de glisser avant qu'on vise.
  await page.waitForTimeout(700)
  const [, x, y] = (await sonde(page)).paysage.reperes.find((r) => r[0] === coin)!
  const cadre = (await toile(page).boundingBox())!
  return { x: cadre.x + x, y: cadre.y + y }
}

// Les bêtes sautillent aussi toutes seules, et une machine lente ne peint pas toujours le haut du saut : on lit l'élan
// que le doigt leur donne. La hauteur du saut, elle, se mesure dans babylon-paysage.test.ts.
for (const { coin, quoi, lire, vif, cri } of [
  { coin: 'betes', quoi: 'les bêtes sautent et la vache meugle', lire: 'elan', vif: 0, cri: 'meuh' },
  { coin: 'moulin', quoi: 'les ailes du moulin s’emballent', lire: 'ailes', vif: 3, cri: 'souffle' },
  { coin: 'etang', quoi: 'les canards filent et cancanent', lire: 'canards', vif: 1.2, cri: 'coin-coin' },
] as const) {
  test(`dans la nouvelle vue aussi, on touche le paysage : ${quoi}`, async ({ page }) => {
    await demander(page)
    await page.goto(OVALE)
    await ouvrirNouvelle(page)
    await arreter(page)
    await dessinee(page)
    const p = await viser(page, coin)
    await relever(page)
    // Un doigt qui glisse fait tourner la vue : il n'a rien touché.
    await page.mouse.move(p.x, p.y)
    await page.mouse.down()
    await page.mouse.move(p.x + 40, p.y, { steps: 4 })
    await page.mouse.move(p.x, p.y, { steps: 4 })
    await page.mouse.up()
    expect((await sons(page))?.paysages ?? 0).toBe(0)
    const q = await viser(page, coin)
    await page.mouse.click(q.x, q.y)
    await expect.poll(async () => (await releve(page))[lire], { timeout: 30_000, intervals: [50] }).toBeGreaterThan(vif)
    expect(await sons(page)).toMatchObject({ paysages: 1, cri })
  })
}

test('la vache posée par l’enfant répond aussi : elle saute et meugle', async ({ page }) => {
  await demander(page)
  await semerAChaqueChargement(page, { inventaire: {}, decors: { LGGGGLGGGG: [{ genre: 'animal', x: 100, y: 205, variante: 0 }] } })
  await page.goto(OVALE)
  await ouvrirNouvelle(page)
  await arreter(page)
  await dessinee(page)
  const p = await viser(page, 'animal')
  await relever(page)
  await page.mouse.click(p.x, p.y)
  await expect.poll(async () => (await sons(page))?.cri).toBe('meuh')
  // Elle ne bouge que touchée, au contraire de celles de la ferme ; la hauteur se mesure dans babylon-paysage.test.ts.
  await expect.poll(async () => (await releve(page)).vache, { timeout: 30_000, intervals: [50] }).toBeGreaterThan(0)
})

test('avec moins d’animations, le paysage est là mais ne bouge pas, même touché', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await demander(page)
  await page.goto(OVALE)
  await ouvrirNouvelle(page)
  await dessinee(page)
  await relever(page)
  const p = await viser(page, 'moulin')
  await page.mouse.click(p.x, p.y)
  await expect.poll(async () => (await sons(page))?.cri).toBe('souffle')
  await page.waitForTimeout(1500)
  expect(await releve(page)).toEqual({ sautPx: 0, betes: 0, vache: 0, elan: 0, ailes: 0, canards: 0 })
  expect((await sonde(page)).paysage).toMatchObject({ surLeQuai: 2, signal: true })
})

test('le train arrêté devant la gare prend ses voyageurs, et le quai se remplit quand il est reparti', async ({ page }) => {
  await demander(page)
  await page.goto(OVALE)
  await ouvrirNouvelle(page)
  await dessinee(page)
  expect((await sonde(page)).paysage).toMatchObject({ surLeQuai: 2, signal: true })
  // On arrête le train quand sa locomotive passe devant le quai, comme un enfant : à peu près.
  await expect.poll(async () => {
    const { paysage, train } = await sonde(page)
    const [, x, y] = paysage.reperes.find((r) => r[0] === 'quai')!
    const long = Math.hypot(train!.vehicules[0]!.x - train!.vehicules[1]!.x, train!.vehicules[0]!.y - train!.vehicules[1]!.y)
    return Math.hypot(train!.vehicules[0]!.x - x, train!.vehicules[0]!.y - y) < long * 1.5
  }, { timeout: 90_000, intervals: [40] }).toBe(true)
  await arreter(page)
  await expect.poll(async () => (await sonde(page)).paysage, { timeout: 30_000 }).toMatchObject({ surLeQuai: 0, enMontee: 0, signal: false })
  await page.getByRole('button', { name: 'Rouler vite' }).click()
  await expect.poll(async () => (await sonde(page)).paysage.surLeQuai, { timeout: 60_000 }).toBeGreaterThan(0)
})

test('ce que la famille a posé est là : sa gare, sa vache, son arbre, et le passage à niveau sur sa droite', async ({ page }) => {
  await demander(page)
  await semerAChaqueChargement(page, {
    inventaire: {},
    decors: { LGGGGLGGGG: [{ genre: 'animal', x: 100, y: 205, variante: 0 }, { genre: 'arbre', x: 0, y: 205, variante: 4 }, { genre: 'passage', x: 0, y: 0, rang: 0, variante: 0 }] },
  })
  await page.goto(OVALE)
  await ouvrirNouvelle(page)
  await arreter(page)
  await dessinee(page)
  const noms = (await sonde(page)).paysage.reperes.map((r) => r[0])
  for (const n of ['animal', 'passage', 'arbre', 'gare']) expect(noms, n).toContain(n)
  // La vache blanche se voit, là où on l'a mise : du blanc au milieu du pré.
  const [, x, y] = (await sonde(page)).paysage.reperes.find((r) => r[0] === 'animal')!
  const blancs = await compter(page, [x, y, 14], ([r, v, b]) => Math.min(r, v, b) > 170)
  expect(blancs).toBeGreaterThan(0.1)
  const route = (await sonde(page)).paysage.reperes.find((r) => r[0] === 'passage')!
  const gris = () => compter(page, [route[1], route[2], 45], ([r, v, b]) => b > r && b > v && b - r < 50 && r > 45 && r < 130)
  const avec = await gris()
  // Le même endroit sans rien de posé : la route s'y voit, ou pas.
  await semerAChaqueChargement(page, { inventaire: {}, decors: {} })
  await page.reload()
  await ouvrirNouvelle(page)
  await arreter(page)
  await dessinee(page)
  const sans = await gris()
  expect(avec - sans, 'le gris de la route').toBeGreaterThan(0.03)
})

/** La part des points d'une couleur, autour d'un point de l'image, sur une vraie capture. */
async function compter(page: Page, [x, y, demi]: [number, number, number], vrai: (p: [number, number, number]) => boolean) {
  const png = (await toile(page).screenshot({ scale: 'css', style: SANS_BOUTONS })).toString('base64')
  const points = await page.evaluate(async ([png, x, y, demi]) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const feuille = document.createElement('canvas')
    feuille.width = image.width
    feuille.height = image.height
    const trait = feuille.getContext('2d')!
    trait.drawImage(image, 0, 0)
    const d = trait.getImageData(x - demi, y - demi, 2 * demi, 2 * demi).data
    return Array.from({ length: d.length / 4 }, (_, i) => [d[4 * i]!, d[4 * i + 1]!, d[4 * i + 2]!] as [number, number, number])
  }, [png, x, y, demi] as const)
  return points.filter(vrai).length / points.length
}

test('la nuit, les fenêtres du village et la lampe du quai s’allument en jaune clair', async ({ page }) => {
  /** Combien de fenêtres montrent un jaune clair, plus vif que celui du train (242, 203, 74) : là où la sonde les situe, sur une vraie capture. */
  const allumees = async (nuit: boolean) => {
    await page.evaluate((nuit) => localStorage.setItem('tchoutchou-train-v1', JSON.stringify({ nuit })), nuit)
    await page.reload()
    await ouvrirNouvelle(page)
    await arreter(page)
    await dessinee(page)
    const { width, height } = (await toile(page).boundingBox())!
    let n = 0
    for (const [nom, x, y] of (await sonde(page)).paysage.reperes) {
      if (nom !== 'fenetre' || x < 6 || y < 60 || x > width - 6 || y > height - 90) continue
      if ((await compter(page, [x, y, 3], ([r, v, b]) => r > 200 && v > r * 0.88 && b < r * 0.65)) > 0.3) n++
    }
    return n
  }
  await demander(page)
  await page.goto(OVALE)
  expect(await allumees(false), 'le jour').toBe(0)
  expect(await allumees(true), 'la nuit').toBeGreaterThan(0)
})
