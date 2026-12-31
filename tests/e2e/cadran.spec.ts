import { expect, test, type Page } from '@playwright/test'
import { decoder } from '../../src/domaine/partage'
import { semerAuPremierChargement } from './memoire'

const CAISSE = { 'courbe-grande': 12, 'courbe-petite': 6, 'droite-longue': 8 }
const cadran = (page: Page) => page.locator('.atelier [data-aide="tour"]')
const carte = (page: Page) => page.getByRole('region', { name: /^Pourquoi ça ferme/ })
const poser = (page: Page, nom: RegExp) => page.getByRole('group', { name: 'Pièces à poser' }).getByRole('button', { name: nom }).click()
async function ouvrir(page: Page, lettres: string) {
  await semerAuPremierChargement(page, { inventaire: CAISSE, atelier: true, brouillon: { elements: decoder(lettres)!, nom: '' } })
  await page.goto('/')
  await expect(page.locator('.atelier')).toBeVisible()
}

test('le cadran compte les huitièmes à chaque courbe, et l’aiguille montre où regarde le train', async ({ page }) => {
  await ouvrir(page, 'L')
  await expect(cadran(page)).toContainText('0/8 de tour')
  await poser(page, /^Grande courbe à gauche/)
  await expect(cadran(page)).toContainText('1/8 de tour')
  await expect(cadran(page).locator('[data-aiguille]')).toHaveAttribute('transform', 'rotate(-45)')
  await poser(page, /^Petite courbe à gauche/)
  // Le compte n'est plus entier : l'aiguille seule le montre (issue 1008).
  await expect(cadran(page).locator('[data-aiguille]')).toHaveAttribute('transform', 'rotate(-67.5)')
  await expect(cadran(page)).not.toContainText('/8')
  await poser(page, /^Droite longue/)
  await expect(cadran(page).locator('[data-aiguille]')).toHaveAttribute('transform', 'rotate(-67.5)')
})

test('« Pourquoi ça ferme ? » : pas encore, puis oui, sans perdre le nom qu’on tapait', async ({ page }) => {
  await ouvrir(page, 'GGGGGGG')
  await cadran(page).focus()
  await page.keyboard.press('Enter')
  await expect(carte(page).getByRole('heading')).toBeFocused()
  await expect(carte(page)).toContainText(/Le train a tourné à gauche\s: sept huitièmes de tour\./)
  await expect(carte(page)).toContainText('Encore un huitième de tour, et l’aiguille reviendra en haut.')
  await carte(page).getByRole('button', { name: 'Revenir au circuit' }).focus()
  await page.keyboard.press('Enter')
  await expect(cadran(page)).toBeFocused()
  await poser(page, /^Grande courbe à gauche/)
  await expect(page.locator('.atelier.gele')).toHaveCount(0)
  await page.getByLabel('Son nom').pressSequentially('Rond')
  await cadran(page).click()
  await expect(carte(page)).toContainText(/à gauche\s: un tour complet\./)
  await expect(carte(page)).toContainText(/ça ferme/)
  await carte(page).getByText('Pour les grands').click()
  await expect(carte(page)).toContainText('16,1')
  await page.goBack()
  await expect(page.getByLabel('Son nom')).toHaveValue('Rond')
})

test('sur la fiche : la carte est repliée, et explique ce circuit-là', async ({ page }) => {
  await page.goto('/#circuit=GGGGLLGGGGLL&nom=Ovale')
  const fiche = page.locator('.pourquoi-fiche')
  await expect(fiche.locator('.cadran-carte')).toBeHidden()
  await fiche.locator('summary').first().click()
  await expect(fiche).toContainText(/Le train a tourné à gauche\s: un tour complet\./)
  await page.emulateMedia({ media: 'print' })
  await expect(fiche).toBeHidden()
})

for (const [largeur, hauteur, texte] of [[320, 568, 100], [320, 568, 200], [412, 839, 100], [740, 360, 100], [1280, 800, 100]] as const) {
  test(`${largeur} × ${hauteur}, texte à ${texte} % : le cadran a 60 px, ne pousse pas la palette, et rien ne déborde`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await ouvrir(page, 'GG')
    await page.addStyleTag({ content: `html { font-size: ${texte}% !important }` })
    const r = (await cadran(page).boundingBox())!
    expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(60)
    expect(await cadran(page).evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
    if (texte === 100) {
      // Sans les aides, la palette serait au même endroit.
      const y = () => page.locator('.palette').evaluate((e) => e.getBoundingClientRect().y)
      const avec = await y()
      const cache = await page.addStyleTag({ content: '.aides-atelier { display: none !important }' })
      expect(await y()).toBeCloseTo(avec, 0)
      await cache.evaluate((e) => (e as Element).remove())
    }
    await cadran(page).click()
    await expect(carte(page)).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  })
}
