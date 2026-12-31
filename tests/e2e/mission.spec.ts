import { expect, test, type Page } from '@playwright/test'
import { semerAuPremierChargement } from './memoire'

/** « Donne-moi une mission » : une fiche en images à jouer avec le vrai train (lot 147, issue 74). */

const LETTRES: Record<string, object> = { G: { piece: 'courbe-grande', sens: 1 }, L: { piece: 'droite-longue' }, Y: { piece: 'aiguillage-gauche' } }
const circuit = (code: string) => ({ id: 'essai', nom: 'Mon ovale', elements: [...code].map((l) => LETTRES[l]) })
const CAISSE = { 'courbe-grande': 8, 'droite-longue': 2, 'aiguillage-gauche': 2, tunnel: 1, gare: 1 }
const etapes = (page: Page) => page.locator('.mission-etapes button')

async function ouvrir(page: Page, code: string, plus: object = {}) {
  await semerAuPremierChargement(page, { inventaire: CAISSE, favoris: [{ circuit: circuit(code), ajoute: 1, monte: { dernier: 1, fois: 1 } }], ...plus })
  await page.goto('/')
  await page.getByRole('button', { name: 'Mes circuits' }).click()
  await page.getByRole('button', { name: 'Ouvrir le circuit Mon ovale' }).click()
}
const demander = (page: Page) => page.getByRole('button', { name: 'Donne-moi une mission' }).click()

test('un circuit à gare et à voie de garage : la mission se coche en images, puis on en demande une autre', async ({ page }) => {
  await ouvrir(page, 'GGGGYGGGGY', { materiel: { locomotive: 1, wagon: 2, voiture: 0 }, decors: { GGGGYGGGGY: [{ genre: 'gare', x: 0, y: -300 }] } })
  await demander(page)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await expect(etapes(page)).toHaveCount(4)
  const lire = async () => (await page.locator('.mission-texte').allInnerTexts()).join(' ')
  // En les faisant toutes défiler : la voie de garage et la gare y sont, et rien d'absent.
  const vues = new Set([await lire()])
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(500)
    await page.getByRole('button', { name: 'Une autre mission' }).click()
    vues.add(await lire())
  }
  const tout = [...vues].join(' ')
  expect(vues.size).toBeGreaterThan(2)
  expect(tout).toContain('Gare 1 wagon sur la branche')
  expect(tout).toContain('à la gare')
  expect(tout).not.toMatch(/tunnel|pont|voyageurs|clochette|plaque|passage/)

  await etapes(page).first().dblclick()
  await expect(etapes(page).first()).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Mission accomplie')).toHaveCount(0)
  for (const i of [1, 2, 3]) await etapes(page).nth(i).click()
  await expect(page.locator('.mission-fin [role=status]')).toContainText('Mission accomplie')
  await page.getByRole('button', { name: 'Une autre mission' }).click()
  await expect(page.locator('.mission-etapes [aria-pressed="true"]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Retour au circuit' }).click()
  await expect(page.getByRole('button', { name: 'Donne-moi une mission' })).toBeFocused()
})

test('un circuit simple, un train pas compté : la mission ne demande rien d’absent', async ({ page }) => {
  await ouvrir(page, 'GGGGGGGG', { materiel: { locomotive: 0, wagon: 0, voiture: 0 } })
  await demander(page)
  await expect(page.locator('.mission-texte')).toHaveText(['Pose ton train sur les rails.', 'Fais un tour tout doucement.', /Fais deux tours/, 'Reviens à ton point de départ.'])
  await expect(page.locator('.mission-etapes .picto')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Une autre mission' })).toHaveCount(0)
})

test('le tunnel que le guide n’a pas trouvé n’est jamais demandé', async ({ page }) => {
  await ouvrir(page, 'GGGGLGGGGL', { rangement: { circuit: 'GGGGLGGGGL', manque: { tunnel: 1 }, faits: [] } })
  await demander(page)
  await expect(page.locator('.mission-etapes')).not.toContainText('tunnel')
})

test('la fiche imprimée tient sur une feuille, avec ses cases vides et sans boutons', async ({ page }) => {
  await ouvrir(page, 'GGGGYGGGGY', { materiel: { locomotive: 1, wagon: 3, voiture: 0 } })
  await demander(page)
  await etapes(page).first().click()
  await page.evaluate(() => void (window.print = () => void (document.title = 'imprimé')))
  await page.getByRole('button', { name: 'Imprimer la fiche' }).click()
  await expect(page).toHaveTitle('imprimé')
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('heading', { name: 'Ta mission' })).toBeVisible()
  await expect(page.locator('.mission-case').first()).toBeVisible()
  await expect(page.locator('.mission-case .icone')).toBeHidden()
  await expect(page.getByRole('button', { name: 'Imprimer la fiche' })).toBeHidden()
  await expect(page.getByRole('button', { name: 'Retour au circuit' })).toBeHidden()
  const pdf = (await page.pdf({ format: 'A4' })).toString('latin1')
  expect((pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(1)
})

test('à 320 px et texte à 200 %, au clavier : tout se coche, rien ne dépasse, les cibles sont grandes', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await ouvrir(page, 'GGGGYGGGGY', { materiel: { locomotive: 1, wagon: 3, voiture: 0 } })
  await demander(page)
  for (const taille of ['100%', '200%']) {
    await page.addStyleTag({ content: `html { font-size: ${taille} !important }` })
    for (const b of await etapes(page).all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(60)
    const deborde = await page.locator('.mission').evaluate((c) => [...c.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5).map((e) => e.className.toString()))
    expect(deborde).toEqual([])
  }
  for (let i = 0; i < 4; i++) {
    await etapes(page).nth(i).focus()
    await page.keyboard.press(i % 2 ? 'Space' : 'Enter')
  }
  await expect(page.locator('.mission-fin [role=status]')).toContainText('Mission accomplie')
})
