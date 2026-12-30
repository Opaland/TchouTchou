import { expect, test, type Page } from '@playwright/test'
import { decoder } from '../../src/domaine/partage'
import { deuxAppuis } from './entree'
import { semerAuPremierChargement } from './memoire'

const CAISSE = { 'courbe-grande': 16, 'courbe-petite': 4, 'droite-longue': 10, 'droite-courte': 4, rampe: 2, pilier: 2 }
const pieces = (lettres: string) => (lettres ? decoder(lettres)! : [])
const atelier = (lettres: string, plus: object = {}) => ({ inventaire: CAISSE, atelier: true, brouillon: { elements: pieces(lettres), nom: '' }, ...plus })
const bouton = (page: Page, nom: string | RegExp) => page.getByRole('button', { name: nom, exact: typeof nom === 'string' })
const annuler = (page: Page) => bouton(page, 'Annuler')
const refaire = (page: Page) => bouton(page, 'Refaire')
const etat = (page: Page) => page.locator('.atelier .etat')
const geste = (page: Page, cle: string) => page.getByRole('group', { name: 'Pièces à poser' }).locator('button').nth('LCGDgdMN'.indexOf(cle))
const lettres = (page: Page) =>
  page.evaluate(() => {
    const noms: Record<string, string> = { 'droite-longue': 'L', 'droite-courte': 'C', 'courbe-grande': 'G', 'courbe-petite': 'g' }
    const b = JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.brouillon as { elements: { piece: string }[] } | null
    return (b?.elements ?? []).map((e) => noms[e.piece]).join('')
  })
async function ouvrir(page: Page, etatGarde: object) {
  await semerAuPremierChargement(page, etatGarde)
  await page.goto('/')
  await expect(page.locator('.atelier')).toBeVisible()
}

test('annuler et refaire : poser, « Finir tout seul », « Tout effacer », autant qu’on veut', async ({ page }) => {
  await ouvrir(page, atelier(''))
  await expect(annuler(page)).toBeDisabled()
  await expect(refaire(page)).toBeDisabled()
  for (const l of 'LGGC') await geste(page, l).click()
  await bouton(page, 'Finir tout seul').click()
  await expect(etat(page)).toContainText('La boucle est fermée')
  const fini = await lettres(page)
  await deuxAppuis(bouton(page, 'Tout effacer'))
  await expect.poll(() => lettres(page)).toBe('')

  await annuler(page).click()
  await expect(etat(page)).toContainText('Annulé : « Tout effacer ».')
  expect(await lettres(page)).toBe(fini)
  await expect(bouton(page, 'Reprendre mon circuit')).toHaveCount(0)
  await annuler(page).click()
  await expect(etat(page)).toContainText('Annulé : « Finir tout seul ».')
  expect(await lettres(page)).toBe('LGGC')
  await annuler(page).click()
  await expect(etat(page)).toContainText('Annulé : pose (droite courte).')
  for (let i = 0; i < 3; i++) await annuler(page).click()
  await expect(annuler(page)).toBeDisabled()
  expect(await lettres(page)).toBe('')

  for (let i = 0; i < 5; i++) await refaire(page).click()
  await expect(etat(page)).toContainText('Refait : « Finir tout seul ».')
  expect(await lettres(page)).toBe(fini)
  await annuler(page).click()
  await geste(page, 'L').click()
  // Un geste neuf : la suite d'avant ne se refait plus.
  await expect(refaire(page)).toBeDisabled()
  expect(await lettres(page)).toBe('LGGCL')
})

test('au milieu : le rail revient à sa place, et c’est lui qui est choisi', async ({ page }) => {
  await ouvrir(page, atelier('LGCGL'))
  await bouton(page, 'Changer un rail').click()
  await expect(etat(page)).toContainText('Rail 3 sur 5.')
  await bouton(page, 'Retirer ce rail').click()
  await geste(page, 'L').click()
  expect(await lettres(page)).toBe('LGLGL')
  // On est allé voir ailleurs : annuler ramène là où c'était.
  await bouton(page, 'Rail d’après').click()
  await annuler(page).click()
  await annuler(page).click()
  expect(await lettres(page)).toBe('LGCGL')
  await expect(page.locator('.atelier .plan [data-choisi]')).toHaveCount(1)
  await bouton(page, 'Rail d’avant').click()
  await expect(etat(page)).toContainText('Rail 2 sur 5.')
})

for (const [nom, agir] of [
  ['poser', (page: Page) => geste(page, 'G').click()],
  ['retirer', (page: Page) => bouton(page, 'Retirer ce rail').click()],
] as const) {
  test(`au milieu de rails identiques, annuler ${nom} revient au rail choisi`, async ({ page }) => {
    await ouvrir(page, atelier('GGGGGG'))
    await bouton(page, 'Changer un rail').click()
    await expect(etat(page)).toContainText('Rail 3 sur 6.')
    await agir(page)
    await annuler(page).click()
    await expect(etat(page)).toContainText('Annulé')
    // La pièce suivante se pose là où l'on était.
    await geste(page, 'L').click()
    expect(await lettres(page)).toBe('GGGLGGG')
  })
}

test('« Reprendre mon circuit » juste après « Tout effacer » laisse « Annuler » allumé', async ({ page }) => {
  await ouvrir(page, atelier(''))
  for (const l of 'LGC') await geste(page, l).click()
  await deuxAppuis(bouton(page, 'Tout effacer'))
  await bouton(page, 'Reprendre mon circuit').click()
  await expect.poll(() => lettres(page)).toBe('LGC')
  await annuler(page).click()
  await expect.poll(() => lettres(page)).toBe('LG')
})

test('au clavier : Ctrl+Z, Ctrl+Y, Cmd+Maj+Z, sauf dans le champ du nom', async ({ page }) => {
  await ouvrir(page, atelier('GGGGGG'))
  await geste(page, 'G').click()
  await page.keyboard.press('Control+z')
  await expect(etat(page)).toContainText('Annulé : pose (grande courbe à gauche).')
  await page.keyboard.press('Control+y')
  await expect(etat(page)).toContainText('Refait : pose (grande courbe à gauche).')
  await page.keyboard.press('Meta+z')
  await page.keyboard.press('Meta+Shift+z')
  expect(await lettres(page)).toBe('GGGGGGG')
  await geste(page, 'G').click()
  const nom = page.getByLabel('Son nom')
  await expect(page.locator('.atelier.gele')).toHaveCount(0)
  await nom.click()
  await nom.pressSequentially('Léo')
  await page.keyboard.press('Control+z')
  expect(await lettres(page)).toBe('GGGGGGGG')
  await expect(nom).toBeVisible()
})

test('au clavier, la boucle qui s’ouvre ou se ferme laisse le focus sur le bouton qu’on tient', async ({ page }) => {
  await ouvrir(page, atelier('GGGGGGG'))
  await geste(page, 'G').click()
  await expect(bouton(page, 'Garder ce circuit')).toBeVisible()
  await annuler(page).focus()
  await page.keyboard.press('Enter')
  await expect(bouton(page, 'Finir tout seul')).toBeVisible()
  await expect(annuler(page)).toBeFocused()
  await refaire(page).focus()
  await page.keyboard.press('Enter')
  await expect(bouton(page, 'Garder ce circuit')).toBeVisible()
  await expect(refaire(page)).toBeFocused()
})

test('un défi réussi s’annule aussi, et se refait', async ({ page }) => {
  await ouvrir(page, { inventaire: CAISSE, atelier: true, brouillon: { elements: pieces('GGGGGGG'), nom: '', defi: 'virages' }, horsDefi: { brouillon: null, brouillonAvant: null } })
  await geste(page, 'G').click()
  await expect(etat(page)).toContainText('Défi réussi !')
  await annuler(page).click()
  await expect(etat(page)).toContainText('Annulé : pose (grande courbe à gauche).')
  await expect(page.locator('.palette')).toBeVisible()
  await refaire(page).click()
  await expect(etat(page)).toContainText('Défi réussi !')
})

test('un rechargement oublie les gestes, pas le circuit', async ({ page }) => {
  await ouvrir(page, atelier('L'))
  await geste(page, 'G').click()
  await expect(annuler(page)).toBeEnabled()
  await page.reload()
  await expect(etat(page)).toContainText('2 pièces posées')
  await expect(annuler(page)).toBeDisabled()
  await expect(bouton(page, 'Retirer la dernière pièce')).toBeEnabled()
})

for (const [largeur, hauteur] of [[320, 568], [360, 640], [390, 844], [740, 360], [1280, 800]] as const) {
  test(`${largeur} × ${hauteur} : les deux boutons sont à l’écran, à côté du plan, et ne bougent pas`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await ouvrir(page, atelier('GGGGGGG'))
    await geste(page, 'L').scrollIntoViewIfNeeded()
    const avant = (await annuler(page).boundingBox())!
    const palette = (await page.locator('.palette').boundingBox())!
    for (const b of [annuler(page), refaire(page)]) {
      await expect(b).toBeInViewport({ ratio: 1 })
      const r = (await b.boundingBox())!
      expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(60)
    }
    const plan = (await page.locator('.atelier .tapis').boundingBox())!
    expect(plan.x + plan.width).toBeLessThanOrEqual(avant.x)
    expect(plan.width).toBeGreaterThan(185)
    // Poser puis annuler le message le plus long : la palette reste sous le doigt.
    await geste(page, 'D').click()
    await annuler(page).click()
    await expect(etat(page)).toContainText('Annulé : pose (grande courbe à droite).')
    expect((await page.locator('.palette').boundingBox())!.y).toBe(palette.y)
    expect((await annuler(page).boundingBox())!.y).toBe(avant.y)
  })
}

test('texte à 200 % à 320 px : les deux boutons passent sous le plan, sans mot coupé', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await ouvrir(page, atelier('LGG'))
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  const plan = (await page.locator('.atelier .tapis').boundingBox())!
  for (const b of [annuler(page), refaire(page)]) {
    expect((await b.boundingBox())!.y).toBeGreaterThanOrEqual(plan.y + plan.height)
    expect(await b.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
  }
})

test('couché, texte à 200 % : les deux boutons restent à l’écran, sous le plan collé', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 })
  await ouvrir(page, atelier('LGG'))
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })
  for (const b of [annuler(page), refaire(page)]) await expect(b).toBeInViewport({ ratio: 1 })
  expect((await page.locator('.atelier .plan').boundingBox())!.height).toBeGreaterThan(120)
})

test('imprimée, la page de l’atelier ne montre ni « Annuler » ni « Refaire »', async ({ page }) => {
  await ouvrir(page, atelier('LGG'))
  await expect(annuler(page)).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.atelier .histoire')).toBeHidden()
})
