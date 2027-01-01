import { expect, test, type Page } from '@playwright/test'
import { passerLePlateau } from './entree'

/** « On arrête » : le train finit son tour et rentre au dépôt, la lumière baisse, une seule phrase (issue 38). */

const ROND = '/#circuit=GGGGGGGG&nom=Rond'
const PHRASE = 'À toi de jouer avec tes rails'

async function simuler(page: Page) {
  await page.addInitScript(() => {
    const dites: string[] = []
    const synthese = {
      getVoices: () => [{ lang: 'fr-FR', name: 'Voix', localService: true, default: true }],
      speak: (u: { text: string }) => dites.push(u.text),
      cancel: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      onvoiceschanged: null,
    }
    Object.defineProperty(window, 'speechSynthesis', { value: synthese, configurable: true })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class { constructor(public text: string) {} }, configurable: true })
    Object.assign(window, { dites })
  })
}
const dites = (page: Page) => page.evaluate(() => (window as unknown as { dites: string[] }).dites)

async function tientALEcran(page: Page, nomDuFichier: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
  await expect(page.getByRole('heading', { level: 1, name: PHRASE })).toBeInViewport({ ratio: 1 })
  const ecouter = page.getByRole('button', { name: 'Écouter' })
  await expect(ecouter).toBeInViewport({ ratio: 1 })
  expect((await ecouter.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  // La lumière a fini de baisser, le train est dans le hangar.
  await page.waitForTimeout(2200)
  await page.screenshot({ path: nomDuFichier })
}

for (const [nom, width, height] of [['320', 320, 568], ['couche', 568, 320]] as const) {
  test(`depuis la fiche : le train fait son tour, rentre, et la phrase est dite après un toucher (${nom})`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await simuler(page)
    await page.goto(ROND)
    const arret = page.getByRole('button', { name: 'On arrête' })
    expect((await arret.boundingBox())!.height).toBeGreaterThanOrEqual(60)
    await arret.click()
    await expect(page.locator('.depot .train-plan[data-roule="oui"]').first()).toBeAttached()
    // Pas de phrase tant que le train n'a pas fini son tour.
    await expect(page.getByRole('heading', { name: PHRASE })).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 1, name: PHRASE })).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('.depot .hangar')).toBeVisible()
    await expect(page.locator('.depot[data-nuit]')).toHaveCount(1)
    expect(await dites(page)).toEqual([])
    await tientALEcran(page, info.outputPath(`depot-${nom}.png`))
    await page.getByRole('button', { name: 'Écouter' }).click()
    expect(await dites(page)).toEqual([`${PHRASE}.`])
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    await page.evaluate(() => window.scrollTo(0, 0))
    await tientALEcran(page, info.outputPath(`depot-${nom}-texte-double.png`))
    await page.getByRole('button', { name: 'Retour au circuit' }).click()
    await expect(page.getByRole('button', { name: 'Monter ce circuit' })).toBeVisible()
  })
}

test('l’activité d’après, choisie au plateau, est rappelée à la fin du guide, et rien ne s’enchaîne', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await simuler(page)
  await page.goto(ROND)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  const volet = page.getByText('Choisir l’activité d’après')
  expect((await volet.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  await volet.click()
  const champ = page.getByLabel('Après, on fait quoi ?')
  expect((await champ.boundingBox())!.height).toBeGreaterThanOrEqual(60)
  await champ.fill('  le bain ')
  await passerLePlateau(page)
  for (let i = 0; i < 8; i++) {
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: 'Pièce posée' }).click()
  }
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: 'On arrête' }).click()
  // Moins d'animations : le train est déjà rentré.
  await expect(page.getByRole('heading', { level: 1, name: PHRASE })).toBeVisible()
  await expect(page.locator('.depot .train-plan')).toHaveCount(0)
  await expect(page.locator('.depot .apres')).toHaveText('Après : le bain')
  await page.getByRole('button', { name: 'Écouter' }).click()
  expect((await dites(page)).at(-1)).toBe(`${PHRASE}. Après : le bain.`)
  await page.waitForTimeout(3000)
  await expect(page.getByRole('heading', { level: 1, name: PHRASE })).toBeVisible()
})

test('après « On l’a monté ! », « On arrête » est parmi les suites, une seule fois', async ({ page }) => {
  await page.goto(ROND)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  await passerLePlateau(page)
  for (let i = 0; i < 8; i++) {
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: 'Pièce posée' }).click()
  }
  await expect(page.getByRole('button', { name: 'On arrête' })).toHaveCount(1)
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: 'On l’a monté !' }).click()
  await expect(page.locator('.apres-montage').getByRole('button', { name: 'On arrête' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'On arrête' })).toHaveCount(1)
})

test('en relief aussi, « On arrête » est près du train, avant même « On l’a monté ! » (issue 1096)', async ({ page }) => {
  await page.goto(ROND)
  await page.getByRole('button', { name: 'En relief' }).click()
  const arret = page.getByRole('button', { name: 'On arrête' })
  await expect(arret).toHaveCount(1)
  await arret.click()
  await expect(page.locator('.depot')).toBeVisible()
})

test('le train entre au dépôt depuis où il roulait, sans revenir au départ (issue 1097)', async ({ page }) => {
  await page.goto(ROND)
  const loco = (ou: string) => page.locator(`${ou} .train-plan [data-voiture="locomotive"]`).first()
  const lieu = async (ou: string) => {
    const [, x, y] = /translate\((\S+) (\S+)\)/.exec((await loco(ou).getAttribute('transform'))!)!
    return { x: Number(x), y: Number(y) }
  }
  await loco('.fiche').waitFor()
  const depart = await lieu('.fiche')
  const loin = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
  // Un demi-tour environ : le plus loin possible du départ.
  await expect.poll(async () => loin(await lieu('.fiche'), depart), { intervals: [50] }).toBeGreaterThan(300)
  await page.getByRole('button', { name: 'On arrête' }).click()
  await loco('.depot').waitFor()
  expect(loin(await lieu('.depot'), depart)).toBeGreaterThan(150)
  // Il ne lui reste qu'une partie du tour (7,6 s en entier).
  const debut = Date.now()
  await expect(page.getByRole('heading', { level: 1, name: PHRASE })).toBeVisible({ timeout: 30_000 })
  expect(Date.now() - debut).toBeLessThan(6500)
})
