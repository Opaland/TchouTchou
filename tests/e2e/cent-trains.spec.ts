import { expect, test, type Page } from '@playwright/test'
import { arriver } from './entree'
import { champPorte } from './porte'
import { CODES } from '../../src/vues/codeAdulte'

/** Cent anciens constats bas (31/12) : trains, conduite, gares, sons, texte agrandi. */

// Le train doit avancer jusqu'à la gare, sur une machine sans carte graphique.
test.describe.configure({ timeout: 120_000 })

interface Sonde { vitesse: number; sonores: { quoi: string }[]; gare: { ecart: number } | null }
const sonde = (page: Page) => page.locator('canvas').evaluate((c) => (c as unknown as { sonde: () => Sonde }).sonde())
const preferer = (page: Page, prefs: object) => page.addInitScript((p) => localStorage.setItem('tchoutchou-train-v1', JSON.stringify(p)), prefs)
const mode = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true })

async function ouvrir(page: Page, vue: 'En relief' | 'Dans la locomotive', lettres = 'LGGGGLGGGG') {
  await page.goto(`/#circuit=${lettres}&nom=Essai`)
  await mode(page, vue).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', /\d/, { timeout: 30_000 })
}

/** Appuie sur « Arrêt » quand la locomotive a dépassé le milieu du quai d'autant : la page guette elle-même, image par image. */
async function arreterA(page: Page, de: number, a: number) {
  const arret = await page.getByRole('button', { name: 'Arrêter le train' }).elementHandle()
  await page.locator('canvas').evaluate(
    (c, [bouton, de, a]) =>
      new Promise<void>((fini) => {
        const guetter = () => {
          const { ecart } = (c as unknown as { sonde: () => { gare: { ecart: number } } }).sonde().gare
          if (ecart < de || ecart > a) return requestAnimationFrame(guetter)
          ;(bouton as HTMLElement).click()
          fini()
        }
        guetter()
      }),
    [arret, de, a] as const,
  )
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', '0', { timeout: 30_000 })
}

/** Les moteurs de son créés par la page, et leur état. */
const suivreLesSons = (page: Page) =>
  page.addInitScript(() => {
    const crees: AudioContext[] = []
    const Vrai = window.AudioContext
    window.AudioContext = class extends Vrai {
      constructor() {
        super()
        crees.push(this)
      }
    }
    Object.assign(window, { sons: () => crees.map((c) => c.state) })
  })
const quiJouent = (page: Page) => page.evaluate(() => (window as unknown as { sons: () => string[] }).sons().filter((s) => s !== 'closed').length)

for (const [panne, vue] of [['sans carte graphique', 'actuelle'], ['sans carte graphique', 'nouvelle'], ['la scène échoue après coup', 'actuelle']] as const) {
  test(`${panne}, vue ${vue} : aucun son ne tourne derrière « ne sait pas afficher la 3D » (issue 966)`, async ({ page }) => {
    await suivreLesSons(page)
    await page.addInitScript(([panne, vue]) => {
      if (vue === 'nouvelle') localStorage.setItem('tchoutchou-nouvelle-vue', 'oui')
      if (panne === 'sans carte graphique') {
        const origine = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
          return String(args[0]).startsWith('webgl') ? null : (origine as (...a: unknown[]) => unknown).apply(this, args)
        } as typeof origine
      } else {
        const Vrai = window.ResizeObserver
        window.ResizeObserver = class extends Vrai {
          observe(cible: Element, options?: ResizeObserverOptions) {
            if (cible instanceof HTMLCanvasElement) throw new Error('refusé')
            super.observe(cible, options)
          }
        }
      }
    }, [panne, vue] as const)
    await page.goto('/#circuit=LGGGGLGGGG&nom=Essai')
    await mode(page, 'En relief').click()
    if (vue === 'nouvelle') await mode(page, 'Nouvelle vue').click()
    await expect(page.getByText('ne sait pas afficher la 3D')).toBeVisible({ timeout: 30_000 })
    await expect.poll(() => quiJouent(page)).toBe(0)
  })
}

test('au poste de conduite, on freine aussi pendant le choix du train (issue 796)', async ({ page }) => {
  await preferer(page, { son: false, pupitre: true })
  await ouvrir(page, 'Dans la locomotive')
  await expect.poll(async () => (await sonde(page)).vitesse, { timeout: 30_000 }).toBeGreaterThan(30)
  await page.getByRole('button', { name: 'Changer de train' }).click()
  await expect(page.getByRole('group', { name: 'Choisir le train' })).toBeVisible()
  await page.getByRole('button', { name: 'Arrêter le train' }).click({ timeout: 8000 })
  await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', '0', { timeout: 30_000 })
  await page.getByRole('button', { name: 'Changer de train' }).click()
  await expect(page.getByRole('slider', { name: 'Manette du train' })).toHaveAttribute('aria-valuetext', 'Frein')
})

test('petit écran : quitter la locomotive rend la page où elle était, titre compris (issue 513)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await preferer(page, { son: false })
  for (const suite of ['Plan', 'En relief']) {
    await ouvrir(page, 'Dans la locomotive')
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(50)
    // Un appui par le programme : Playwright ferait défiler la page lui-même.
    await mode(page, suite).evaluate((b: HTMLElement) => b.click())
    await expect.poll(() => page.evaluate(() => scrollY), suite).toBe(0)
    await page.goto('about:blank')
  }
})

test('en plein écran, un bouton passe du relief à la locomotive et retour (issue 197)', async ({ page }) => {
  await preferer(page, { son: false })
  await ouvrir(page, 'En relief')
  await expect(page.getByRole('button', { name: 'Monter à bord' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Plein écran' }).click()
  await page.getByRole('button', { name: 'Monter à bord' }).click({ timeout: 8000 })
  await expect(page.locator('canvas')).toHaveAttribute('data-vue', 'locomotive')
  await expect(page.locator('.scene')).toHaveAttribute('data-plein', 'true')
  await page.getByRole('button', { name: 'Voir tout le circuit' }).click()
  await expect(page.locator('canvas')).toHaveAttribute('data-vue', 'ensemble')
  await expect(page.locator('.scene')).toHaveAttribute('data-plein', 'true')
})

test('« Gare » appuyé à quai : le train annonce son tour (issue 418)', async ({ page }) => {
  await preferer(page, { son: false })
  await ouvrir(page, 'En relief', 'GGGGGGGG')
  await arreterA(page, -110, -40)
  await expect(page.locator('.voyage')).toContainText('montent')
  await page.getByRole('button', { name: 'Aller à la gare' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'fait un tour, puis revient' })).toHaveCount(1)
  // Il part : ce tour-là n'est pas encore bouclé, l'écran ne doit pas l'annoncer (issue 1056).
  await expect(page.locator('.voyage')).toContainText('On y va !')
  await expect(page.locator('.voyage')).not.toContainText('Un tour !')
})

test('arrêté juste après le quai : « Trop loin ! », et « Gare » appelle le doigt (issue 375)', async ({ page }) => {
  await preferer(page, { son: false })
  await ouvrir(page, 'En relief', 'GGGGGGGG')
  const gare = page.getByRole('button', { name: 'Aller à la gare' })
  await arreterA(page, 300, 380)
  await expect(page.locator('.voyage')).toContainText('Trop loin !')
  await expect(gare).toHaveAttribute('data-appel', 'true')
  await gare.click()
  await expect(gare).not.toHaveAttribute('data-appel', 'true')
  await expect(page.locator('.voyage')).not.toContainText('Trop loin')
})

test('la légende explique les pièces de la maison, et le plan les nomme (issue 352)', async ({ page }) => {
  await page.goto('/#circuit=GGGGPKAGGGGC&nom=Maison')
  const legende = page.locator('.legende')
  for (const mot of ['Passage à niveau', 'Rail à clochette', 'Petit pont à arcs']) await expect(legende).toContainText(mot)
  await expect(page.getByRole('img', { name: 'Plan du circuit Maison, avec un passage à niveau, un rail à clochette et un petit pont à arcs' })).toBeVisible()
})

test.describe('texte à 200 %', () => {
  const agrandir = (page: Page) => page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  test('à 390 px, les cinq wagons du menu sont entiers, et il laisse la page se voir (issues 852 et 130)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await arriver(page)
    await agrandir(page)
    const menu = page.getByRole('navigation', { name: 'Menu principal' })
    await expect.poll(async () => (await menu.boundingBox())!.height).toBeLessThan(130)
    const boites = await menu.getByRole('button').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right] }))
    expect(boites).toHaveLength(5)
    expect(boites.filter(([g, d]) => g! < 0 || d! > 390)).toEqual([])
  })
  test('à 320 px, la porte de Réglages reste dans la largeur (issue 186)', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await arriver(page)
    await agrandir(page)
    await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: 'Réglages' }).click()
    await expect(champPorte(page)).toBeVisible()
    // Le plus long des nombres de la porte, quel que soit celui qu'elle a tiré.
    await page.locator('.porte .mot').evaluate((m) => (m.textContent = 'quatre-vingt-dix-sept'))
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  })
})

for (const [width, height] of [[844, 390], [640, 360]] as const)
  test(`téléphone couché, ${width} × ${height} : le petit train du plan roule à l’écran (issue 497)`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/#circuit=LGGGGLGGGG&nom=Essai')
    const rails = page.locator('.tapis svg').first()
    await expect(rails.locator('.train-plan').first()).toBeAttached()
    // Le bas de la voie, où le train part : l'image a une marge sous elle.
    const bas = await rails.locator('.train-plan').first().evaluate((e) => e.getBoundingClientRect().bottom)
    expect(bas).toBeLessThanOrEqual(height)
  })

test('un passage à niveau posé en décorant sonne en relief ; annulé, il n’y est plus (issue 626)', async ({ page }) => {
  for (const annule of [false, true]) {
    await page.goto('/#circuit=GGGGLLGGGGLL&nom=Ovale')
    await page.getByRole('button', { name: 'Décorer' }).click()
    const palette = page.getByRole('group', { name: 'Décors à poser' })
    await palette.getByRole('button', { name: 'Passage', exact: true }).click()
    const c = (await page.locator('.decorer .plan').boundingBox())!
    await page.mouse.click(c.x + c.width * 0.7, c.y + c.height / 2)
    await expect(page.locator('.decorer .plan [data-habit="passage"]')).toHaveCount(1)
    if (annule) await palette.getByRole('button', { name: 'Annuler', exact: true }).click()
    await palette.getByRole('button', { name: 'Fini', exact: true }).click()
    await mode(page, 'En relief').click()
    await expect(page.locator('canvas')).toHaveAttribute('data-vitesse', /\d/, { timeout: 30_000 })
    expect((await sonde(page)).sonores.map((s) => s.quoi)).toEqual(annule ? [] : ['passage'])
    if (!annule) {
      await mode(page, 'Rouler vite').click()
      const sonnettes = () => page.locator('canvas').evaluate((c) => (c as unknown as { sondeSon: () => { sonnettes: number } | null }).sondeSon()?.sonnettes ?? 0)
      await expect.poll(sonnettes, { timeout: 60_000 }).toBeGreaterThan(0)
    }
    await page.evaluate(() => localStorage.clear())
    await page.goto('about:blank')
  }
})

test('comptage par photo : « Arrêter » avant le texte d’attente, Échap referme la question, la liste a un contour', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 400 })
  await page.addInitScript(() => localStorage.setItem('tchoutchou-cle', 'sk-ant-essai-0123456789-abcdefghijklmnop'))
  // L'API ne répond pas : l'attente reste à l'écran, et rien ne sort de la machine.
  await page.route('https://api.anthropic.com/**', () => {})
  await arriver(page)
  await page.getByRole('button', { name: 'Compter avec des photos' }).click()
  const buffer = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
  await page.getByLabel('Choisir des photos').setInputFiles(['a.png', 'b.png'].map((name) => ({ name, mimeType: 'image/png', buffer })))
  const retirer = page.getByRole('button', { name: 'Retirer la photo 2' })
  await retirer.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.photos')).toBeFocused()
  expect(await page.locator('.photos').evaluate((e) => getComputedStyle(e).outlineStyle)).not.toBe('none')

  const envoyer = page.getByRole('button', { name: 'Envoyer et compter' })
  await envoyer.click()
  await expect(envoyer).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(envoyer).toBeFocused()

  await envoyer.click()
  const ecrit = await page.locator('.envoi .mot').textContent()
  await page.getByLabel(/tapez en chiffres/).pressSequentially(String(CODES.find(([lettres]) => lettres === ecrit)![1]))
  await page.getByRole('button', { name: 'Oui, envoyer et payer' }).click()
  const arreter = (await page.getByRole('button', { name: 'Arrêter', exact: true }).boundingBox())!
  const menu = (await page.locator('.train').boundingBox())!
  expect(arreter.y + arreter.height).toBeLessThanOrEqual(menu.y)
})
