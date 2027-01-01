import { expect, test, type Page } from '@playwright/test'
import { arriverAvec } from './entree'
import { ouvrirReglages } from './porte'

/** Un déroulé toujours pareil (issue 86) : sortir, construire, rouler, ranger, toujours au même endroit. */

const ROND = '/#circuit=GGGGGGGG&nom=Rond'
const etapes = (page: Page) => page.getByRole('list', { name: 'Les quatre étapes' })
const enCours = (page: Page) => etapes(page).locator('[aria-current="step"]')

async function aSaPlace(page: Page, etape: string) {
  await expect(etapes(page).getByRole('listitem')).toHaveText(['Sortir', 'Construire', 'Rouler', 'Ranger'])
  await expect(enCours(page)).toHaveText(etape)
  await expect(etapes(page)).toBeInViewport({ ratio: 1 })
  for (const picto of await etapes(page).locator('svg').all()) await expect(picto).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
}

for (const [nom, width, height] of [['320', 320, 568], ['couche', 700, 390]] as const) {
  test(`du plateau au rangement, les quatre étapes sont là et celle en cours est marquée (${nom})`, async ({ page }, info) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width, height })
    await page.goto(ROND)
    await page.getByRole('button', { name: 'Monter ce circuit' }).click()
    await aSaPlace(page, 'Sortir')
    await page.screenshot({ path: info.outputPath(`deroule-sortir-${nom}.png`) })
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    await page.screenshot({ path: info.outputPath(`deroule-sortir-${nom}-texte-double.png`) })
    await aSaPlace(page, 'Sortir')
    await page.addStyleTag({ content: 'html { font-size: 100% !important }' })
    await page.getByRole('button', { name: 'Mon plateau est prêt' }).click()
    await aSaPlace(page, 'Construire')
    await page.screenshot({ path: info.outputPath(`deroule-construire-${nom}.png`) })
    for (let i = 1; i <= 8; i++) {
      await expect(page.locator('.rang')).toHaveText(`Pièce ${i} sur 8`)
      await page.waitForTimeout(1100)
      await page.getByRole('button', { name: 'Pièce posée' }).click()
    }
    // À la fin du guide, la page descend jusqu'à « On l'a monté ! » : le déroulé, lui, reste à l'écran (texte doublé compris).
    await aSaPlace(page, 'Rouler')
    await page.screenshot({ path: info.outputPath(`deroule-rouler-${nom}.png`) })
    const monte = page.getByRole('button', { name: 'On l’a monté !' })
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    await monte.evaluate((b) => b.scrollIntoView({ block: 'end' }))
    await page.screenshot({ path: info.outputPath(`deroule-rouler-${nom}-texte-double.png`) })
    await aSaPlace(page, 'Rouler')
    await page.addStyleTag({ content: 'html { font-size: 100% !important }' })
    await page.waitForTimeout(1100)
    await monte.click()
    await page.waitForTimeout(1100)
    await page.getByRole('button', { name: 'Ranger les pièces' }).click()
    await aSaPlace(page, 'Ranger')
    await page.screenshot({ path: info.outputPath(`deroule-ranger-${nom}.png`) })
  })
}

test('sur un petit téléphone, les quatre mots se lisent sous les dessins', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(ROND)
  await page.getByRole('button', { name: 'Monter ce circuit' }).click()
  for (const mot of await etapes(page).locator('span').all()) {
    const { visible, coupe } = await mot.evaluate((s) => ({ visible: s.getBoundingClientRect().width > 20, coupe: s.scrollWidth > s.clientWidth }))
    expect(visible).toBe(true)
    expect(coupe).toBe(false)
  }
})

const ovale = (id: string, fois: number, dernier: number) => ({ circuit: { id, nom: `Ovale ${id}`, elements: ovaleDe() }, ajoute: 1, monte: { dernier, fois } })
function ovaleDe() {
  const G = { piece: 'courbe-grande', sens: 1 }
  const L = { piece: 'droite-longue' }
  return [G, G, G, G, L, G, G, G, G, L]
}
const titre = (page: Page) => page.getByRole('heading', { level: 1 })

test('un parent demande à commencer par le circuit préféré : la visite suivante l’ouvre', async ({ page, context }, info) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await arriverAvec(page, { favoris: [ovale('souvent', 3, 10)] })
  await ouvrirReglages(page)
  const coche = page.getByRole('checkbox', { name: 'Commencer par mon circuit préféré' })
  await expect(coche).not.toBeChecked()
  expect((await page.locator('label').filter({ has: coche }).boundingBox())!.height).toBeGreaterThanOrEqual(60)
  await coche.check()
  await coche.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('prefere-reglage.png') })
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  await page.screenshot({ path: info.outputPath('prefere-reglage-texte-double.png') })
  const visite = await context.newPage()
  await visite.goto('/')
  await expect(titre(visite)).toHaveText('Ovale souvent')
  await visite.getByRole('button', { name: 'Retour aux circuits' }).click()
  await expect(titre(visite)).toHaveText('Mes circuits')
  // Rechargée, la page reste où l'on était : on ne ramène pas de force à la fiche.
  await visite.reload()
  await expect(titre(visite)).not.toHaveText('Ovale souvent')
})

test('sans la case, ou sans circuit préféré, la visite s’ouvre comme avant', async ({ page, context }) => {
  await arriverAvec(page, { favoris: [ovale('souvent', 3, 10)] })
  const sans = await context.newPage()
  await sans.goto('/')
  await expect(sans.getByRole('navigation', { name: 'Menu principal' })).toBeVisible()
  await arriverAvec(page, { favoris: [ovale('une-fois', 1, 10)] })
  await page.evaluate(() => localStorage.setItem('tchoutchou-commencer-prefere-v1', 'oui'))
  const avec = await context.newPage()
  await avec.goto('/')
  await expect(avec.getByRole('navigation', { name: 'Menu principal' })).toBeVisible()
})

test('après une mise à jour, les nouveautés se disent d’abord : on ne saute pas à la fiche avant « J’ai vu »', async ({ page, context }) => {
  await arriverAvec(page, { favoris: [ovale('souvent', 3, 10)] })
  await page.evaluate(() => {
    localStorage.setItem('tchoutchou-commencer-prefere-v1', 'oui')
    localStorage.setItem('tchoutchou-version-vue', '0.0.1')
  })
  const visite = await context.newPage()
  await visite.goto('/')
  await expect(visite.getByRole('region', { name: 'Quoi de neuf' })).toBeVisible()
})

test('le circuit préféré qui s’ouvre est un de ceux du profil qui joue (issue 17)', async ({ page, context }) => {
  const duVert = { ...ovale('du-vert', 5, 20), pour: ['vert'] }
  await arriverAvec(page, { favoris: [duVert, { ...ovale('du-rose', 3, 10), pour: ['rose'] }], profils: ['vert', 'rose'], profil: 'rose' })
  await page.evaluate(() => localStorage.setItem('tchoutchou-commencer-prefere-v1', 'oui'))
  const visite = await context.newPage()
  await visite.goto('/')
  await expect(titre(visite)).toHaveText('Ovale du-rose')
})
