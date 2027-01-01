import { expect, test, type Locator, type Page } from '@playwright/test'
import { ecrireMemoire, semerAuPremierChargement } from './memoire'
import { passerLePlateau } from './entree'

const LILLABO_45 = { 'courbe-grande': 12, 'courbe-petite': 4, 'droite-longue': 6, 'droite-courte': 4, rampe: 2, pilier: 2, tunnel: 1, gare: 1, arbre: 4 }

/** Où est la locomotive du plan : la copie affichée, sous les ponts ou par-dessus. */
const locomotive = (dans: Locator) => dans.locator('.train-plan [data-voiture="locomotive"]:not([style*="none"])')
const position = (dans: Locator) => locomotive(dans).getAttribute('transform')
const memoire = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.dejaVus as string[]).length)

async function immobile(dans: Locator) {
  const avant = await position(dans)
  await dans.page().waitForTimeout(400)
  expect(await position(dans)).toBe(avant)
}

async function roule(dans: Locator) {
  const avant = await position(dans)
  await expect.poll(() => position(dans)).not.toBe(avant)
}

test('à la première visite, on arrive devant des circuits et un train qui roule, pas devant un formulaire', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
  await expect(page.locator('.idee')).toHaveCount(6)
  // La caisse est vide : on dit pour quel coffret ces circuits sont faits, et où dire ce qu'on a vraiment.
  await expect(page.locator('.chapo')).toContainText('coffret Lillabo 45 pièces, en attendant votre caisse')
  await expect(page.getByRole('button', { name: 'Remplir ma caisse' })).toBeVisible()
  // Le premier circuit est en vedette : un petit train y roule, et un bouton mène droit au relief.
  const vedette = page.locator('.idee').first()
  await expect(vedette).toHaveClass(/vedette/)
  await expect(page.locator('.idee.vedette')).toHaveCount(1)
  await expect(locomotive(vedette)).toHaveCount(1)
  await roule(vedette)
  // Sans défiler : le plan entier et le bouton sont sous les yeux, au-dessus du menu.
  const voir = vedette.getByRole('button', { name: /^Voir le train rouler/ })
  const bouton = (await voir.boundingBox())!
  const menu = (await page.locator('nav.train').boundingBox())!
  expect(bouton.y).toBeGreaterThan(0)
  expect(bouton.y + bouton.height).toBeLessThanOrEqual(menu.y)
  await voir.click()
  // La fiche s'ouvre en relief, train compris, sans passer par le plan.
  await expect(page.getByRole('button', { name: 'En relief' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.scene canvas')).toBeVisible()
  // Toucher le plan du premier circuit, la plus grosse cible de l'écran, mène au même endroit.
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.locator('.idee.vedette .apercu').click()
  await expect(page.getByRole('button', { name: 'En relief' })).toHaveAttribute('aria-pressed', 'true')
  // Toucher une autre carte aussi : un enfant n'a pas à chercher « En relief ».
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await page.locator('.idee').nth(1).locator('.apercu').click()
  await expect(page.getByRole('button', { name: 'En relief' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.scene canvas')).toBeVisible()
})

test('chaque carte a son train posé sur la voie, et un seul roule : celui du premier circuit', async ({ page }) => {
  await page.goto('/')
  const cartes = page.locator('.idee')
  await expect(cartes).toHaveCount(6)
  await roule(cartes.first())
  for (let i = 1; i < 6; i++) await expect(locomotive(cartes.nth(i)), `carte ${i + 1}`).toHaveCount(1)
  await expect(page.locator('.idee .train-plan[data-couche="bas"][data-roule="oui"]')).toHaveCount(1)
  // Posés, ils ne bougent pas, et n'ont pas de bouton pour les lancer.
  const places = () => page.locator('.idee:not(.vedette) .train-plan [data-voiture]').evaluateAll((vs) => vs.map((v) => v.getAttribute('transform')))
  const avant = await places()
  await page.waitForTimeout(400)
  expect(await places()).toEqual(avant)
  await expect(page.locator('.idee:not(.vedette) .bouton-train')).toHaveCount(0)
})

test.describe('avec « moins d’animations »', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  test('tous les trains des cartes attendent, posés sur la voie', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.idee')).toHaveCount(6)
    await expect(page.locator('.idee .train-plan[data-couche="bas"]')).toHaveCount(6)
    await expect(page.locator('.idee .train-plan[data-roule="oui"]')).toHaveCount(0)
    await immobile(page.locator('.idee').first())
  })
})

test('caisse remplie, sur un petit téléphone : le premier plan et son bouton rouge restent au-dessus du menu', async ({ page }) => {
  for (const [width, height] of [[360, 640], [390, 664]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await ecrireMemoire(page, { inventaire: { 'courbe-grande': 16, 'droite-longue': 10, 'droite-courte': 10 } })
    await page.reload()
    await expect(page.locator('.idee')).toHaveCount(6)
    await expect(page.getByRole('button', { name: 'Je veux…' })).toBeVisible()
    const bouton = (await page.locator('.voir-rouler').boundingBox())!
    const menu = (await page.locator('nav.train').boundingBox())!
    expect(bouton.y + bouton.height, `${width} × ${height}`).toBeLessThanOrEqual(menu.y)
    expect((await page.locator('.vedette .plan').boundingBox())!.height).toBeGreaterThan(150)
  }
})

test('le petit train du plan s’arrête et repart avec son bouton', async ({ page }) => {
  await page.goto('/')
  const vedette = page.locator('.idee').first()
  await roule(vedette)
  await vedette.getByRole('button', { name: 'Arrêter le petit train' }).click()
  await immobile(vedette)
  // Arrêter le train n'ouvre pas le circuit : on est toujours sur les idées.
  await expect(page.locator('.idee')).toHaveCount(6)
  await vedette.getByRole('button', { name: 'Faire rouler le petit train' }).click()
  await roule(vedette)
  // Sur la fiche aussi, le plan a son train et son bouton.
  await page.locator('.idee').nth(1).locator('.apercu').click()
  await page.getByRole('button', { name: 'Plan', exact: true }).click()
  const fiche = page.locator('.fiche')
  await roule(fiche)
  await fiche.getByRole('button', { name: 'Arrêter le petit train' }).click()
  await immobile(fiche)
  // Arrêté, il le reste : au retour sur les idées, puis à la visite suivante.
  await page.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(vedette.getByRole('button', { name: 'Faire rouler le petit train' })).toBeVisible()
  await immobile(vedette)
  await page.reload()
  await expect(vedette.getByRole('button', { name: 'Faire rouler le petit train' })).toBeVisible()
  await immobile(vedette)
})

test('le bouton rond ne se pose jamais sur le dessin, et le train se voit même sur un très grand circuit', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: { 'courbe-grande': 128, 'courbe-petite': 80, 'droite-longue': 80, 'droite-courte': 80, rampe: 16, pilier: 16 } })
  await page.goto('/')
  const vedette = page.locator('.idee.vedette')
  await expect(locomotive(vedette)).toHaveCount(1)
  const boite = async (l: Locator) => (await l.boundingBox())!
  const plan = await boite(vedette.locator('svg.plan'))
  for (const nom of ['Arrêter le petit train', 'Voir le train rouler']) {
    const b = await boite(vedette.getByRole('button', { name: new RegExp(`^${nom}`) }))
    const dehors = b.y >= plan.y + plan.height || b.x >= plan.x + plan.width
    expect(dehors, `${nom} hors du plan`).toBe(true)
    // Des cibles pour de petites mains.
    expect(Math.min(b.width, b.height), nom).toBeGreaterThanOrEqual(60)
  }
  // À l'échelle d'un circuit de plusieurs mètres, la locomotive ferait trois pixels de large.
  const loco = await boite(locomotive(vedette))
  expect(Math.max(loco.width, loco.height)).toBeGreaterThanOrEqual(18)
  expect(Math.min(loco.width, loco.height)).toBeGreaterThanOrEqual(9)
})

test('rouvrir l’application remontre les mêmes idées, tout de suite, sans en consommer d’autres', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: LILLABO_45 })
  // On compte les calculs lancés à chaque chargement.
  await page.addInitScript(() => {
    const Vrai = window.Worker
    const w = window as unknown as { ouvriers: number }
    w.ouvriers = 0
    window.Worker = class extends Vrai {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options)
        w.ouvriers++
      }
    }
  })
  await page.goto('/')
  const cartes = () => page.locator('.idee').evaluateAll((l) => l.map((e) => e.getAttribute('data-signature')))
  await expect(page.locator('.idee')).toHaveCount(6)
  expect(await page.evaluate(() => (window as unknown as { ouvriers: number }).ouvriers)).toBe(1)
  const premier = await cartes()
  const noms = await page.locator('.idee h2').allTextContents()
  expect(await memoire(page)).toBe(6)
  for (let visite = 0; visite < 3; visite++) {
    await page.reload()
    await expect(page.locator('.idee')).toHaveCount(6)
    // Le lot est repris tel quel : aucun calcul n'a été lancé pour le retrouver.
    expect(await page.evaluate(() => (window as unknown as { ouvriers: number }).ouvriers)).toBe(0)
    expect(await cartes()).toEqual(premier)
    expect(await page.locator('.idee h2').allTextContents()).toEqual(noms)
  }
  await expect(page.locator('.idee .marque')).toHaveCount(0)
  expect(await memoire(page)).toBe(6)
  // Le petit train roule sur le circuit retrouvé.
  await roule(page.locator('.idee.vedette'))
  await page.getByRole('button', { name: 'D’autres idées' }).click()
  await expect(page.locator('.idee[data-signature="' + premier[0] + '"]')).toHaveCount(0)
  await expect(page.locator('.idee')).toHaveCount(6)
  expect((await cartes()).filter((c) => premier.includes(c))).toEqual([])
})

test('un circuit qui ne se referme pas n’a pas de petit train', async ({ page }) => {
  await page.goto('/#circuit=CL&nom=Bout')
  await expect(page.locator('.fiche svg.plan')).toBeVisible()
  await expect(page.locator('.train-plan')).toHaveCount(0)
  await expect(page.locator('.bouton-train')).toHaveCount(0)
})

test('si l’appareil demande moins d’animations, le train attend qu’on le lance', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const vedette = page.locator('.idee').first()
  await expect(locomotive(vedette)).toHaveCount(1)
  await expect(vedette.getByRole('button', { name: 'Faire rouler le petit train' })).toBeVisible()
  await immobile(vedette)
  await vedette.getByRole('button', { name: 'Faire rouler le petit train' }).click()
  await roule(vedette)
})

test('les idées du coffret d’essai ne passent pas pour « déjà vues » quand la vraie caisse arrive', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.idee')).toHaveCount(6)
  expect(await memoire(page)).toBe(0)
  // Caisse vide aussi, « D'autres idées » tient parole : du nouveau d'abord. Un vrai coffret de 45 pièces ne donne
  // qu'une quinzaine de circuits : ceux qui complètent le lot sont marqués « Déjà vu ».
  const cartes = () => page.locator('.idee').evaluateAll((l) => l.map((e) => e.getAttribute('data-signature')))
  const premier = await cartes()
  await page.getByRole('button', { name: 'D’autres idées' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  const deuxieme = await cartes()
  expect(deuxieme.filter((c) => !premier.includes(c)).length).toBeGreaterThanOrEqual(3)
  const marquees = await page.locator('.idee', { has: page.locator('.marque', { hasText: 'Déjà vu' }) }).evaluateAll((l) => l.map((e) => e.getAttribute('data-signature')))
  expect(marquees).toEqual(deuxieme.filter((c) => premier.includes(c)))
  expect(await memoire(page)).toBe(0)
  await page.getByRole('button', { name: 'Remplir ma caisse' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mes rails' })).toBeVisible()
  await page.getByRole('button', { name: /Ajouter Lillabo 45/ }).click()
  await page.getByRole('button', { name: 'Chercher des circuits' }).click()
  await expect(page.locator('.idee')).toHaveCount(6)
  // La vraie caisse : on ne parle plus de coffret d'essai, rien n'est marqué « Déjà vu », et ce lot-ci est retenu.
  await expect(page.locator('.chapo')).toContainText('18 rails de votre caisse')
  await expect(page.getByRole('button', { name: 'Remplir ma caisse' })).toHaveCount(0)
  await expect(page.locator('.idee .marque')).toHaveCount(0)
  expect(await memoire(page)).toBe(6)
})

test('un Y seul ne compte pas parmi les rails des idées', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: { ...LILLABO_45, 'aiguillage-y': 1 } })
  await page.goto('/')
  await expect(page.locator('.chapo')).toContainText('28 rails de votre caisse')
  await expect(page.locator('.idee')).toHaveCount(6)
  for (const resume of await page.locator('.idee .mesures-idee').allTextContents()) expect(resume).toMatch(/^\d+\srails sur 28/)
})

test('une famille qui revient retrouve ses idées, faites avec sa caisse', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: LILLABO_45 })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Idées de circuits' })).toBeVisible()
  await expect(page.locator('.chapo')).toContainText('28 rails de votre caisse')
  await expect(page.locator('.idee')).toHaveCount(6)
  await expect(page.getByRole('button', { name: 'Idées', exact: true })).toHaveAttribute('aria-current', 'page')
})

test('une caisse qui n’a que des arbres : on le dit, et les circuits d’essai sont là', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: { arbre: 3 } })
  await page.goto('/')
  await expect(page.locator('.chapo')).toContainText('en attendant les rails de votre caisse')
  await expect(page.locator('.idee')).toHaveCount(6)
  // La fiche d'un circuit d'essai n'accuse pas la caisse : « il manque des pièces » ne se dit que pour une caisse avec des rails.
  await page.locator('.idee').nth(1).locator('.apercu').click()
  await expect(page.getByRole('heading', { name: 'Les pièces à sortir' })).toBeVisible()
  await expect(page.getByText('Il manque des pièces dans la caisse')).toHaveCount(0)
})

test('sur un circuit à pont, chaque véhicule est dessiné une seule fois, et le train au sol passe sous le pont', async ({ page }) => {
  await page.goto('/#circuit=MCCNDDCDDCDDLLCCGGCGGCGG&nom=Le%20huit%20de%20Tom')
  const tapis = page.locator('.fiche .tapis').first()
  await expect(tapis.locator('.train-plan')).toHaveCount(2)
  await expect(tapis.locator('.train-plan [data-voiture]:not([style*="none"])')).toHaveCount(3)
  // Dans le dessin, la couche basse du train vient après toutes les pièces au sol et avant la première rampe.
  const ordre = await tapis.locator('svg.plan').evaluate((svg) =>
    [...svg.children].map((g) => (g.matches('[data-appui]') ? 'appui' : g.matches('.train-plan') ? `train-${g.getAttribute('data-couche')}` : g.querySelector('path[d^="M-9 -13"]') ? 'rampe' : g.tagName === 'g' ? 'rail' : 'autre')),
  )
  const bas = ordre.indexOf('train-bas')
  expect(bas).toBeGreaterThan(0)
  expect(ordre.indexOf('rampe')).toBeGreaterThan(bas)
  expect(ordre.slice(0, bas)).not.toContain('rampe')
  expect(ordre.at(-1)).toBe('train-haut')
  // Les vingt rails du sol sont tous sous le train au sol : il ne se glisse pas dessous. Après lui, seul le pont.
  expect(ordre.slice(0, bas).filter((x) => x === 'rail')).toHaveLength(20)
  // Au départ la locomotive est au pied de la rampe : elle roule déjà dessus, la rampe ne la cache pas. Revenue au sol, elle passe dans la couche du dessous.
  const couche = () => tapis.locator('.train-plan:has([data-voiture="locomotive"]:not([style*="none"]))').getAttribute('data-couche')
  expect(await couche()).toBe('haut')
  await expect.poll(couche, { timeout: 15_000 }).toBe('bas')
  await expect(tapis.locator('.train-plan [data-voiture]:not([style*="none"])')).toHaveCount(3)
})

test('le huit de la boîte : le tunnel porte le pont, la légende et la liste le disent, sans parler de pilier', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: { 'courbe-grande': 12, 'droite-longue': 2, rampe: 2, tunnel: 1 } })
  await page.goto('/')
  const papillon = page.locator('.idee[data-famille="papillon"]')
  await expect(papillon).toHaveCount(1)
  await expect(papillon).toContainText('16 rails sur 16 et 1 tunnel')
  await papillon.locator('.apercu').click()
  await page.getByRole('button', { name: 'Plan', exact: true }).click()
  await expect(page.locator('.fiche .tapis').first().locator('[data-appui="tunnel"]')).toHaveCount(1)
  const legende = page.getByLabel('Code couleur des hauteurs')
  await expect(legende).toContainText('Tunnel, sous le pont')
  await expect(legende).not.toContainText('Pilier')
  await expect(page.locator('.liste-pieces').first()).toContainText('Tunnel (sous le pont)')
  // Le seul tunnel de la caisse est pris : rien à poser par-dessus une droite.
  await expect(page.getByText('toit violet')).toHaveCount(0)
})

test('un pont sans croisement, sans pilier dans la caisse : plan, légende et guide disent le tunnel, comme la liste', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: { 'courbe-grande': 12, 'droite-longue': 2, rampe: 2, tunnel: 1 } })
  await page.goto('/#circuit=LLGGGGMNGGGG&nom=Colline')
  await expect(page.locator('.liste-pieces').first()).toContainText('Tunnel (sous le pont)')
  await expect(page.locator('.fiche .tapis').first().locator('[data-appui="tunnel"]')).toHaveCount(1)
  await expect(page.getByLabel('Code couleur des hauteurs')).not.toContainText('Pilier')
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  // Pâle tant que le guide n'y est pas : il a son étape, la septième, juste avant la rampe qui monte.
  const appui = page.locator('svg.plan [data-appui="tunnel"]')
  await expect(appui).toHaveAttribute('opacity', '0.25')
  for (let i = 0; i < 6; i++) {
    await expect(async () => {
      // Le guide ignore deux appuis trop rapprochés : on tape au rythme d'une main.
      await page.getByRole('button', { name: 'Pièce posée' }).click()
      await expect(page.getByText(`Pièce ${i + 2} sur 13`)).toBeVisible({ timeout: 300 })
    }).toPass()
  }
  await expect(page.locator('.consigne')).toHaveText('Le tunnel : le rail suivant ira dessus.')
  await expect(appui).toHaveAttribute('opacity', '1')
  // Et en image, seul, pour qui ne lit pas encore.
  await expect(page.locator('.etape .picto')).toHaveCount(1)
})

test('le petit train ne gêne ni le guide de montage ni la page imprimée', async ({ page }) => {
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await expect(page.locator('.fiche .train-plan').first()).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.train-plan [data-voiture]:visible')).toHaveCount(0)
  await expect(page.locator('.bouton-train')).toBeHidden()
  await page.emulateMedia({ media: 'screen' })
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  await expect(page.locator('svg.plan')).toBeVisible()
  await expect(page.locator('.train-plan')).toHaveCount(0)
})

test('sans pièce dessinée, « Dessiner ma pièce » suit le premier circuit, sans se glisser avant le train', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: LILLABO_45 })
  await page.goto('/')
  await expect(page.locator('.idee')).toHaveCount(6)
  const vedette = (await page.locator('.idee.vedette').boundingBox())!
  const suivante = (await page.locator('.idee').nth(1).boundingBox())!
  const b = (await page.getByRole('button', { name: 'Dessiner ma pièce' }).boundingBox())!
  expect(b.y).toBeGreaterThanOrEqual(vedette.y + vedette.height)
  expect(b.y + b.height).toBeLessThanOrEqual(suivante.y)
  await expect(page.getByRole('button', { name: 'Dessiner ma pièce' })).toHaveCount(1)
  await page.getByRole('button', { name: 'Dessiner ma pièce' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ma pièce' })).toBeVisible()
})

test('une pièce déjà dessinée est rappelée en tête, avant les idées', async ({ page }) => {
  await semerAuPremierChargement(page, { inventaire: LILLABO_45, piece: { largeur: 3000, profondeur: 4000, meubles: [] } })
  await page.goto('/')
  await expect(page.locator('.idee').first()).toBeVisible()
  const rappel = (await page.locator('.bloc-piece').boundingBox())!
  const premiere = (await page.locator('.idee').first().boundingBox())!
  expect(rappel.y + rappel.height).toBeLessThanOrEqual(premiere.y)
  await expect(page.locator('.bloc-piece')).toContainText('Ma pièce')
  await expect(page.getByRole('button', { name: 'Modifier ma pièce' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Dessiner ma pièce' })).toHaveCount(0)
})

test('« Mes circuits » vide tutoie, comme les boutons en dessous (issue 452)', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await expect(page.locator('.avis')).toHaveText(/Aucun circuit gardé pour l’instant\. Touche «\sGarder\s» sur un circuit qui te plaît, ou invente le tien\./)
})

for (const [appui, caisse] of [['1 pilier', { pilier: 1 }], ['1 tunnel', { tunnel: 1 }]] as const) {
  test(`« Mes circuits » : la carte compte les mêmes pièces que la fiche (${appui})`, async ({ page }) => {
    await semerAuPremierChargement(page, { inventaire: { 'courbe-grande': 12, 'droite-longue': 2, rampe: 2, ...caisse } })
    await page.goto('/#circuit=LLGGGGMNGGGG&nom=Colline')
    const fiche = page.locator('.fiche .chapo')
    await expect(fiche).toContainText(`12\u00a0rails et ${appui.replace(' ', '\u00a0')}`)
    const dit = (await fiche.textContent())!.replace(' au sol.', '')
    await page.getByRole('button', { name: 'Retour aux circuits' }).click()
    await expect(page.locator('.idee .resume p').first()).toHaveText(dit)
  })
}

test('à 390 px, la locomotive posée sur une petite carte se voit, et la carte dit qu’elle ouvre le relief (issue 1075)', async ({ page }, info) => {
  test.skip(info.project.name !== 'telephone')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const cartes = page.locator('.idee:not(.vedette)')
  await expect(cartes.first()).toBeVisible()
  await expect(cartes).toHaveCount(5)
  for (let i = 0; i < 5; i++) {
    const loco = (await cartes.nth(i).locator('.train-plan [data-voiture="locomotive"]:not([style*="none"])').boundingBox())!
    // La longueur se lit dans la diagonale, quelle que soit la voie où elle attend.
    expect(Math.hypot(loco.width, loco.height), `carte ${i + 1}`).toBeGreaterThanOrEqual(24)
    await expect(cartes.nth(i).locator('.apercu')).toHaveAccessibleDescription('Le montre en relief.')
  }
})
