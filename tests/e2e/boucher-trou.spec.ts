import { expect, test, type Page } from '@playwright/test'
import { decoder } from '../../src/domaine/partage'
import { semerAuPremierChargement } from './memoire'

const CAISSE = { 'courbe-grande': 12, 'courbe-petite': 6, 'droite-longue': 8, 'droite-courte': 8 }
const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true })
const etat = (page: Page) => page.locator('.atelier .etat')
const trou = (page: Page) => page.getByRole('region', { name: 'Boucher le trou' })
const choix = (page: Page) => trou(page).getByRole('listitem').getByRole('button')
const nombre = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('tchoutchou-v1')!).state.brouillon?.elements ?? []).length as number)
async function ouvrir(page: Page, lettres: string, inventaire: Record<string, number> = CAISSE, plus: object = {}) {
  await semerAuPremierChargement(page, { inventaire, atelier: true, brouillon: { elements: decoder(lettres)!, nom: '', ...plus } })
  await page.goto('/')
  await expect(page.locator('.atelier')).toBeVisible()
}

test('le vide en centimètres, trois raccords dessinés, on en choisit un, et « Annuler » le défait', async ({ page }) => {
  await ouvrir(page, 'GGGG')
  await bouton(page, 'Boucher le trou').click()
  await expect(trou(page)).toContainText('il manque 41 cm')
  await expect(choix(page)).toHaveCount(3)
  // Chaque aperçu entoure les rails qu'il ajoute ; rien n'est encore posé.
  await expect(choix(page).first().locator('[data-choisi]')).toHaveCount(4)
  await expect(choix(page).first()).toContainText('4 grandes courbes, en tournant à gauche')
  expect(await nombre(page)).toBe(4)
  await choix(page).nth(1).click()
  await expect(etat(page)).toContainText('La boucle est fermée')
  await expect(trou(page)).toHaveCount(0)
  await bouton(page, 'Annuler').click()
  await expect(etat(page)).toContainText('Annulé : « Boucher le trou ».')
  expect(await nombre(page)).toBe(4)
})

test('la caisse ne suffit pas : on dit quels rails il faudrait, et où ils iraient', async ({ page }) => {
  await ouvrir(page, 'GGGGGG', { 'courbe-grande': 6, 'droite-longue': 2 })
  await bouton(page, 'Boucher le trou').click()
  await expect(trou(page)).toContainText('La caisse ne suffit pas. Il ne manque que : 2 grandes courbes.')
  await expect(trou(page).locator('figure [data-choisi]')).toHaveCount(2)
  await expect(choix(page)).toHaveCount(0)
  await bouton(page, 'Revenir aux pièces').click()
  await expect(page.locator('.palette')).toBeVisible()
})

test('« Il ne manque que » deux rails : un détour prend ceux de la caisse', async ({ page }) => {
  await ouvrir(page, 'LGDL', { 'courbe-grande': 8, 'droite-longue': 8 })
  await bouton(page, 'Boucher le trou').click()
  await expect(trou(page)).toContainText('Il ne manque que : 2 grandes courbes.', { timeout: 20_000 })
})

test('beaucoup de rails manquent : « par exemple »', async ({ page }) => {
  await ouvrir(page, 'GG', { 'courbe-grande': 2 })
  await bouton(page, 'Boucher le trou').click()
  await expect(trou(page)).toContainText('Par exemple, avec 6 grandes courbes de plus, la boucle se ferme.', { timeout: 20_000 })
  await expect(trou(page)).not.toContainText('ne manque que')
})

test('toucher le vide sur le plan ouvre les raccords ; toucher un rail le choisit toujours', async ({ page }) => {
  await ouvrir(page, 'GGGG')
  // Le départ est en bas à gauche du demi-tour, l'autre bout 41 cm plus haut : on touche entre les deux.
  const milieu = await page.locator('.atelier .plan').first().evaluate((svg: SVGSVGElement) => {
    const p = new DOMPoint(0, -205).matrixTransform(svg.getScreenCTM()!)
    return { x: p.x, y: p.y }
  })
  await page.mouse.click(milieu.x, milieu.y)
  await expect(choix(page)).toHaveCount(3)
  const rail = await page.locator('.atelier .plan').first().evaluate((svg: SVGSVGElement) => {
    const p = new DOMPoint(205, -205).matrixTransform(svg.getScreenCTM()!)
    return { x: p.x, y: p.y }
  })
  await page.mouse.click(rail.x, rail.y)
  await expect(trou(page)).toHaveCount(0)
  await expect(etat(page)).toContainText('sur 4. On pose après.')
})

test('au clavier : le titre reçoit le focus, et « Revenir aux pièces » le rend au bouton', async ({ page }) => {
  await ouvrir(page, 'GGGG')
  await bouton(page, 'Boucher le trou').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Boucher le trou' })).toBeFocused()
  await expect(choix(page)).toHaveCount(3)
  await page.keyboard.press('Tab')
  await expect(choix(page).first()).toBeFocused()
  await bouton(page, 'Revenir aux pièces').focus()
  await page.keyboard.press('Enter')
  await expect(bouton(page, 'Boucher le trou')).toBeFocused()
  // Le « retour » du téléphone referme les raccords, pas l'atelier.
  await page.keyboard.press('Enter')
  await expect(choix(page)).toHaveCount(3)
  await page.goBack()
  await expect(page.locator('.palette')).toBeVisible()
})

test('pas dans un défi, ni à vide ; éteint, il dit pourquoi', async ({ page }) => {
  await ouvrir(page, 'GGGGGGGGL')
  await expect(etat(page)).toContainText('Deux voies se touchent')
  await expect(bouton(page, 'Boucher le trou')).toBeDisabled()
  await bouton(page, 'Boucher le trou').click({ force: true })
  await expect(etat(page)).toContainText('Retire d’abord une pièce.')
  await page.evaluate(() => {
    const garde = JSON.parse(localStorage.getItem('tchoutchou-v1')!)
    garde.state.brouillon = { elements: [{ piece: 'courbe-grande', sens: 1 }], nom: '', defi: 'virages' }
    garde.state.horsDefi = { brouillon: null, brouillonAvant: null }
    localStorage.setItem('tchoutchou-v1', JSON.stringify(garde))
  })
  await page.reload()
  await expect(page.locator('.palette')).toBeVisible()
  await expect(bouton(page, 'Boucher le trou')).toHaveCount(0)
})

for (const [largeur, hauteur, texte] of [[320, 568, 100], [320, 568, 200], [390, 844, 100], [740, 360, 100], [1280, 800, 100]] as const) {
  test(`${largeur} × ${hauteur}, texte à ${texte} % : rien ne déborde, et les boutons font 60 px`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur })
    await ouvrir(page, 'GGGG')
    await page.addStyleTag({ content: `html { font-size: ${texte}% !important }` })
    const entree = bouton(page, 'Boucher le trou')
    // Le texte change de taille : le bouton peut passer de la colonne aux outils, on attend qu'il soit posé.
    await expect(async () => {
      const r = (await entree.boundingBox())!
      expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(60)
    }).toPass()
    expect(await entree.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
    await entree.click()
    await expect(choix(page)).toHaveCount(3)
    for (const b of [...(await choix(page).all()), bouton(page, 'Revenir aux pièces')]) {
      const c = (await b.boundingBox())!
      expect(Math.min(c.width, c.height)).toBeGreaterThanOrEqual(60)
      expect(await b.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largeur)
  })
}
