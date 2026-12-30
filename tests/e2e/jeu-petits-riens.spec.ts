import { expect, test, type Page } from '@playwright/test'
import { ecrireMemoire } from './memoire'

/** Les petites gênes du jeu, une à une : le geste, puis ce que l'enfant voit. */
interface Etat {
  images: number
  temps: number
  ambiance: string
  vue: string
  devantOeil: number
  aiguilles: Record<string, number>
  aiguillages: Record<string, { x: number; y: number }>
}
const toile = (page: Page) => page.locator('canvas.jeu-toile')
const etat = (page: Page) => toile(page).evaluate((c) => (c as unknown as { sonde: () => unknown }).sonde()) as Promise<Etat>
const message = (page: Page) => page.locator('.jeu-message')
const JUSQU_AU_4 = { depart: 1, 'trois-gares': 1, colline: 1 }

/** Garde les phrases dites à voix haute au lieu de les dire. */
const ecouter = (page: Page) =>
  page.addInitScript(() => {
    const dits: string[] = []
    Object.assign(window, { dits })
    speechSynthesis.speak = (p) => void dits.push(p.text)
  })
const dits = (page: Page) => page.evaluate(() => (window as unknown as { dits: string[] }).dits)

async function ouvrirLeJeu(page: Page, etoiles: Record<string, number> = {}) {
  await page.goto('/')
  // Jeu resté ouvert : l'application recule l'historique au démarrage, et ce recul couperait le rechargement (issue 962).
  await page.waitForFunction(() => !(history.state as { tchou?: number } | null)?.tchou)
  await page.evaluate((e) => localStorage.setItem('tchoutchou-jeu-v1', JSON.stringify(e)), etoiles)
  await page.reload()
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Chef de gare' })).toBeVisible()
}

async function ouvrirNiveau(page: Page, n: number, etoiles: Record<string, number> = {}) {
  await ouvrirLeJeu(page, etoiles)
  await page.getByRole('button', { name: new RegExp(`^Niveau ${n},`) }).click()
  await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(2)
}

test('un aiguillage touché deux fois de suite ne revient pas à sa place, sur la table comme en bas ; au clavier, si', async ({ page }) => {
  await ouvrirNiveau(page, 4, JUSQU_AU_4)
  const voie = async () => (await etat(page)).aiguilles['p:avant']
  const bas = page.getByRole('button', { name: /^Aiguillage 1 :/ })
  await bas.dblclick({ delay: 20 })
  expect(await voie()).toBe(1)
  await page.waitForTimeout(800)
  await bas.click()
  expect(await voie()).toBe(0)
  await page.waitForTimeout(800)
  const point = (await etat(page)).aiguillages['p:avant']!
  const cadre = (await toile(page).boundingBox())!
  await page.mouse.dblclick(cadre.x + point.x, cadre.y + point.y)
  await expect.poll(voie).toBe(1)
  await page.waitForTimeout(300)
  expect(await voie()).toBe(1)
  await page.keyboard.press('1')
  await page.keyboard.press('1')
  await page.keyboard.press('1')
  expect(await voie()).toBe(0)
})

test('« Demi-tour » à l’arrêt ne dit pas que le train repart, et le klaxon se voit même sans son', async ({ page }) => {
  await ouvrirNiveau(page, 1)
  await page.getByRole('button', { name: 'Changer de sens' }).click()
  await expect(message(page)).toHaveText('Demi-tour ! Touche « Doucement ».')
  await page.getByRole('button', { name: 'Son', exact: true }).click()
  await page.keyboard.press('k')
  await expect(page.locator('.klaxon')).toHaveClass(/sonne/)
  await expect(page.locator('.klaxon')).not.toHaveClass(/sonne/)
  await expect(page.locator('.klaxon')).toHaveAttribute('title', 'Klaxon (touche K)')
})

test('le temps choisi se nomme, le brouillard a un dessin net, et « Recommencer » le garde même sans mémoire', async ({ page }) => {
  await page.addInitScript(() => {
    const ecrire = Storage.prototype.setItem
    Storage.prototype.setItem = function (cle, valeur) {
      if (cle === 'tchoutchou-jeu-ambiance') throw new DOMException('plein', 'QuotaExceededError')
      ecrire.call(this, cle, valeur)
    }
  })
  await ouvrirNiveau(page, 1)
  const temps = page.getByRole('button', { name: /^Changer le temps/ })
  for (const nom of ['Soleil couchant', 'Nuit', 'Pluie', 'Neige', 'Brouillard']) {
    await temps.click()
    await expect(message(page)).toHaveText(nom)
  }
  await expect(temps.locator('svg')).toBeVisible()
  await page.getByRole('button', { name: 'Recommencer' }).click()
  await page.getByRole('button', { name: 'Recommencer' }).click()
  await expect.poll(async () => (await etat(page)).images).toBeLessThan(30)
  await expect.poll(async () => (await etat(page)).ambiance).toBe('brouillard')
})

test('l’image perdue le dit, la partie attend, puis tout revient', async ({ page }) => {
  await ouvrirNiveau(page, 1)
  await page.getByRole('button', { name: 'Doucement' }).click()
  await expect.poll(async () => (await etat(page)).temps).toBeGreaterThan(0)
  await toile(page).evaluate((c: HTMLCanvasElement) => {
    const perte = (c.getContext('webgl2') as WebGL2RenderingContext).getExtension('WEBGL_lose_context')!
    Object.assign(window, { perte })
    perte.loseContext()
  })
  await expect(page.getByRole('alert')).toContainText('L’image s’est arrêtée')
  await expect(toile(page)).toBeHidden()
  const { temps } = await etat(page)
  await page.waitForTimeout(500)
  expect((await etat(page)).temps).toBe(temps)
  await page.evaluate(() => (window as unknown as { perte: WEBGL_lose_context }).perte.restoreContext())
  await expect(page.getByRole('alert')).toBeHidden()
  await expect.poll(async () => (await etat(page)).temps).toBeGreaterThan(temps)
})

test('dans un niveau, après « Demi-tour », la cabine regarde la voie et non l’intérieur du train', async ({ page }) => {
  await ouvrirNiveau(page, 1)
  await page.getByRole('button', { name: 'Changer de sens' }).click()
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: /Changer de vue/ }).click()
  await expect.poll(async () => (await etat(page)).vue).toBe('cabine')
  const vu = (await etat(page)).images
  await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(vu + 2)
  // Sa propre locomotive, qui pousse derrière, ne prend rien de l'image.
  expect((await toile(page).evaluate((c) => (c as unknown as { scruter: () => { part: number } }).scruter())).part).toBeLessThan(0.05)
})

for (const [largeur, hauteur] of [[740, 360], [1280, 800]] as const) {
  test(`à ${largeur} × ${hauteur}, dans la cabine, la locomotive prend moins d’un tiers de l’image`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await ouvrirNiveau(page, 4, JUSQU_AU_4)
    for (let i = 0; i < 2; i++) await page.getByRole('button', { name: /Changer de vue/ }).click()
    const vu = (await etat(page)).images
    await expect.poll(async () => (await etat(page)).images).toBeGreaterThan(vu + 2)
    expect((await toile(page).evaluate((c) => (c as unknown as { scruter: () => { part: number } }).scruter())).part).toBeLessThan(1 / 3)
  })
}

test('toucher une table fermée répond : sur elle-même et à voix haute', async ({ page }) => {
  await ecouter(page)
  await ouvrirLeJeu(page, { depart: 2 })
  const ferme = page.getByRole('button', { name: /^Niveau 4, .*fermé/ })
  await ferme.click({ force: true })
  await expect(ferme.getByRole('alert')).toHaveText('D’abord le niveau 2 !')
  expect(await dits(page)).toContain('D’abord, réussis le niveau 2.')
  await expect(page.getByRole('heading', { name: 'Chef de gare' })).toBeVisible()
})

test('jeu libre : le circuit injouable se voit dans la liste, et dit pourquoi juste sous son bouton', async ({ page }) => {
  await ecouter(page)
  await page.goto('/')
  const boucle = (sens: number) => Array.from({ length: 6 }, () => ({ piece: 'courbe-grande', sens }))
  const droites = [{ piece: 'droite-longue' }, { piece: 'droite-longue' }]
  const huit = { id: 'huit', nom: 'Huit sans pont', elements: [...droites, ...boucle(1), ...droites, ...boucle(-1)] }
  const rond = { id: 'rond', nom: 'Petit rond', elements: Array.from({ length: 8 }, () => ({ piece: 'courbe-grande', sens: 1 })) }
  await ecrireMemoire(page, { favoris: [{ circuit: huit, ajoute: 1 }, { circuit: rond, ajoute: 2 }] })
  await page.reload()
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await expect(page.locator('.jeu-libres .injouable')).toHaveCount(1)
  const bouton = page.getByRole('button', { name: 'Huit sans pont, ne se joue pas' })
  await bouton.click()
  const [b, a] = [(await bouton.boundingBox())!, (await page.getByRole('alert').boundingBox())!]
  expect(a.y - (b.y + b.height)).toBeLessThan(20)
  expect(await dits(page)).toEqual(['Deux rails se croisent sans pont.'])
})

test('au clavier, le menu qui a défilé donne le focus au niveau à jouer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 })
  await ouvrirLeJeu(page, { ...JUSQU_AU_4, aiguillage: 1, 'wagon-oublie': 1 })
  await expect(page.getByRole('button', { name: /^Niveau 6,/ })).toBeFocused()
  await expect(page.getByRole('button', { name: /^Niveau 6,/ })).toBeInViewport()
})

test('au retour du jeu, la liste est où on l’avait laissée et le focus sur « Jouer »', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 568 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Idées', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Voir le train rouler/ }).first()).toBeAttached()
  await page.evaluate(() => window.scrollTo(0, 400))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
  const avant = await page.evaluate(() => window.scrollY)
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await page.getByRole('button', { name: 'Retour' }).click()
  await expect(page.getByRole('button', { name: 'Jouer', exact: true })).toBeFocused()
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - avant)).toBeLessThan(5)
})

test('au retour d’une partie pilotée depuis une fiche, le focus est sur « Piloter dans le jeu »', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /^Voir le train rouler/ }).first().click()
  await page.getByRole('button', { name: 'Piloter dans le jeu' }).click()
  await page.getByRole('button', { name: 'Retour', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Piloter dans le jeu' })).toBeFocused()
})

test('un lien de caisse reçu en jouant depuis « Mes rails » défilé montre sa question à l’écran', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Mes rails' }).click()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(400)
  await page.getByRole('button', { name: 'Jouer', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Chef de gare' })).toBeVisible()
  await page.evaluate(() => {
    window.location.hash = '#caisse=courbe-grande.12,droite-240.3'
  })
  const question = page.getByRole('group', { name: 'Remplacer la caisse par celle du lien ?' })
  await expect(question).toBeFocused()
  // Les veilles qui rendent une place durent un instant : la question reste à l'écran après elles.
  await page.waitForTimeout(500)
  await expect(question.getByRole('button', { name: 'Oui, remplacer' })).toBeInViewport({ ratio: 1 })
})

test('un lien de caisse ouvert pendant une partie se montre tout de suite', async ({ page }) => {
  await ouvrirNiveau(page, 1)
  await page.evaluate(() => {
    window.location.hash = '#caisse=abime'
  })
  await expect(toile(page)).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Mes rails' })).toBeVisible()
})
