import { expect, test, type Locator, type Page } from '@playwright/test'
import { arriver, remplirCaisse } from './entree'
import { ouvrirReglages } from './porte'

/**
 * Basile, un doigt à la fois : il touche deux fois sans le vouloir, à un peu plus d'une demi-seconde. Le jeu est en 3D,
 * sans carte graphique ici : ces parcours sont lents.
 */
test.describe.configure({ timeout: 120_000 })

const LENTS = 'tchoutchou-appuis-lents-v1'
const allumer = (page: Page) => page.addInitScript((cle) => localStorage.setItem(cle, 'oui'), LENTS)

/**
 * Deux appuis du doigt au même endroit, à `ecart` ms l'un de l'autre ; rend l'écart que la page a mesuré. L'instant
 * de chaque appui voyage avec lui, comme celui d'un vrai doigt : une page figée un moment (le jeu qui change de temps)
 * les reçoit en retard, mais à la bonne distance. `clics` : ceux que la page voit, un de plus par texte de case obéi.
 */
async function deuxFois(bouton: Locator, ecart = 600, clics = 2) {
  const page = bouton.page()
  await bouton.scrollIntoViewIfNeeded()
  const b = (await bouton.boundingBox())!
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2]
  await page.evaluate(() => {
    const instants: number[] = []
    Object.assign(window, { instants })
    window.addEventListener('click', (e) => instants.push(e.timeStamp), { capture: true })
  })
  const client = await page.context().newCDPSession(page)
  const appuyer = async (timestamp: number) => {
    if (test.info().project.name === 'telephone') {
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }], timestamp })
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: timestamp + 0.03 })
    } else for (const type of ['mousePressed', 'mouseReleased'] as const) await client.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, timestamp })
  }
  const depart = Date.now() / 1000
  await appuyer(depart)
  await appuyer(depart + ecart / 1000)
  const instants = () => page.evaluate(() => (window as unknown as { instants: number[] }).instants)
  await expect.poll(async () => (await instants()).length).toBe(clics)
  const vus = await instants()
  return vus.at(-1)! - vus[0]!
}
/** Un appui posé, une fois passé le délai du précédent. */
async function pose(bouton: Locator) {
  await bouton.page().waitForFunction(() => performance.now() - (window as unknown as { instants: number[] }).instants.at(-1)! >= 1250)
  await bouton.click()
}

test('« Appuis lents » se règle dans « Au calme », reste sur l’appareil, et s’éteint', async ({ page }) => {
  await page.goto('/')
  await ouvrirReglages(page)
  const reglage = page.getByRole('checkbox', { name: 'Appuis lents' })
  await expect(reglage).not.toBeChecked()
  await expect(reglage).toHaveAccessibleDescription(/un second appui au même endroit ne compte pas/)
  expect((await page.locator('label', { has: reglage }).boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await reglage.check()
  await page.reload()
  await ouvrirReglages(page)
  await expect(reglage).toBeChecked()
  await reglage.uncheck()
  expect(await page.evaluate((cle) => localStorage.getItem(cle), LENTS)).toBeNull()
})

for (const ecart of [400, 600])
  test(`les cases aussi : deux touchers à ${ecart} ms n’en font qu’un, même pour allumer « Appuis lents »`, async ({ page }) => {
    await page.goto('/')
    await ouvrirReglages(page)
    const lents = page.getByRole('checkbox', { name: 'Appuis lents' })
    expect(await deuxFois(lents, ecart)).toBeCloseTo(ecart, -2)
    await expect(lents).toBeChecked()
    // Sur le texte de la case : l'appui que l'étiquette transmet à sa case n'est pas un double.
    const fumee = page.getByRole('checkbox', { name: 'La locomotive à vapeur fume' })
    await expect(fumee).toBeChecked()
    await deuxFois(page.locator('label', { has: fumee }), ecart, 3)
    await expect(fumee).not.toBeChecked()
    await deuxFois(lents, ecart)
    await expect(lents).not.toBeChecked()
    expect(await page.evaluate((cle) => localStorage.getItem(cle), LENTS)).toBeNull()
  })

test('la copie de secours emporte « Appuis lents » : reprise, elle l’allume, et l’annuler l’éteint', async ({ page }) => {
  await page.goto('/')
  await ouvrirReglages(page)
  const reglage = page.getByRole('checkbox', { name: 'Appuis lents' })
  await reglage.check()
  const [fichier] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Enregistrer une copie' }).click()])
  const chemin = await fichier.path()
  await reglage.uncheck()
  await page.getByLabel('Fichier de copie').setInputFiles(chemin)
  await expect(page.getByRole('group', { name: 'Reprendre cette copie ?' })).toContainText('Elle allumera aussi « Appuis lents ».')
  await page.getByRole('button', { name: 'Remplacer par la copie' }).click()
  await expect(reglage).toBeChecked()
  await page.getByRole('button', { name: 'Annuler ce remplacement' }).click()
  await expect(reglage).not.toBeChecked()
})

test('un coffret touché deux fois ne s’ajoute qu’une ; les « + » comptent chaque appui ; vider la caisse attend un appui posé', async ({ page }) => {
  await allumer(page)
  await arriver(page)
  const courbes = page.getByLabel('Nombre de pièces : Grande courbe')
  const coffret = page.getByRole('button', { name: /Ajouter Lillabo 50/ })
  expect(await deuxFois(coffret)).toBeCloseTo(600, -2)
  await expect(courbes).toHaveValue('10')
  await pose(coffret)
  await expect(courbes).toHaveValue('20')
  const plus = page.getByRole('button', { name: 'Ajouter une pièce : Grande courbe' })
  await deuxFois(plus)
  await expect(courbes).toHaveValue('22')
  const vider = page.getByRole('button', { name: 'Vider la caisse', exact: true })
  expect(await deuxFois(vider)).toBeCloseTo(600, -2)
  const oui = page.getByRole('button', { name: 'Oui, vider la caisse' })
  await expect(oui).toBeVisible()
  await expect(courbes).toHaveValue('22')
  await pose(oui)
  await expect(courbes).toHaveValue('0')
})

test('au clavier, « Appuis lents » laisse passer deux Entrée, sauf pour confirmer', async ({ page }) => {
  await allumer(page)
  await arriver(page)
  const courbes = page.getByLabel('Nombre de pièces : Grande courbe')
  const coffret = page.getByRole('button', { name: /Ajouter Lillabo 50/ })
  await coffret.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(courbes).toHaveValue('20')
  await page.getByRole('button', { name: 'Vider la caisse', exact: true }).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Oui, vider la caisse' })).toBeVisible()
  await expect(courbes).toHaveValue('20')
})

async function ouvrirNiveau(page: Page, n: number) {
  await page.addInitScript(() => localStorage.setItem('tchoutchou-jeu-v1', JSON.stringify({ depart: 1, 'trois-gares': 1, colline: 1 })))
  await page.goto('/')
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await page.getByRole('button', { name: new RegExp(`^Niveau ${n},`) }).click()
  await expect.poll(() => page.locator('canvas.jeu-toile').evaluate((c) => (c as unknown as { sonde?: () => { images: number } }).sonde?.().images ?? 0), { timeout: 60_000 }).toBeGreaterThan(2)
}

test('dans le jeu, un double appui lent ne défait ni l’aiguillage, ni le son, ni le temps, ni la partie', async ({ page }) => {
  await allumer(page)
  await ouvrirNiveau(page, 4)
  const aiguillage = page.getByRole('group', { name: 'Aiguillages' }).getByRole('button').first()
  const nom = (await aiguillage.getAttribute('aria-label'))!
  expect(await deuxFois(aiguillage)).toBeCloseTo(600, -2)
  await expect(aiguillage).not.toHaveAttribute('aria-label', nom)
  await pose(aiguillage)
  await expect(aiguillage).toHaveAttribute('aria-label', nom)

  const son = page.getByRole('button', { name: 'Son', exact: true })
  expect(await deuxFois(son)).toBeCloseTo(600, -2)
  await expect(son).toHaveAttribute('aria-pressed', 'false')
  await pose(son)
  await expect(son).toHaveAttribute('aria-pressed', 'true')

  const temps = page.getByRole('button', { name: /^Changer le temps/ })
  await expect(temps).toHaveAccessibleName(/beau temps/i)
  expect(await deuxFois(temps)).toBeCloseTo(600, -2)
  await expect(temps).toHaveAccessibleName('Changer le temps (Soleil couchant)')

  const essai = await page.locator('canvas.jeu-toile').evaluate((c) => (c as unknown as { sonde: () => { images: number } }).sonde().images)
  const encore = page.getByRole('button', { name: 'Recommencer' })
  expect(await deuxFois(encore)).toBeCloseTo(600, -2)
  await expect(page.locator('.jeu-message')).toHaveText('Appuie encore pour tout recommencer.')
  await expect(encore).toHaveAttribute('data-arme', 'true')
  // La même partie continue : la scène n'est pas repartie de sa première image.
  expect(await page.locator('canvas.jeu-toile').evaluate((c) => (c as unknown as { sonde: () => { images: number } }).sonde().images)).toBeGreaterThanOrEqual(essai)
  await pose(encore)
  await expect(page.locator('.jeu-message')).not.toHaveText('Appuie encore pour tout recommencer.')
  await expect(encore).not.toHaveAttribute('data-arme')
})

test('dans le jeu, « Demi-tour » touché deux fois ne fait qu’un demi-tour', async ({ page }) => {
  await allumer(page)
  await ouvrirNiveau(page, 1)
  const chemin = () => page.locator('canvas.jeu-toile').evaluate((c) => JSON.stringify((c as unknown as { sonde: () => { rames: { chemin: unknown }[] } }).sonde().rames[0]!.chemin))
  const oeil = () => page.locator('canvas.jeu-toile').evaluate((c) => (c as unknown as { devant: () => Record<string, number | null> }).devant())
  const avant = [await chemin(), JSON.stringify(await oeil())].join()
  const demiTour = page.getByRole('button', { name: 'Changer de sens' })
  expect(await deuxFois(demiTour)).toBeCloseTo(600, -2)
  await expect(page.locator('.jeu-message')).toHaveText('Demi-tour ! Touche « Doucement ».')
  expect([await chemin(), JSON.stringify(await oeil())].join()).not.toBe(avant)
  await pose(demiTour)
  await expect.poll(async () => [await chemin(), JSON.stringify(await oeil())].join()).toBe(avant)
})

test('en relief, « Nuit » et « Son » touchés deux fois ne reviennent pas en arrière', async ({ page }) => {
  await allumer(page)
  await page.goto('/#circuit=GGGGGGGG&nom=Rond')
  await page.getByRole('button', { name: 'En relief' }).click()
  await expect(page.locator('.scene canvas')).toHaveAttribute('data-vitesse', /\d+/, { timeout: 30_000 })
  const nuit = page.getByRole('button', { name: 'Nuit', exact: true })
  await expect(nuit).toHaveAttribute('aria-pressed', 'false')
  expect(await deuxFois(nuit)).toBeCloseTo(600, -2)
  await expect(nuit).toHaveAttribute('aria-pressed', 'true')
  await pose(nuit)
  await expect(nuit).toHaveAttribute('aria-pressed', 'false')
  const son = page.getByRole('button', { name: 'Son', exact: true })
  await deuxFois(son)
  await expect(son).toHaveAttribute('aria-pressed', 'false')
})

test('dans l’atelier, un rail touché deux fois ne se pose qu’une ; le suivant, posé, compte', async ({ page }) => {
  await allumer(page)
  await arriver(page)
  await remplirCaisse(page)
  await page.getByRole('button', { name: 'Idées' }).click()
  await page.getByRole('button', { name: /Inventer/ }).first().click()
  const courbe = page.locator('.palette .geste').first()
  const reste = () => courbe.locator('.reste').textContent().then(Number)
  const depart = await reste()
  expect(await deuxFois(courbe)).toBeCloseTo(600, -2)
  await expect.poll(reste).toBe(depart - 1)
  await pose(courbe)
  await expect.poll(reste).toBe(depart - 2)
})

test('réglage éteint, rien ne change : deux appuis à 600 ms comptent tous les deux', async ({ page }) => {
  await arriver(page)
  const courbes = page.getByLabel('Nombre de pièces : Grande courbe')
  await deuxFois(page.getByRole('button', { name: /Ajouter Lillabo 50/ }))
  await expect(courbes).toHaveValue('20')
})
