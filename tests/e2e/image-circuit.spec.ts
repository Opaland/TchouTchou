import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { arriver } from './entree'
import { ecrireMemoire } from './memoire'
import { nombreDePages } from './papier'

const HUIT = 'CCDDCDDCDDMCCNGGCGGCGGLL'
/** Trois mètres de long, un demi de large : la feuille doit se coucher. */
const LONG = 'LLLLLLLLLLLLGGGGLLLLLLLLLLLLGGGG'

async function ouvrir(page: Page, code: string, nom: string) {
  await arriver(page)
  const pose = (genre: string, plus: object) => ({ genre, x: 0, y: 0, variante: 0, ...plus })
  await ecrireMemoire(page, { decors: { [HUIT]: [pose('gare', { y: -250 }), pose('arbre', { x: 300, y: 300 }), pose('animal', { x: -300, y: 300 })] } })
  await page.goto('about:blank')
  await page.goto(`/#circuit=${code}&nom=${encodeURIComponent(nom)}`)
  await page.getByRole('button', { name: 'Image et coloriage' }).click()
  await expect(page.getByRole('heading', { name: nom, level: 1 })).toBeFocused()
}

/** Les couleurs employées par l'image affichée. */
const couleurs = (page: Page) => page.locator('.image-feuille svg').evaluate((svg) => [...new Set([...svg.querySelectorAll('*')].flatMap((e) => [e.getAttribute('fill'), e.getAttribute('stroke')]).filter((c) => c && c !== 'none'))].sort())

test('le coloriage est en noir et blanc, le plan et le bois en couleurs ; chacun tient sur une feuille', async ({ page }) => {
  await ouvrir(page, HUIT, 'Le huit')
  await expect(page.getByRole('button', { name: 'À colorier' })).toHaveAttribute('aria-pressed', 'true')
  expect(await couleurs(page)).toEqual(['#000000', '#ffffff'])
  expect(await nombreDePages(page)).toBe(1)
  for (const nom of ['Plan net', 'En bois']) {
    await page.getByRole('button', { name: nom }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: nom })).toHaveAttribute('aria-pressed', 'true')
    expect((await couleurs(page)).length).toBeGreaterThan(5)
    expect(await nombreDePages(page)).toBe(1)
  }
  // Le « retour » du téléphone rend la fiche, et le clavier retrouve le bouton.
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Image et coloriage' })).toBeFocused()
})

test('un circuit tout en longueur se couche sur la feuille, sur une seule page', async ({ page }) => {
  await ouvrir(page, LONG, 'Le long')
  const pdf = (await page.pdf({ format: 'A4' })).toString('latin1')
  const [, l, h] = /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/.exec(pdf)!
  expect(Number(l)).toBeGreaterThan(Number(h))
  expect(await nombreDePages(page)).toBe(1)
})

test('le fichier SVG a la vraie taille du circuit et se dessine seul', async ({ page }) => {
  await ouvrir(page, HUIT, 'Le huit')
  const attente = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Télécharger en SVG' }).click()
  const fichier = await attente
  expect(fichier.suggestedFilename()).toBe('tchoutchou-le-huit-a-colorier.svg')
  await expect(page.getByText('Fichier enregistré')).toBeVisible()
  const texte = await readFile(await fichier.path(), 'utf8')
  // Le huit mesure 115 cm de côté ; deux centimètres de blanc autour.
  const largeur = Number(/ width="([\d.]+)mm"/.exec(texte)![1])
  expect(Math.abs(largeur - (1152 + 40))).toBeLessThan(5)
  const lu = await page.evaluate(async (t) => {
    const image = new Image()
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(t)}`
    await image.decode()
    return image.naturalWidth
  }, texte)
  expect(lu).toBeGreaterThan(1000)
})

test('à 320 px et en texte doublé, rien ne déborde et les choix restent assez grands', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await ouvrir(page, HUIT, 'Le huit')
  for (const nom of ['À colorier', 'Plan net', 'En bois']) expect((await page.getByRole('button', { name: nom }).boundingBox())!.height).toBeGreaterThanOrEqual(60)
  await page.addStyleTag({ content: ':root { font-size: 225% !important; }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})
