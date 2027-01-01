import { expect, test, type Page } from '@playwright/test'
import { arriverAvec } from './entree'
import { nombreDePages } from './papier'
import { COTES_DEFAUT } from '../../src/domaine/pieces'

/** Les portiques numérotés à imprimer, à plier et à poser sur le vrai circuit (issue 53). */

const OVALE = '/#circuit=GGGGLGGGGL&nom=Ovale'
const entree = (page: Page) => page.getByRole('button', { name: 'Portiques à imprimer' })

for (const [nom, width, height] of [['320', 320, 568], ['couche', 700, 390]] as const) {
  test(`depuis la fiche, le plan dit où poser les quatre portiques (${nom})`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await page.goto(OVALE)
    expect((await entree(page).boundingBox())!.height).toBeGreaterThanOrEqual(60)
    await entree(page).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Les portiques' })).toBeFocused()
    const plan = page.getByRole('img', { name: /Où poser les portiques/ })
    await expect(plan.locator('[data-portique]')).toHaveText(['1', '2', '3', '4'])
    const imprimer = page.getByRole('button', { name: 'Imprimer les portiques' })
    expect((await imprimer.boundingBox())!.height).toBeGreaterThanOrEqual(60)
    const large = () => page.evaluate(() => document.documentElement.scrollWidth)
    expect(await large()).toBeLessThanOrEqual(width)
    await page.screenshot({ path: info.outputPath(`portiques-${nom}.png`), fullPage: true })
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
    await page.screenshot({ path: info.outputPath(`portiques-${nom}-texte-double.png`), fullPage: true })
    expect(await large()).toBeLessThanOrEqual(width)
    await page.getByRole('button', { name: 'Retour au circuit' }).click()
    await expect(entree(page)).toBeFocused()
  })
}

test('à l’impression : une feuille pour le plan, une pour les quatre arches à leur vraie taille', async ({ page }, info) => {
  await page.goto(OVALE)
  await entree(page).click()
  await page.emulateMedia({ media: 'print' })
  const arches = page.locator('[data-arche]')
  await expect(arches).toHaveCount(4)
  // 20 + 80 + 56 + 80 + 20 = 256 mm de long, 35 mm de large.
  for (const arche of await arches.all()) {
    const b = (await arche.boundingBox())!
    expect(b.height).toBeCloseTo((256 * 96) / 25.4, -1)
    expect(b.width).toBeCloseTo((35 * 96) / 25.4, -1)
  }
  // Dressée, chaque montant a son pied en bas : sur la bande, le numéro du premier est donc tête en bas.
  const sens = await arches.first().locator('text[font-size="22"]').evaluateAll((t) => t.map((x) => x.getAttribute('transform')!.split('rotate')[1]))
  expect(sens).toEqual(['(180)', '(90)', '(0)'])
  await page.setViewportSize({ width: 794, height: 1123 })
  await page.screenshot({ path: info.outputPath('portiques-papier.png'), fullPage: true })
  expect(await nombreDePages(page)).toBe(2)
})

test('un circuit trop petit pour quatre portiques ne les propose pas', async ({ page }) => {
  await page.goto('/#circuit=GG&nom=Bout')
  await expect(page.getByRole('heading', { level: 1, name: 'Bout' })).toBeVisible()
  await expect(entree(page)).toHaveCount(0)
})

test('un pont trop haut pour que l’arche tienne sur une feuille : la fiche le dit au lieu de proposer', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await arriverAvec(page, { cotes: { ...COTES_DEFAUT, hauteurPont: 120 }, cotesRevues: true })
  await page.goto(OVALE)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Ovale' })).toBeVisible()
  const note = page.locator('.portiques-trop-hauts')
  await expect(note).toContainText('12 cm')
  await expect(entree(page)).toHaveCount(0)
  await note.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('portiques-pont-haut.png') })
})
