import { arriver, recharger, remplirCaisse, deuxAppuis, arriverAvec } from './entree'
import { expect, test, type Locator, type Page } from '@playwright/test'

/** Ce que la vérification de « On l'a monté ! » a trouvé : chaque parcours a été vu rouge avant sa correction. */

const G = { piece: 'courbe-grande', sens: 1 }
const g = { piece: 'courbe-petite', sens: 1 }
const L = { piece: 'droite-longue' }
/** Hier à midi, heure de l'appareil : « il y a 24 heures » tombe avant-hier ou aujourd'hui les jours où l'heure change. */
const HIER = () => new Date(new Date().setDate(new Date().getDate() - 1)).setHours(12, 0, 0, 0)
const rond = (fois: number, dernier: number) => ({ circuit: { id: 'rond', nom: 'Rond', elements: Array(8).fill(G) }, ajoute: 1, monte: { dernier, fois } })
const seize = { circuit: { id: 'seize', nom: 'Seize petites', elements: Array(16).fill(g) }, ajoute: 2 }

async function remplir(page: Page) {
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
}

async function finirLeGuide(page: Page) {
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  for (let i = 0; i < 8; i++) {
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: 'Pièce posée' }).click()
  }
  // « On l'a monté ! » n'obéit pas dans la seconde qui suit la dernière pièce.
  await page.waitForTimeout(1100)
}

type FavoriLu = { circuit: { id: string }; monte?: { fois: number } }
const gardes = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.favoris as FavoriLu[])
const gros = (page: Page) => page.locator('.bouton.monte')
const drapeau = (page: Page) => page.getByRole('button', { name: 'On l’a monté !' })
const carte = (page: Page, nom: string) => page.locator('.idee').filter({ has: page.getByRole('heading', { name: nom, exact: true }) })
/** Un doigt ne demande pas si le bouton est actif : il tape là où il est. */
async function taper(page: Page, cible: Locator, fois = 1) {
  await cible.scrollIntoViewIfNeeded()
  const c = (await cible.boundingBox())!
  for (let i = 0; i < fois; i++) {
    await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2)
    await page.waitForTimeout(120)
  }
}
/** Se raviser, c'est un second geste : plus rapproché que 450 ms, l'application le prend pour un double appui. */
const unTemps = (page: Page) => page.waitForTimeout(500)
const bravo = (page: Page) => page.getByRole('status').filter({ hasText: 'Bravo, tu l’as monté !' })

test('un circuit reçu par lien puis monté est reconnu dans Idées : cœur enfoncé, jamais gardé deux fois', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await gros(page).click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.getByRole('button', { name: 'Mes rails' }).click()
  // Huit grandes courbes : le rond est le seul circuit possible. Un circuit monté est écarté des
  // idées tant qu'il reste autre chose à montrer ; ici il ne reste que lui, il revient donc.
  for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' }).click()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(1)
  const idee = carte(page, 'Le petit tour')
  await expect(idee.locator('.marque-monte')).toHaveText('Déjà monté')
  await expect(idee.locator('.coeur')).toHaveAttribute('aria-pressed', 'true')
  await expect(idee.locator('.coeur')).toHaveText('Ne plus garder')
  // Le cœur agit sur le circuit gardé, pas sur un double.
  await deuxAppuis(idee.locator('.coeur'))
  await expect(idee.locator('.coeur')).toHaveAttribute('aria-pressed', 'false')
  expect(await gardes(page)).toEqual([])
  // Et se raviser rend le circuit avec son histoire.
  await unTemps(page)
  await idee.locator('.coeur').click()
  await expect(idee.locator('.marque-monte')).toHaveText('Déjà monté')
  const f = await gardes(page)
  expect(f.map((x) => x.circuit.id)).toEqual(['partage-GGGGGGGG'])
  expect(f[0]?.monte?.fois).toBe(1)
})

test('un lien vers un circuit déjà gardé sous un autre nom ouvre une fiche au cœur enfoncé', async ({ page }) => {
  await arriverAvec(page, { favoris: [rond(2, HIER())] })
  // Le même rond, tournant dans l'autre sens.
  await page.goto('/#circuit=DDDDDDDD&nom=Cadeau')
  await recharger(page)
  await expect(page.getByRole('heading', { level: 1, name: 'Cadeau' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ne plus garder ce circuit' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.fiche .marque-monte')).toHaveText('Monté 2 fois, hier')
  // Le cœur défait et refait le circuit gardé : il revient sous son nom à lui, pas sous celui du lien.
  await deuxAppuis(page.getByRole('button', { name: 'Ne plus garder ce circuit' }))
  expect(await gardes(page)).toEqual([])
  await unTemps(page)
  await page.getByRole('button', { name: 'Garder ce circuit', exact: true }).click()
  expect((await gardes(page)).map((f) => [f.circuit.id, f.monte?.fois])).toEqual([['rond', 2]])
})

test('une fois monté, retoucher le gros bouton ne retire rien, ni vite ni lentement', async ({ page }) => {
  await arriver(page)
  await remplir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await gros(page).scrollIntoViewIfNeeded()
  const avant = await gros(page).boundingBox()
  await gros(page).click()
  await expect(bravo(page)).toBeVisible()
  // Rien ne bouge sous le doigt.
  expect(await gros(page).boundingBox()).toEqual(avant)
  // Léo retape, sept dixièmes de seconde plus tard, puis encore, deux fois de suite.
  for (const appui of [1, 2]) {
    await page.waitForTimeout(700)
    await taper(page, gros(page), appui)
    await expect(bravo(page)).toBeVisible()
    await expect(page.getByText('Tu as enlevé le drapeau.')).toHaveCount(0)
    expect((await gardes(page)).map((f) => f.monte?.fois)).toEqual([1])
  }
  // « Annuler » n'est pas lu avec le bravo : il est à côté du cadre annoncé.
  await expect(page.getByRole('status').getByRole('button')).toHaveCount(0)
  await expect(page.locator('.fete').getByRole('button', { name: 'Annuler' })).toBeVisible()
})

test('un circuit déjà monté : « Monté encore une fois » compte, « Enlever le drapeau » se rattrape', async ({ page }) => {
  await arriverAvec(page, { favoris: [rond(3, HIER())] })
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Rond' }).click()
  await expect(page.locator('.fiche .marque-monte')).toHaveText('Monté 3 fois, hier')
  await expect(gros(page)).toHaveText('Monté encore une fois')
  await gros(page).scrollIntoViewIfNeeded()
  const avant = await gros(page).boundingBox()
  await gros(page).click()
  await expect(bravo(page)).toBeVisible()
  expect((await gros(page).boundingBox())!.y).toBe(avant!.y)
  await page.waitForTimeout(700)
  await taper(page, gros(page))
  expect((await gardes(page)).map((f) => f.monte?.fois)).toEqual([4])
  await expect(page.locator('.fiche .marque-monte')).toHaveText('Monté 4 fois, aujourd’hui')

  // La fête ne suit pas d'un écran à l'autre.
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Rond' }).click()
  await expect(page.locator('.fiche h1')).toHaveText('Rond')
  await expect(bravo(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Annuler' })).toHaveCount(0)

  // Le retrait est un lien discret, et il se rattrape.
  const enlever = page.getByRole('button', { name: 'Enlever le drapeau' })
  await expect(enlever).toHaveClass(/discret/)
  await enlever.scrollIntoViewIfNeeded()
  const place = await gros(page).boundingBox()
  await enlever.click()
  // Le compte des fois part avec le drapeau : c'est dit (issue 222).
  await expect(page.getByRole('status').filter({ hasText: /Tu as enlevé le drapeau et ses\s4\smontages\./ })).toBeVisible()
  expect((await gros(page).boundingBox())!.y).toBe(place!.y)
  expect((await gardes(page)).map((f) => f.monte)).toEqual([undefined])
  await page.getByRole('button', { name: 'Annuler' }).click()
  expect((await gardes(page)).map((f) => f.monte?.fois)).toEqual([4])
  await expect(gros(page)).toHaveText('Monté encore une fois')
})

test('un circuit monté une seule fois : « Enlever le drapeau » ne parle pas de montages', async ({ page }) => {
  await arriverAvec(page, { favoris: [rond(1, HIER())] })
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Rond' }).click()
  await page.getByRole('button', { name: 'Enlever le drapeau' }).click()
  await expect(page.locator('.fete strong')).toHaveText('Tu as enlevé le drapeau.')
})

test('la fête s’efface quand on cesse de garder le circuit, et ne revient pas à la visite suivante', async ({ page }) => {
  await arriver(page)
  await remplir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await gros(page).click()
  await expect(bravo(page)).toBeVisible()
  await deuxAppuis(page.getByRole('button', { name: 'Ne plus garder ce circuit' }))
  await expect(bravo(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Annuler' })).toHaveCount(0)

  await gros(page).click()
  await expect(bravo(page)).toBeVisible()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Idées' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await expect(page.locator('.fiche h1')).toHaveText('Le petit tour')
  await expect(bravo(page)).toHaveCount(0)
})

test('« Ne plus garder » dans Mes circuits : la carte reste en place et « Garder » rend l’histoire', async ({ page }) => {
  await arriverAvec(page, { favoris: [seize, rond(7, HIER())] })
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(page.getByRole('heading', { name: 'À monter (1)' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Tes préférés (1)' })).toBeVisible()
  // Deux circuits de même nom se distinguent par leur taille au sol.
  await expect(carte(page, 'Rond').locator('.resume')).toContainText(/8\srails, \d+\s×\s\d+\scm/)
  await page.getByRole('button', { name: 'Ne plus garder le circuit Rond' }).scrollIntoViewIfNeeded()
  const place = await carte(page, 'Rond').boundingBox()
  await deuxAppuis(page.getByRole('button', { name: 'Ne plus garder le circuit Rond' }))
  expect((await gardes(page)).map((f) => f.circuit.id)).toEqual(['seize'])
  await expect(page.getByText('Aucun circuit monté pour l’instant')).toBeVisible()
  // La carte n'a pas bougé : un second appui retombe sur le même bouton, qui reprend le circuit.
  // Au pixel près : les titres du dessus se sont allongés, et le défilement qui compense s'arrondit.
  const apres = (await carte(page, 'Rond').boundingBox())!
  expect({ ...apres, y: 0 }).toEqual({ ...place!, y: 0 })
  expect(Math.abs(apres.y - place!.y)).toBeLessThan(1)
  const reprendre = page.getByRole('button', { name: 'Garder le circuit Rond', exact: true })
  await expect(reprendre).toHaveAttribute('aria-pressed', 'false')
  // Retiré, il pâlit : on voit qu'il partira. Repris, il retrouve ses couleurs.
  await expect(carte(page, 'Rond').locator('.apercu')).toHaveCSS('opacity', '0.55')
  await unTemps(page)
  await reprendre.click()
  await expect(carte(page, 'Rond').locator('.marque-monte')).toHaveText('Monté 7 fois, hier')
  await expect(carte(page, 'Rond').locator('.apercu')).toHaveCSS('opacity', '1')
  await expect(page.getByText('1 circuit monté sur 2')).toBeVisible()
  const f = await gardes(page)
  expect(f.map((x) => x.circuit.id)).toEqual(['seize', 'rond'])
  expect(f[1]?.monte?.fois).toBe(7)

  // Retiré pour de bon : en changeant d'onglet, la carte s'en va.
  await unTemps(page)
  await deuxAppuis(page.getByRole('button', { name: 'Ne plus garder le circuit Rond' }))
  await deuxAppuis(page.getByRole('button', { name: 'Ne plus garder le circuit Seize petites' }))
  await expect(page.locator('.idee')).toHaveCount(2)
  await page.getByRole('button', { name: 'Idées' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(page.getByText('Aucun circuit gardé pour l’instant')).toBeVisible()
})

test('« Ne plus garder » depuis la fiche se rattrape aussi, compte des fois compris', async ({ page }) => {
  await arriverAvec(page, { favoris: [rond(7, HIER())] })
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Rond' }).click()
  await deuxAppuis(page.getByRole('button', { name: 'Ne plus garder ce circuit' }))
  expect(await gardes(page)).toEqual([])
  await unTemps(page)
  await page.getByRole('button', { name: 'Garder ce circuit', exact: true }).click()
  expect((await gardes(page)).map((f) => f.monte?.fois)).toEqual([7])
  // Ou bien on le remonte : la huitième fois suit la septième.
  await unTemps(page)
  await deuxAppuis(page.getByRole('button', { name: 'Ne plus garder ce circuit' }))
  await gros(page).click()
  expect((await gardes(page)).map((f) => f.monte?.fois)).toEqual([8])
})

test('dans Idées, un circuit déjà monté passe après ceux qui restent à découvrir', async ({ page }) => {
  await arriver(page)
  await remplir(page)
  // Le lot ouvre par son grand circuit ; le petit tour vient juste après.
  await expect(page.locator('.idee h2').nth(1)).toHaveText('Le petit tour')
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await gros(page).click()
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(page.locator('.idee h2').last()).toHaveText('Le petit tour')
  await expect(page.locator('.idee').last().locator('.marque-monte')).toHaveText('Déjà monté')
  await expect(page.locator('.idee').first().locator('.marque-monte')).toHaveCount(0)
})

test('au bout du guide, un appui juste sous « On l’a monté ! » ne quitte pas le guide', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone', 'Un doigt ne se simule que sur l’écran tactile.')
  await arriver(page)
  await remplir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await finirLeGuide(page)
  const cadre = (await drapeau(page).boundingBox())!
  for (const dessous of [7, 11]) {
    await page.touchscreen.tap(cadre.x + cadre.width / 2, cadre.y + cadre.height + dessous)
    await page.waitForTimeout(600)
    await expect(page.getByRole('heading', { level: 1, name: 'On monte : Le petit tour' })).toBeVisible()
  }
  // Toute la largeur, avec la pause du petit train à côté : un petit doigt ne tombe pas dans le vide.
  const ecran = page.viewportSize()!.width
  expect(cadre.width).toBeGreaterThan(ecran * 0.7)
  const pause = (await page.locator('.monte-et-train .bouton-train').boundingBox())!
  expect(pause.x + pause.width - cadre.x).toBeGreaterThan(ecran * 0.8)
})

test('au bout du guide, après l’appui : la fête et la suite sont à l’écran, un seul train passe', async ({ page }) => {
  await arriver(page)
  await remplir(page)
  await page.getByRole('button', { name: 'Ouvrir le circuit Le petit tour' }).click()
  await finirLeGuide(page)
  const avant = (await drapeau(page).boundingBox())!
  // Deux appuis de suite : le second ne quitte pas le guide et ne compte pas double.
  await taper(page, drapeau(page), 2)
  await expect(bravo(page)).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Annuler' })).toBeInViewport({ ratio: 1 })
  // La suite vient sous le bouton touché, qui n'a pas bougé ; la sortie après elle.
  await expect(page.getByRole('heading', { name: 'Et maintenant ?' })).toBeInViewport({ ratio: 1 })
  expect(Math.abs((await drapeau(page).boundingBox())!.y - avant.y)).toBeLessThanOrEqual(1)
  const hauts = await page.locator('.actions.fin button').evaluateAll((b) => b.map((x) => x.textContent!.trim()))
  expect(hauts.slice(-4)).toEqual(['Donne-moi une mission', 'Ranger les pièces', 'Retour au circuit', 'Revenir d’une pièce'])
  await expect(page.getByRole('heading', { level: 1, name: 'On monte : Le petit tour' })).toBeVisible()
  // Un seul train : celui du plan, qui fait déjà son tour. La fête garde son drapeau, sans second convoi.
  await expect(page.locator('.tapis .train-plan').first()).toHaveAttribute('data-roule', 'oui')
  await expect(page.locator('.fete .fanion')).toBeVisible()
  await expect(page.locator('.fete .convoi .icone')).toHaveCount(0)
  await expect(page.locator('.defile')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /Circuit terminé/ })).toHaveCount(0)
  expect((await gardes(page)).map((f) => f.monte?.fois)).toEqual([1])
  // La fête est venue au-dessus du bouton : ce n'est pas « Annuler » qui arrive sous le doigt.
  const annuler = (await page.getByRole('button', { name: 'Annuler' }).boundingBox())!
  expect(annuler.y + annuler.height).toBeLessThanOrEqual((await drapeau(page).boundingBox())!.y)
  expect(annuler.y + annuler.height).toBeLessThanOrEqual(avant.y)
})

test('la boîte pleine le dit, au lieu de fêter un circuit qui ne sera pas gardé', async ({ page }) => {
  const plein = Array.from({ length: 200 }, (_, i) => ({ circuit: { id: `c${i}`, nom: `Circuit ${i}`, elements: [...Array(8).fill(G), ...Array(i + 1).fill(L)] }, ajoute: i }))
  await arriverAvec(page, { favoris: plein })
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await recharger(page)
  await gros(page).click()
  // Le parent range la boîte : c'est lui qu'on vouvoie.
  await expect(page.getByRole('status').filter({ hasText: 'La boîte est pleine : 200 circuits gardés. Enlevez-en un dans « Mes circuits »' })).toBeVisible()
  await expect(bravo(page)).toHaveCount(0)
  expect(await gardes(page)).toHaveLength(200)
  // « Garder ce circuit » le dit aussi, à lui seul : l'avis du premier appui est parti avec le rechargement.
  await recharger(page)
  await expect(page.getByRole('button', { name: 'Garder ce circuit', exact: true })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'La boîte est pleine' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Garder ce circuit', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'La boîte est pleine' })).toBeVisible()
  expect(await gardes(page)).toHaveLength(200)
  await recharger(page)
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(200)
})

test('sur la fiche, « On l’a monté ! » ne fait pas passer un second train tant que celui du plan roule', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await expect(page.locator('.train-plan').first()).toHaveAttribute('data-roule', 'oui')
  await drapeau(page).click()
  await expect(page.locator('.fete')).toContainText('Bravo')
  await expect(page.locator('.fete .convoi .icone')).toHaveCount(0)
  // Le petit train mis en pause pendant la fête ne fait pas surgir un convoi ni bouger le drapeau.
  await page.getByRole('button', { name: 'Arrêter le petit train' }).click()
  await expect(page.locator('.train-plan').first()).toHaveAttribute('data-roule', 'non')
  await expect(page.locator('.fete .convoi .icone')).toHaveCount(0)
})

test('sur la fiche, train du plan arrêté : le convoi de la fête passe', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.getByRole('button', { name: 'Arrêter le petit train' }).click()
  await drapeau(page).click()
  await expect(page.locator('.fete .convoi .icone')).toHaveCount(3)
})
