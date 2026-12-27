import { expect, test, type Page } from '@playwright/test'
import { degage } from './barre'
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
