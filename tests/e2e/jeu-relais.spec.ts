import { expect, test, type Page } from '@playwright/test'

/** Jouer à deux : à qui le tour, le record rappelé, « Mon circuit », et rien ne part avant l'enfant. */
interface Etat {
  images: number
  temps: number
  commencee: boolean
  aiguilles: Record<string, number>
  aiguillages: Record<string, { x: number; y: number }>
  rames: Array<{ id: string; vitesse: number }>
}

const toile = (page: Page) => page.getByRole('img', { name: 'La table de rails en trois dimensions' })
const etat = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sonde: () => unknown }).sonde()) as Promise<Etat>
const devant = (page: Page, gare: string) => toile(page).evaluate((c, g) => (c as unknown as { devant: () => Record<string, number | null> }).devant()[g], gare)
const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true })
const animal = (page: Page, nom: string) => page.getByRole('group', { name: 'Qui joue ?' }).getByRole('button', { name: nom })
const etoilesGardees = (page: Page) =>
  page.evaluate(() => ({ renard: JSON.parse(localStorage.getItem('tchoutchou-jeu-v1') ?? '{}'), autres: JSON.parse(localStorage.getItem('tchoutchou-jeu-joueurs-v1') ?? '{}') }))

/** Tout écran ouvert ensuite se croit ouvert dans une minute : sa garde contre le second appui dure tout le test. */
const garderLaGarde = (page: Page) =>
  page.evaluate(() => {
    const vraie = performance.now.bind(performance)
    performance.now = () => vraie() + 60_000
  })

type Etoiles = Record<string, number>
async function ouvrirLeJeu(page: Page, renard: Etoiles = {}, etoiles: Record<string, Etoiles> = {}, favoris: unknown[] = []) {
  await page.goto('/')
  // Jeu resté ouvert : l'application recule l'historique au démarrage, et ce recul couperait le rechargement (issue 962).
  await page.waitForFunction(() => !(history.state as { tchou?: number } | null)?.tchou)
  await page.evaluate(
    ([renard, etoiles, favoris]) => {
      localStorage.setItem('tchoutchou-jeu-v1', JSON.stringify(renard))
      localStorage.setItem('tchoutchou-jeu-joueurs-v1', JSON.stringify({ courant: 'renard', etoiles }))
      if (favoris.length) localStorage.setItem('tchoutchou-v1', JSON.stringify({ state: { favoris }, version: 0 }))
    },
    [renard, etoiles, favoris] as const,
  )
  await page.reload()
  await bouton(page, 'Jouer').click()
  await expect(page.getByRole('heading', { name: 'Chef de gare' })).toBeVisible()
}

/** Roule vite jusqu'à l'approche de la gare, puis demande l'arrêt : le train vient se ranger tout seul. */
async function arreterA(page: Page, gare: string) {
  await bouton(page, 'Vite').click()
  await expect.poll(async () => {
    const d = await devant(page, gare)
    return d != null && d > 120 && d < 420
  }, { timeout: 40_000, intervals: [50] }).toBe(true)
  await bouton(page, 'Arrêt').click()
  await expect.poll(async () => (await etat(page)).rames[0]!.vitesse, { timeout: 30_000 }).toBe(0)
}

async function gagner(page: Page) {
  await arreterA(page, 'ville')
  await arreterA(page, 'plage')
  await expect(page.getByRole('dialog', { name: 'Bravo !' })).toBeVisible()
}

test('à deux : une partie moins bonne rappelle le record, puis la main passe et les étoiles vont à l’autre', async ({ page }) => {
  test.setTimeout(240_000)
  await ouvrirLeJeu(page, { depart: 3 }, { grenouille: { depart: 1 }, panda: { depart: 1 } })
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  // Le temps court dès que le train est parti : on le laisse passer pour perdre la troisième étoile.
  await bouton(page, 'Doucement').click()
  await expect.poll(async () => (await etat(page)).temps).toBeGreaterThan(0)
  await bouton(page, 'Arrêt').click()
  await expect.poll(async () => (await etat(page)).temps, { timeout: 120_000 }).toBeGreaterThan(45)
  await gagner(page)
  const carte = page.getByRole('dialog', { name: 'Bravo !' })
  await expect(carte.getByRole('img', { name: 'Renard', exact: true })).toBeVisible()
  await expect(carte.getByLabel('2 étoiles sur 3', { exact: true })).toBeVisible()
  await expect(carte.getByRole('img', { name: 'Ton record : 3 étoiles sur 3' })).toBeVisible()
  // Un seul animal est encore libre : il se choisit d'un appui, comme les deux connus.
  await expect(carte.getByRole('button', { name: /^Au tour de / })).toHaveCount(3)
  await expect(carte.getByRole('button', { name: 'Au tour de Poussin' })).toBeVisible()
  await expect(bouton(page, 'Un autre animal')).toHaveCount(0)
  const relais = carte.getByRole('button', { name: 'Au tour de Grenouille' })
  await toutTient(page, 'carte-record')
  for (const [largeur, hauteur] of [[320, 568], [360, 740], [390, 844], [740, 360], [820, 1180]] as const) {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await expect(relais).toBeInViewport({ ratio: 1 })
    const b = (await relais.boundingBox())!
    expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(60)
    for (const nom of ['Niveau suivant', 'Rejouer', 'Retour']) await expect(carte.getByRole('button', { name: nom, exact: true })).toBeInViewport({ ratio: 1 })
    // Rien à faire défiler, rien qui sorte sur les côtés.
    expect(await page.locator('.jeu-bravo').evaluate((e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight])).toEqual([0, 0])
  }
  await carte.getByRole('button', { name: 'Au tour de Grenouille' }).click()

  // Le même niveau, neuf, pour la grenouille.
  await expect(carte).toBeHidden()
  await expect(page.getByRole('heading', { name: '1. Premier départ' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Joueur : Grenouille' })).toBeVisible()
  await expect(page.getByTestId('livres')).toHaveText('0/2')
  expect(await etat(page)).toMatchObject({ commencee: false, temps: 0 })
  await gagner(page)
  await expect(carte.getByRole('img', { name: 'Grenouille', exact: true })).toBeVisible()
  // Sa partie bat son record : rien à rappeler. Et la main peut revenir au renard.
  await expect(carte.getByRole('img', { name: /^Ton record/ })).toHaveCount(0)
  await expect(carte.getByRole('button', { name: 'Au tour de Renard' })).toBeVisible()
  const { renard, autres } = await etoilesGardees(page)
  expect(renard).toEqual({ depart: 3 })
  expect(autres.etoiles.grenouille.depart).toBeGreaterThan(1)
  await carte.getByRole('button', { name: 'Retour' }).click()
  await expect(animal(page, 'Grenouille')).toHaveAttribute('aria-pressed', 'true')
})

const ECRANS = [[320, 568, 100], [360, 740, 100], [740, 360, 100], [390, 844, 100], [820, 1180, 100], [320, 568, 200], [360, 740, 200], [740, 360, 200], [390, 844, 200], [820, 1180, 200]] as const

/** À chaque taille d'écran : tout est visible sans défiler, rien ne se chevauche, chaque animal est assez gros. */
async function toutTient(page: Page, nom: string) {
  const carte = page.locator('.jeu-bravo')
  for (const [largeur, hauteur, texte] of ECRANS) {
    const ou = `${nom}, ${largeur} × ${hauteur}, texte à ${texte} %`
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.evaluate((t) => { document.documentElement.style.fontSize = `${t}%` }, texte)
    expect(await carte.evaluate((e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight]), ou).toEqual([0, 0])
    const blocs = await carte.locator('h2, .jeu-etoiles:visible, li, h3, button').evaluateAll((es) =>
      es.map((e) => {
        const { left, right, top, bottom } = e.getBoundingClientRect()
        return { nom: e.getAttribute('aria-label') ?? e.textContent, animal: !!e.closest('.jeu-relais'), left, right, top, bottom, dans: es.filter((x) => x !== e && x.contains(e)).length }
      }).filter((b) => !b.dans),
    )
    expect(blocs.length, ou).toBeGreaterThan(4)
    for (const [i, b] of blocs.entries()) {
      expect(Math.min(b.left, b.top, largeur - b.right, hauteur - b.bottom), `${ou} : « ${b.nom} » sort de l’écran`).toBeGreaterThanOrEqual(0)
      if (b.animal) expect(Math.min(b.right - b.left, b.bottom - b.top), `${ou} : « ${b.nom} »`).toBeGreaterThanOrEqual(60)
      for (const c of blocs.slice(i + 1)) expect(Math.min(b.right, c.right) - Math.max(b.left, c.left) > 1 && Math.min(b.bottom, c.bottom) - Math.max(b.top, c.top) > 1, `${ou} : « ${b.nom} » sur « ${c.nom} »`).toBe(false)
    }
    if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/${nom}-${texte}-${largeur}x${hauteur}.png` })
  }
  await page.evaluate(() => { document.documentElement.style.fontSize = '' })
}

/** Un appui du doigt sur un bouton, là où il est, sans attendre. */
const toucher = (page: Page, nom: string | RegExp) =>
  page.getByRole('button', { name: nom, exact: true }).evaluate((b) => {
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }))
    b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
  })

test('la première fois à deux : la carte de fin montre les animaux, et l’autre enfant prend la main', async ({ page }) => {
  test.setTimeout(240_000)
  await ouvrirLeJeu(page)
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  await gagner(page)
  const carte = page.getByRole('dialog', { name: 'Bravo !' })
  await expect(carte.getByRole('img', { name: /^Ton record/ })).toHaveCount(0)
  // Qui joue seul ne voit qu'un bouton de plus, et Entrée va toujours au niveau suivant.
  const ouvrir = carte.getByRole('button', { name: 'À qui le tour ?' })
  // Un « + » : derrière, il y a d'autres animaux.
  await expect(ouvrir.locator('.jeu-picto')).toBeVisible()
  await expect(carte.getByRole('button')).toHaveCount(4)
  await expect(bouton(page, 'Niveau suivant')).toBeFocused()
  await toutTient(page, 'carte-seul')

  // Un doigt qui tape deux fois ouvre les animaux, sans en choisir un.
  await ouvrir.dblclick()
  const animaux = carte.getByRole('button', { name: /^Au tour de / })
  await expect(animaux).toHaveCount(3)
  await expect(animaux.first()).toBeFocused()
  await toutTient(page, 'carte-animaux')
  // Changer d'avis, au doigt puis au clavier : la carte revient, sans perdre sa place.
  await page.waitForTimeout(1000)
  // Même lent (700 ms), le second appui sur « Fermer » ne relance pas la partie par le bouton arrivé dessous.
  await carte.getByRole('button', { name: 'Fermer' }).evaluate(async (fermer) => {
    const appui = () => new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })
    const premier = appui()
    while (performance.now() - premier.timeStamp < 700) { /* l'instant d'un appui est celui de sa création */ }
    const second = appui()
    fermer.dispatchEvent(premier)
    const rejouer = () => [...document.querySelectorAll('.jeu-apres button')][0]
    while (!rejouer()) await new Promise((r) => requestAnimationFrame(r))
    rejouer()!.dispatchEvent(second)
  })
  await expect(carte).toBeVisible()
  await expect(animaux).toHaveCount(0)
  await expect(ouvrir).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(animaux).toHaveCount(3)
  await page.keyboard.press('Escape')
  await expect(ouvrir).toBeFocused()
  await page.keyboard.press('Enter')
  await carte.getByRole('button', { name: 'Au tour de Panda' }).press('Enter')

  await expect(carte).toBeHidden()
  await expect(page.getByRole('heading', { name: '1. Premier départ' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Joueur : Panda' })).toBeVisible()
  expect(await etat(page)).toMatchObject({ commencee: false, temps: 0 })
  await gagner(page)
  // Désormais le renard se choisit d'un seul appui, et les autres animaux restent à portée.
  await expect(carte.getByRole('button', { name: 'Au tour de Renard' })).toBeVisible()
  await toutTient(page, 'carte-un-autre')
  await carte.getByRole('button', { name: 'Un autre animal' }).click()
  await expect(animaux).toHaveCount(3)
  const { renard, autres } = await etoilesGardees(page)
  expect(renard.depart).toBeGreaterThan(0)
  expect(autres.etoiles.panda.depart).toBeGreaterThan(0)

  // « Rejouer » touché deux fois : le second appui tombe sur la partie qui s'ouvre, et ne la lance pas.
  await page.keyboard.press('Escape')
  await garderLaGarde(page)
  await bouton(page, 'Rejouer').press('Enter')
  await expect(carte).toBeHidden()
  await toucher(page, 'Doucement')
  await expect(bouton(page, 'Doucement')).toHaveAttribute('aria-pressed', 'false')
  expect(await etat(page)).toMatchObject({ commencee: false, temps: 0 })
})

test('au clavier, « Rejouer » ramène au titre du niveau', async ({ page }) => {
  test.setTimeout(150_000)
  await ouvrirLeJeu(page)
  await page.getByRole('button', { name: /^Niveau 1,/ }).click()
  await gagner(page)
  await bouton(page, 'Rejouer').press('Enter')
  await expect(page.getByRole('dialog', { name: 'Bravo !' })).toBeHidden()
  await expect(page.getByRole('heading', { name: '1. Premier départ' })).toBeFocused()
})

const SEPT = { depart: 1, 'trois-gares': 1, colline: 1, aiguillage: 1, 'wagon-oublie': 1, 'deux-boucles': 1, 'train-lent': 1 }

for (const n of [7, 8]) {
  test(`niveau ${n} : le train gris et le temps attendent le premier geste, et l’écran dit « À toi ! »`, async ({ page }) => {
    await ouvrirLeJeu(page, SEPT)
    await page.getByRole('button', { name: new RegExp(`^Niveau ${n},`) }).click()
    await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(3)
    await expect(page.getByRole('status')).toContainText('À toi !')
    await expect(bouton(page, 'Doucement')).toHaveClass(/appel/)
    // Regarder et écouter n'est pas jouer.
    await page.getByRole('button', { name: /^Changer de vue/ }).click()
    await bouton(page, 'Son').click()
    await bouton(page, 'Klaxon').click()
    await page.getByRole('button', { name: /^Changer le temps/ }).click()
    const images = (await etat(page)).images
    await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(images + 5)
    const attente = await etat(page)
    expect(attente).toMatchObject({ commencee: false, temps: 0 })
    expect(attente.rames.find((r) => r.id === 'gris')!.vitesse).toBe(0)
    await page.getByRole('button', { name: /^Aiguillage 1 :/ }).click()
    await expect.poll(async () => (await etat(page)).rames.find((r) => r.id === 'gris')!.vitesse).toBeGreaterThan(20)
    // Son train à lui n'est pas parti : le jeu l'attend encore, et son temps ne court pas.
    await expect(page.getByRole('status')).toContainText('À toi !')
    await expect(bouton(page, 'Doucement')).toHaveClass(/appel/)
    expect((await etat(page)).temps).toBe(0)
    await bouton(page, 'Doucement').click()
    await expect.poll(async () => (await etat(page)).temps).toBeGreaterThan(0)
    await expect(page.getByText('À toi !')).toHaveCount(0)
    await expect(bouton(page, 'Doucement')).not.toHaveClass(/appel/)
  })
}

const courbes = (n: number) => Array.from({ length: n }, () => ({ piece: 'courbe-grande', sens: 1 }))
const ROND = { circuit: { id: 'rond', nom: 'Le rond de Zélie', elements: courbes(8) }, ajoute: 1 }
const OUVERT = { circuit: { id: 'ouvert', nom: 'Pas fini', elements: courbes(3) }, ajoute: 2 }

test('« Mon circuit », en haut du menu, ouvre le dernier circuit gardé où l’on peut jouer', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 })
  await ouvrirLeJeu(page, {}, {}, [ROND, OUVERT])
  const raccourci = page.getByRole('button', { name: /^Mon circuit/ })
  await expect(raccourci).toHaveAccessibleName('Mon circuit Le rond de Zélie')
  await expect(raccourci).toBeInViewport({ ratio: 1 })
  const b = (await raccourci.boundingBox())!
  expect(b.height).toBeGreaterThanOrEqual(60)
  expect(b.y).toBeLessThan((await page.getByRole('button', { name: /^Niveau 1,/ }).boundingBox())!.y)
  // Bien plus loin dans les niveaux, l'arrivée défile jusqu'au train sans l'emporter, ni lui ni les animaux.
  const huit = { ...SEPT, croisement: 1 }
  await ouvrirLeJeu(page, huit, {}, [ROND, OUVERT])
  await expect.poll(() => page.evaluate(() => document.scrollingElement!.scrollTop)).toBeGreaterThan(100)
  await expect(raccourci).toBeInViewport({ ratio: 0.99 })
  const [r, qui, ici] = await Promise.all([raccourci, page.getByRole('group', { name: 'Qui joue ?' }), page.locator('.jeu-niveaux [aria-current="step"]')].map(async (l) => (await l.boundingBox())!))
  expect(qui!.y).toBeGreaterThanOrEqual(r!.y + r!.height)
  expect(ici!.y).toBeGreaterThanOrEqual(qui!.y + qui!.height)
  await raccourci.click()
  await expect(page.getByRole('heading', { name: 'Le rond de Zélie' })).toBeVisible()
  await expect(toile(page)).toBeVisible()
})

test('au niveau 7, toucher l’aiguillage sous le train gris le fait partir, comme l’écran le promet', async ({ page }) => {
  await ouvrirLeJeu(page, SEPT)
  await page.getByRole('button', { name: /^Niveau 7,/ }).click()
  await page.getByRole('button', { name: /^Aiguillage \d+ : .*occupé/ }).first().click({ force: true })
  await expect(page.getByRole('status')).toContainText('attends qu’il soit passé')
  await expect.poll(async () => (await etat(page)).rames.find((r) => r.id === 'gris')!.vitesse).toBeGreaterThan(20)
})

for (const [largeur, hauteur, texte] of [[1180, 820, 100], [390, 844, 100], [360, 740, 100], [740, 360, 100], [320, 568, 100], [360, 740, 200]] as const) {
  test(`« Mon circuit » reste sous la main plus loin dans les niveaux, à ${largeur} × ${hauteur}, texte à ${texte} %`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript((t) => addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = `${t}%` }), texte)
    await ouvrirLeJeu(page, { ...SEPT, croisement: 1 }, {}, [ROND, OUVERT])
    await expect.poll(() => page.evaluate(() => document.scrollingElement!.scrollTop)).toBeGreaterThan(100)
    // Un seul à l'écran : le grand dessin en haut du menu, ou le petit à côté des animaux.
    const raccourci = page.locator('.jeu-petit-circuit')
    await expect(raccourci).toHaveAccessibleName('Mon circuit Le rond de Zélie')
    await expect(raccourci).toBeInViewport({ ratio: 0.99 })
    const qui = page.getByRole('group', { name: 'Qui joue ?' })
    await expect(qui).toBeInViewport({ ratio: 0.99 })
    const boutons = [raccourci, ...(await qui.getByRole('button').all())]
    const places = await Promise.all(boutons.map(async (b) => (await b.boundingBox())!))
    for (const [i, b] of places.entries()) {
      expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(60)
      expect(b.x).toBeGreaterThanOrEqual(0)
      expect(b.x + b.width).toBeLessThanOrEqual(largeur)
      // Sur la même rangée que les animaux, sans en recouvrir un : le chemin garde sa hauteur.
      expect(Math.abs(b.y - places[1]!.y)).toBeLessThan(10)
      for (const c of places.slice(i + 1)) expect(Math.min(b.x + b.width, c.x + c.width) - Math.max(b.x, c.x)).toBeLessThanOrEqual(0)
    }
    if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/menu-loin-${texte}-${largeur}x${hauteur}.png` })
    // Remonté en haut, le grand dessin revient et le petit s'efface, sans que les animaux bougent de côté.
    await page.evaluate(() => scrollTo(0, 0))
    await expect(page.locator('.jeu-petit-circuit')).toHaveCount(0)
    expect((await qui.getByRole('button').last().boundingBox())!.x).toBeCloseTo(places[4]!.x, 0)
    if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/menu-haut-${texte}-${largeur}x${hauteur}.png` })
    await page.evaluate(() => scrollTo(0, 9999))
    await raccourci.click()
    await expect(page.getByRole('heading', { name: 'Le rond de Zélie' })).toBeVisible()
  })
}

test('jeu libre : le train qui roule tout seul dit qu’il attend l’enfant, puis part avec lui', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrirLeJeu(page, {}, {}, [ROND])
  await page.getByRole('button', { name: /^Mon circuit/ }).click()
  await expect(page.getByRole('status')).toContainText('À toi !')
  await expect(page.getByText('L’autre train part avec toi.')).toHaveCount(0)
  await bouton(page, 'Un train qui roule tout seul').click()
  await expect(page.getByRole('status')).toContainText('L’autre train part avec toi.')
  await expect(page.getByRole('status')).toBeInViewport({ ratio: 1 })
  if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/libre-320.png` })
  await bouton(page, 'Doucement').click()
  await expect(page.getByText('L’autre train part avec toi.')).toHaveCount(0)
})

test('sans circuit gardé, ou quand aucun ne se joue, pas de raccourci', async ({ page }) => {
  await ouvrirLeJeu(page)
  await expect(page.getByRole('button', { name: /^Mon circuit/ })).toHaveCount(0)
  await ouvrirLeJeu(page, {}, {}, [OUVERT])
  await expect(bouton(page, 'Pas fini, ne se joue pas')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Mon circuit/ })).toHaveCount(0)
})

const TROIS = { depart: 1, 'trois-gares': 1, colline: 1 }

test('niveau 4 : le jeu appelle l’aiguillage que la consigne demande, puis « Doucement », et le temps attend le train', async ({ page }) => {
  await ouvrirLeJeu(page, TROIS)
  await page.getByRole('button', { name: /^Niveau 4,/ }).click()
  const aiguillage = page.getByRole('button', { name: /^Aiguillage 1 :/ })
  await expect(aiguillage).toHaveClass(/appel/)
  await expect(bouton(page, 'Doucement')).not.toHaveClass(/appel/)
  // « Arrêt » sur un train arrêté n'est pas un départ.
  await bouton(page, 'Arrêt').click()
  await expect(page.getByRole('status')).toHaveText(/1À toi !/)
  await aiguillage.click()
  await expect(bouton(page, 'Doucement')).toHaveClass(/appel/)
  await expect(aiguillage).not.toHaveClass(/appel/)
  await expect(page.getByRole('status')).toContainText('À toi !')
  const { images } = await etat(page)
  await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(images + 5)
  expect((await etat(page)).temps).toBe(0)
  await bouton(page, 'Doucement').click()
  await expect(page.getByText('À toi !')).toHaveCount(0)
  await expect(page.locator('.jeu-bas .appel')).toHaveCount(0)
  await expect.poll(async () => (await etat(page)).temps).toBeGreaterThan(0)
})

test('un niveau reçu au relais reste ouvert dans le menu, même quitté sans gagner', async ({ page }) => {
  test.setTimeout(240_000)
  await ouvrirLeJeu(page, { depart: 1, 'trois-gares': 1 }, { grenouille: { depart: 1 } })
  await page.getByRole('button', { name: /^Niveau 3,/ }).click()
  for (const gare of ['ville', 'colline', 'ville']) await arreterA(page, gare)
  await bouton(page, 'Au tour de Grenouille').click()
  await expect(page.getByRole('img', { name: 'Joueur : Grenouille' })).toBeVisible()
  await bouton(page, 'Retour').click()
  await expect(page.getByRole('button', { name: /^Niveau 3,/ })).toBeEnabled()
  await expect(page.getByRole('button', { name: /^Niveau 4, .*fermé/ })).toBeDisabled()
  // Et encore après avoir fermé l'application.
  await page.reload()
  await bouton(page, 'Jouer').click()
  await expect(page.getByRole('button', { name: /^Niveau 3,/ })).toBeEnabled()
})

test.describe('au doigt', () => {
  test.use({ hasTouch: true })

  test('le second appui de celui qui ouvre la partie ne touche ni la table ni les commandes ; le clavier, si', async ({ page }) => {
    await ouvrirLeJeu(page, TROIS)
    await garderLaGarde(page)
    await page.getByRole('button', { name: /^Niveau 4,/ }).click()
    await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(2)
    const point = (await etat(page)).aiguillages['p:avant']!
    const cadre = (await toile(page).boundingBox())!
    await page.touchscreen.tap(cadre.x + point.x, cadre.y + point.y)
    await page.getByRole('button', { name: /^Aiguillage 1 :/ }).tap()
    await bouton(page, 'Doucement').tap()
    const { images } = await etat(page)
    await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(images + 2)
    expect(await etat(page)).toMatchObject({ commencee: false, aiguilles: { 'p:avant': 0 } })
    await page.keyboard.press('1')
    await expect.poll(async () => (await etat(page)).aiguilles['p:avant']).toBe(1)
    await page.keyboard.press('ArrowUp')
    await expect.poll(async () => (await etat(page)).rames[0]!.vitesse).toBeGreaterThan(20)
  })

  test('une seconde après l’ouverture, le doigt conduit : la table et les commandes répondent', async ({ page }) => {
    await ouvrirLeJeu(page, TROIS)
    await page.getByRole('button', { name: /^Niveau 4,/ }).click()
    await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(2)
    await page.waitForTimeout(1000)
    const point = (await etat(page)).aiguillages['p:avant']!
    const cadre = (await toile(page).boundingBox())!
    await page.touchscreen.tap(cadre.x + point.x, cadre.y + point.y)
    await expect.poll(async () => (await etat(page)).aiguilles['p:avant']).toBe(1)
    await bouton(page, 'Doucement').tap()
    await expect.poll(async () => (await etat(page)).rames[0]!.vitesse).toBeGreaterThan(20)
  })

  test('« Retour » touché deux fois ne choisit pas un niveau dans le menu', async ({ page }) => {
    await ouvrirLeJeu(page, TROIS)
    await page.getByRole('button', { name: /^Niveau 4,/ }).click()
    await expect(toile(page)).toBeVisible()
    await garderLaGarde(page)
    await bouton(page, 'Retour').click()
    const deux = page.getByRole('button', { name: /^Niveau 2,/ })
    await deux.tap()
    await expect(page.getByRole('heading', { name: 'Chef de gare' })).toBeVisible()
    await deux.press('Enter')
    await expect(page.getByRole('heading', { name: '2. Trois gares' })).toBeVisible()
  })
})

test('« Mon circuit » se dessine en grand, avec la flèche « jouer »', async ({ page }) => {
  for (const [largeur, hauteur] of [[320, 568], [390, 844], [740, 360], [820, 1180]] as const) {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await ouvrirLeJeu(page, {}, {}, [ROND])
    const raccourci = page.locator('.jeu-mon-circuit')
    await expect(raccourci.locator('> .jeu-picto')).toBeVisible()
    const aire = async (l: ReturnType<Page['locator']>) => {
      const b = (await l.boundingBox())!
      return b.width * b.height
    }
    const [dessin, niveau] = [await aire(raccourci.locator('.jeu-vignette path').first()), await aire(page.locator('.jeu-niveaux .jeu-vignette path').first())]
    expect(dessin, `${largeur} × ${hauteur}`).toBeGreaterThan(niveau * 0.4)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  }
})

test('à 320 px et texte à 200 %, le menu avec « Mon circuit » ne déborde pas', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.addInitScript(() => addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '200%' }))
  await ouvrirLeJeu(page, SEPT, {}, [ROND])
  const petit = page.locator('.jeu-petit-circuit')
  await expect(petit).toBeInViewport({ ratio: 0.99 })
  const b = (await petit.boundingBox())!
  expect(b.x + b.width).toBeLessThanOrEqual(320)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
})
