import { expect, test, type Page } from '@playwright/test'
import { decoder } from '../../src/domaine/partage'
import { arriverAvec, passerLePlateau } from './entree'
import { semerAuPremierChargement } from './memoire'

/** Petites issues de l'atelier, du guide, du drapeau et de « Décorer », réunies par écran. */
const ROND = '/#circuit=GGGGGGGG&nom=Rond'
const bouton = (page: Page, nom: string | RegExp) => page.getByRole('button', { name: nom })
const pieces = (lettres: string) => decoder(lettres)!
const atelier = (lettres: string, plus: object = {}) => ({ atelier: true, brouillon: { elements: pieces(lettres), nom: '' }, ...plus })
/** Un second appui part de la page elle-même : l'écart ne dépend pas de la machine. */
const deuxFois = (page: Page, nom: string, ecart: number) =>
  page.evaluate(
    async ({ nom, ecart }) => {
      const trouver = () => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === nom)
      const appui = () => trouver()?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
      appui()
      await new Promise((r) => setTimeout(r, ecart))
      appui()
    },
    { nom, ecart },
  )

async function monter(page: Page, posees = 0) {
  await page.goto(ROND)
  await bouton(page, 'Monter ce circuit').click()
  await passerLePlateau(page)
  await avancer(page, posees)
}
async function avancer(page: Page, posees: number) {
  for (let i = 0; i < posees; i++) {
    await expect(bouton(page, 'Pièce posée')).not.toHaveAttribute('aria-disabled')
    await bouton(page, 'Pièce posée').click()
  }
}

test.describe('atelier', () => {
  test('« de travers » dit quoi faire, sur deux lignes même à 320 px (169)', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 })
    await semerAuPremierChargement(page, atelier('L'))
    await page.goto('/')
    const bandeau = page.locator('.atelier .etat')
    await expect(bandeau).toContainText('Encore')
    const haut = (await bandeau.boundingBox())!.height
    await page.evaluate((e) => {
      const cle = 'tchoutchou-v1'
      const garde = JSON.parse(localStorage.getItem(cle)!)
      localStorage.setItem(cle, JSON.stringify({ ...garde, state: { ...garde.state, brouillon: { elements: e, nom: '' } } }))
    }, pieces('LGGGGGGL'))
    await page.reload()
    await expect(bandeau).toHaveText('Presque ! Le bout arrive de travers. Retire une pièce, essaie une autre courbe.')
    expect((await bandeau.boundingBox())!.height).toBe(haut)
  })

  test('un circuit attend d’être repris : son bouton n’a pas le chevron de la sortie, et une note dit que le plan se touche (164, 842)', async ({ page }) => {
    await semerAuPremierChargement(page, atelier('LLG', { brouillonAvant: { elements: pieces('GG'), nom: '' } }))
    await page.goto('/')
    const trait = (nom: string) => bouton(page, nom).locator('svg').innerHTML()
    expect(await trait('Reprendre mon circuit')).not.toBe(await trait('Sortir de l’atelier'))
    await expect(page.getByText('Pour changer un rail, touche-le sur le plan.')).toBeVisible()
  })

  test('à la fermeture, un second appui lent ne tombe pas sur un bouton qui vient d’arriver (493)', async ({ page }) => {
    await semerAuPremierChargement(page, atelier('GGGGGGG'))
    await page.goto('/')
    await expect(bouton(page, /^Grande courbe à gauche/)).toBeVisible()
    const libre = await page.evaluate(async () => {
      document.querySelector<HTMLElement>('.geste[aria-label^="Grande courbe à gauche"]')!.click()
      await new Promise((r) => setTimeout(r, 900))
      return getComputedStyle(document.querySelector('.atelier .outils')!).pointerEvents
    })
    expect(libre).toBe('none')
    await expect(page.locator('.atelier.gele')).toHaveCount(0)
    await expect(page.locator('.atelier .etat')).toContainText('La boucle est fermée')
  })

  test('imprimé : le nom du circuit, sans la phrase d’état ni « L’atelier » (157)', async ({ page }) => {
    await semerAuPremierChargement(page, { atelier: true, brouillon: { elements: pieces('GGGGGGGG'), nom: 'Le grand rond' } })
    await page.goto('/')
    await expect(page.locator('.atelier .etat')).toBeVisible()
    await expect(page.locator('.nom-imprime')).toBeHidden()
    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('.atelier .etat')).toBeHidden()
    await expect(page.getByRole('heading', { name: 'L’atelier' })).toBeHidden()
    await expect(page.locator('.nom-imprime')).toHaveText('Le grand rond')
    await expect(page.locator('.nom-imprime')).toBeVisible()
  })

  test('imprimée avec la question ouverte, la fiche ne la montre pas (157)', async ({ page }) => {
    await semerAuPremierChargement(page, { brouillon: { elements: pieces('LLG'), nom: '' } })
    await page.goto(ROND)
    await bouton(page, 'Modifier ce circuit').click()
    await expect(page.locator('.demande')).toBeVisible()
    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('.demande')).toBeHidden()
  })
})

test.describe('guide de montage', () => {
  test('320 × 568 : « Je ne la trouve pas » tient à l’écran sans défiler (339)', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await monter(page)
    await expect(bouton(page, 'Je ne la trouve pas')).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(568)
    // La note ne prend plus la moitié du plan (849).
    await bouton(page, 'Je ne la trouve pas').click()
    const plan = (await page.locator('.montage .tapis').boundingBox())!
    const note = (await page.locator('.note-absente').boundingBox())!
    expect(note.height).toBeLessThan(plan.height / 3)
  })

  test('360 × 640, une pièce manque : le bilan et son gros bouton sont entiers à l’écran (850)', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await monter(page)
    await bouton(page, 'Je ne la trouve pas').click()
    await avancer(page, 7)
    await expect(page.locator('.bilan .avis')).toBeInViewport({ ratio: 1 })
    await expect(bouton(page, 'On l’a monté !')).toBeInViewport({ ratio: 1 })
  })

  test('deux appuis à 300 ms sur « Revenir d’une pièce » ne reculent que d’une (930)', async ({ page }) => {
    await monter(page, 4)
    await expect(page.locator('.etape .rang')).toHaveText('Pièce 5 sur 8')
    await deuxFois(page, 'Revenir d’une pièce', 300)
    await expect(page.locator('.etape .rang')).toHaveText('Pièce 4 sur 8')
  })

  for (const manque of [false, true])
    test(`tablette, moins d’animations${manque ? ', une pièce manque' : ''} : la fête ne fait pas descendre les boutons, larges comme son cadre (913, 230)`, async ({ page }) => {
      await page.setViewportSize({ width: 820, height: 1180 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await monter(page)
      if (manque) await bouton(page, 'Je ne la trouve pas').click()
      await avancer(page, manque ? 7 : 8)
      const gros = bouton(page, 'On l’a monté !')
      await expect(gros).not.toHaveAttribute('aria-disabled')
      const avant = (await gros.boundingBox())!
      await gros.click()
      await expect(page.locator('.fete strong')).toHaveText('Bravo, tu l’as monté !')
      expect(Math.abs((await gros.boundingBox())!.y - avant.y)).toBeLessThanOrEqual(1)
      const cadre = (await page.locator('.fete.avis').boundingBox())!
      expect(Math.abs((await bouton(page, 'Retour au circuit').boundingBox())!.width - cadre.width)).toBeLessThanOrEqual(1)
    })
})

test.describe('drapeau', () => {
  const favori = { circuit: { id: 'rond', nom: 'Rond', elements: pieces('GGGGGGGG') }, ajoute: 1, monte: { fois: 3, dernier: 1 } }

  test('au clavier, « Annuler » et « Enlever le drapeau » gardent le focus dans la page, à hauteur de petit doigt (219, 227, 584)', async ({ page }) => {
    await page.goto(ROND)
    await bouton(page, 'On l’a monté !').click()
    const annuler = bouton(page, 'Annuler')
    expect((await annuler.boundingBox())!.height).toBeGreaterThanOrEqual(60)
    await annuler.press('Enter')
    await expect(page.locator('.fete strong')).toHaveText('C’est annulé.')
    await expect(annuler).toBeFocused()
    await expect(annuler).toBeDisabled()
    // Trois montages : le bouton dit ce qui part avec le drapeau.
    await page.evaluate((f) => {
      const garde = JSON.parse(localStorage.getItem('tchoutchou-v1')!)
      localStorage.setItem('tchoutchou-v1', JSON.stringify({ ...garde, state: { ...garde.state, favoris: [f] } }))
    }, favori)
    await page.reload()
    const enlever = bouton(page, /^Enlever le drapeau/)
    await expect(enlever).toHaveText(/^Enlever le drapeau et ses\s3\smontages$/)
    expect((await enlever.boundingBox())!.height).toBeGreaterThanOrEqual(60)
    await enlever.press('Enter')
    const gros = bouton(page, 'On l’a monté !')
    await expect(gros).toBeFocused()
    // Le second Entrée du même geste ne remet pas le drapeau.
    await page.evaluate(() => (document.activeElement as HTMLElement).click())
    await expect(page.locator('.fete strong')).toHaveText(/^Tu as enlevé le drapeau/)
  })
})

test('« Décorer » dit que des décors attendent faute de place, et permet de les oublier (877)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const arbres = Array.from({ length: 40 }, () => ({ genre: 'arbre', x: 0, y: 0, variante: 0 }))
  const vaches = Array.from({ length: 24 }, () => ({ genre: 'animal', x: 0, y: 0, variante: 0 }))
  await arriverAvec(page, { decors: { GGGGGGGG: [...arbres, ...vaches] } })
  await page.goto(ROND)
  await bouton(page, 'Décorer').click()
  const dessines = page.locator('.decorer .plan [data-decor]')
  const avant = await dessines.count()
  expect(avant).toBeGreaterThan(10)
  await expect(page.locator('.en-attente .note')).toHaveText(/^Plus assez de place pour dessiner/)
  await bouton(page, 'Les oublier').press('Enter')
  await expect(page.locator('.en-attente')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Décorer' })).toBeFocused()
  // Rien de ce qui se voyait n'a bougé, et le geste se rattrape.
  await expect(dessines).toHaveCount(avant)
  await bouton(page, 'Annuler').click()
  await expect(page.locator('.en-attente')).toHaveCount(1)
})
