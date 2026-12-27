import { expect, test, type Page } from '@playwright/test'
import { degage } from './barre'
import { arriver } from './entree'
import { champPorte, codeDeLaPorte, franchirLaPorte, ouvrirReglages } from './porte'

const onglet = (page: Page, nom: string) => page.getByRole('navigation', { name: 'Menu principal' }).getByRole('button', { name: nom })
const entrer = (page: Page) => page.getByRole('button', { name: 'Entrer', exact: true })

test('Réglages s’ouvre sur une porte : ni mesures, ni clé, ni lien qui sort avant le bon nombre', async ({ page }) => {
  await page.goto('/')
  await onglet(page, 'Réglages').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeVisible()
  await expect(champPorte(page)).toBeVisible()
  await expect(page.getByText('Va chercher un grand')).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(0)
  await expect(page.getByLabel('Clé Anthropic')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Reprendre une copie' })).toHaveCount(0)
  await expect(page.locator('main a[href^="http"]')).toHaveCount(0)
})

test('un mauvais nombre ne passe pas, et ce qui est tapé reste dans le champ', async ({ page }) => {
  await page.goto('/')
  await onglet(page, 'Réglages').click()
  // Entrer sans rien taper : on dit quoi faire.
  await entrer(page).click()
  await expect(page.getByRole('alert')).toContainText('Tapez en chiffres')
  // Taper partout, comme un enfant : le champ garde tout, rien ne s'ouvre.
  await champPorte(page).pressSequentially('1111')
  await expect(champPorte(page)).toHaveValue('1111')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await entrer(page).click()
  await expect(page.getByRole('alert')).toContainText('Ce n’est pas le bon nombre')
  await expect(champPorte(page)).toHaveAttribute('aria-invalid', 'true')
  await expect(champPorte(page)).toHaveAttribute('aria-describedby', /.+/)
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(0)
})

test('le bon nombre, tapé touche par touche puis Entrée, ouvre les réglages et le dit', async ({ page }) => {
  await page.goto('/')
  await onglet(page, 'Réglages').click()
  const code = await codeDeLaPorte(page)
  await champPorte(page).pressSequentially(code)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 2, name: 'Mesurer mes rails' })).toBeVisible()
  await expect(champPorte(page)).toHaveCount(0)
  // Le clavier ne retombe pas au début de la page : le titre a le focus.
  await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeFocused()
})

test('la porte se referme quand on quitte Réglages : le téléphone rendu à l’enfant ne les laisse pas ouverts', async ({ page }) => {
  await page.goto('/')
  await ouvrirReglages(page)
  await onglet(page, 'Idées').click()
  await onglet(page, 'Réglages').click()
  await expect(champPorte(page)).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(0)
  // Et après un rechargement aussi.
  await franchirLaPorte(page)
  await page.reload()
  await onglet(page, 'Réglages').click()
  await expect(champPorte(page)).toBeVisible()
})

for (const fenetre of [
  { width: 360, height: 640 },
  { width: 320, height: 568 },
  { width: 640, height: 360 },
]) {
  test(`${fenetre.width}×${fenetre.height} : le champ et « Entrer » sont à l’écran, au-dessus du menu, assez gros pour un doigt`, async ({ page }) => {
    await page.setViewportSize(fenetre)
    await page.goto('/')
    await onglet(page, 'Réglages').click()
    for (const cible of [champPorte(page), entrer(page)]) {
      await expect(cible).toBeInViewport({ ratio: 1 })
      expect(await degage(cible)).toBe(true)
      const boite = (await cible.boundingBox())!
      expect(boite.height).toBeGreaterThanOrEqual(44)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(fenetre.width)
    // Le refus se lit lui aussi, au-dessus du menu.
    await champPorte(page).pressSequentially('1')
    await entrer(page).click()
    const refus = page.getByRole('alert')
    await expect(refus).toBeInViewport({ ratio: 1 })
    await expect.poll(() => degage(refus)).toBe(true)
    // Et la porte franchie, la page repart du haut, titre en vue.
    await franchirLaPorte(page)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeInViewport()
  })
}

test('« Va chercher un grand » se fait entendre, en français, pour l’enfant qui ne lit pas', async ({ page }) => {
  await page.addInitScript(() => {
    const dites: Array<{ texte: string; langue: string }> = []
    ;(window as unknown as { dites: typeof dites }).dites = dites
    window.speechSynthesis.speak = (p) => void dites.push({ texte: p.text, langue: p.lang })
    window.speechSynthesis.cancel = () => {}
  })
  await page.goto('/')
  await onglet(page, 'Réglages').click()
  const ecouter = page.getByRole('button', { name: 'Écouter : Va chercher un grand' })
  const boite = (await ecouter.boundingBox())!
  expect(Math.min(boite.width, boite.height)).toBeGreaterThanOrEqual(44)
  await ecouter.click()
  expect(await page.evaluate(() => (window as unknown as { dites: unknown }).dites)).toEqual([{ texte: 'Va chercher un grand.', langue: 'fr-FR' }])
  // Écouter n'est pas entrer : la porte reste fermée.
  await expect(champPorte(page)).toBeVisible()
})

test('après un mauvais nombre, le nombre demandé change et le champ se vide : on ne passe pas en essayant la liste', async ({ page }) => {
  await page.goto('/')
  await onglet(page, 'Réglages').click()
  const mot = page.locator('.porte .mot')
  for (let essai = 0; essai < 4; essai++) {
    const avant = await mot.textContent()
    await champPorte(page).pressSequentially('1')
    await entrer(page).click()
    await expect(page.getByRole('alert')).toContainText('Ce n’est pas le bon nombre')
    await expect(mot).not.toHaveText(avant!)
    await expect(champPorte(page)).toHaveValue('')
  }
  // Le nouveau nombre, lui, ouvre.
  await franchirLaPorte(page)
})

test('« Entrer » touché à vide n’ouvre pas le clavier : le champ ne prend pas le focus', async ({ page }) => {
  await page.goto('/')
  await onglet(page, 'Réglages').click()
  await entrer(page).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(champPorte(page)).not.toBeFocused()
})

test('pour l’enfant : un dessin, une phrase en gros, un haut-parleur large qui montre qu’il parle, et « Entrer » qui ne crie pas', async ({ page }) => {
  await page.addInitScript(() => {
    window.speechSynthesis.speak = () => {}
    window.speechSynthesis.cancel = () => {}
  })
  await page.goto('/')
  await onglet(page, 'Réglages').click()
  await expect(page.getByRole('img', { name: 'Un enfant qui donne la main à un grand' })).toBeVisible()
  const taille = await page.locator('.porte .pour-enfant .phrase').evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  expect(taille).toBeGreaterThanOrEqual(26)
  const ecouter = page.getByRole('button', { name: 'Écouter : Va chercher un grand' })
  const boite = (await ecouter.boundingBox())!
  expect(Math.min(boite.width, boite.height)).toBeGreaterThanOrEqual(60)
  await ecouter.click()
  await expect(ecouter).toHaveAttribute('data-parle', 'oui')
  // Le bouton d'entrée n'est pas le plus voyant de l'écran : le doigt d'un petit ne va pas d'abord à lui.
  await expect(entrer(page)).not.toHaveClass(/principal/)
})

test('des chiffres d’un autre clavier (pleine chasse, arabes-indiens) sont compris', async ({ page }) => {
  await page.goto('/')
  await onglet(page, 'Réglages').click()
  const code = await codeDeLaPorte(page)
  const pleineChasse = [...code].map((c) => String.fromCodePoint(0xff10 + Number(c))).join('')
  await champPorte(page).fill(pleineChasse)
  await entrer(page).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Mesurer mes rails' })).toBeVisible()
})

test('venu de « Saisir ma clé » : le champ de la porte a le focus ; si l’on n’entre pas, la visite suivante s’ouvre en haut', async ({ page }) => {
  await arriver(page)
  await page.getByRole('button', { name: 'Compter avec des photos' }).click()
  await page.getByRole('button', { name: 'Saisir ma clé' }).click()
  await expect(champPorte(page)).toBeFocused()
  // On repart sans entrer ; plus tard, une visite ordinaire.
  await onglet(page, 'Idées').click()
  await onglet(page, 'Réglages').click()
  await expect(champPorte(page)).not.toBeFocused()
  await franchirLaPorte(page)
  await expect(page.getByRole('heading', { level: 1, name: 'Réglages' })).toBeFocused()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})
